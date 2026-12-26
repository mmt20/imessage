import type { Request, Response } from "express";
import mongoose from "mongoose";
import Message, { ALLOWED_REACTIONS, type AllowedReaction } from "../models/message.model.js";
import { emitToUser } from "../lib/socket.js";

export async function setMessageReaction(req: Request, res: Response) {
    try {
        const { id } = req.params;
        const emoji: unknown = req.body?.emoji;
        if (typeof id !== "string" || !mongoose.isValidObjectId(id) ||
            (emoji !== null && (typeof emoji !== "string" || !ALLOWED_REACTIONS.includes(emoji as AllowedReaction)))) {
            return res.status(400).json({ message: "Invalid message or reaction" });
        }
        const userId = new mongoose.Types.ObjectId(String(req.user?._id));
        const others = {
            $filter: { input: { $ifNull: ["$reactions", []] }, as: "reaction", cond: { $ne: ["$$reaction.userId", userId] } },
        };
        const updated = await Message.findOneAndUpdate(
            { _id: id, $or: [{ senderId: userId }, { receiverId: userId }], unsentAt: null, deletedFor: { $ne: userId } },
            [{ $set: {
                reactions: emoji === null ? others : { $concatArrays: [others, [{ userId, emoji }]] },
                reactionVersion: { $add: [{ $ifNull: ["$reactionVersion", 0] }, 1] },
            } }],
            { returnDocument: "after", updatePipeline: true },
        );
        if (!updated) {
            const existing = await Message.findById(id)
                .select("senderId receiverId unsentAt +deletedFor")
                .lean<{ senderId: unknown; receiverId: unknown; unsentAt?: Date | null; deletedFor?: unknown[] }>();
            if (!existing) return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
            if (String(existing.senderId) !== String(userId) && String(existing.receiverId) !== String(userId)) {
                return res.status(403).json({ code: "FORBIDDEN", message: "Forbidden" });
            }
            if (existing.deletedFor?.some((entry) => String(entry) === String(userId))) {
                return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
            }
            if (existing.unsentAt) return res.status(409).json({ code: "MESSAGE_UNSENT", message: "Message was unsent" });
            return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
        }
        const result = {
            messageId: String(updated._id),
            reactions: updated.reactions,
            reactionVersion: updated.reactionVersion ?? 0,
        };
        emitToUser(String(updated.senderId), "messageReaction", result);
        emitToUser(String(updated.receiverId), "messageReaction", result);
        return res.status(200).json(result);
    } catch (error) {
        console.error("Error in setMessageReaction:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}
