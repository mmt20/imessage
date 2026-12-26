import type { Request, Response } from "express";
import mongoose from "mongoose";
import Message from "../models/message.model.js";
import { EDIT_UNSEND_WINDOW_MS, isWithinManagementWindow } from "../lib/messageManagement.js";
import { emitToUser } from "../lib/socket.js";

export async function editMessage(req: Request, res: Response) {
    try {
        const { messageId } = req.params;
        const input: unknown = req.body?.text;
        if (typeof messageId !== "string" || !mongoose.isValidObjectId(messageId) ||
            typeof input !== "string" || input.trim().length > 5000) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid message text" });
        }
        const text = input.trim();
        const original = await Message.findById(messageId).select("+deletedFor");
        if (!original) return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
        const viewerId = String(req.user?._id);
        if (String(original.senderId) !== viewerId) return res.status(403).json({ code: "FORBIDDEN", message: "Cannot edit this message" });
        if (original.deletedFor?.some((id) => String(id) === viewerId)) {
            return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
        }
        if (original.unsentAt) return res.status(409).json({ code: "MESSAGE_UNSENT", message: "Message was unsent" });
        const now = new Date();
        const cutoff = new Date(now.getTime() - EDIT_UNSEND_WINDOW_MS);
        if (!isWithinManagementWindow(original.createdAt, now.getTime())) {
            return res.status(403).json({ code: "WINDOW_EXPIRED", message: "Messages can only be edited within 15 minutes" });
        }
        if (!text && !original.image && !original.video) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Message cannot be empty" });
        }
        const payload = (message: typeof original) => ({
            messageId: String(message._id), senderId: String(message.senderId), receiverId: String(message.receiverId),
            text: message.text ?? "", editedAt: message.editedAt instanceof Date ? message.editedAt.toISOString() : null, editVersion: message.editVersion ?? 0,
        });
        if ((original.text ?? "") === text) return res.json(payload(original));
        const updated = await Message.findOneAndUpdate(
            { _id: messageId, senderId: viewerId, unsentAt: null, deletedFor: { $ne: viewerId }, createdAt: { $gte: cutoff } },
            { $set: { text, editedAt: now }, $inc: { editVersion: 1, lockVersion: 1 } },
            { returnDocument: "after" },
        );
        if (!updated) {
            const current = await Message.findById(messageId).select("unsentAt createdAt +deletedFor");
            if (!current || current.deletedFor?.some((id) => String(id) === viewerId)) {
                return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
            }
            if (current.unsentAt) return res.status(409).json({ code: "MESSAGE_UNSENT", message: "Message was unsent" });
            if (!isWithinManagementWindow(current.createdAt)) {
                return res.status(403).json({ code: "WINDOW_EXPIRED", message: "Messages can only be edited within 15 minutes" });
            }
            return res.status(409).json({ code: "MESSAGE_UNSENT", message: "Message is no longer available for editing" });
        }
        const result = payload(updated);
        emitToUser(result.senderId, "messageEdited", result);
        emitToUser(result.receiverId, "messageEdited", result);
        return res.json(result);
    } catch (error) {
        console.error("Error in editMessage:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}
