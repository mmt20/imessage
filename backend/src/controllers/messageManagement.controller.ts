import type { Request, Response } from "express";
import mongoose from "mongoose";
import Message from "../models/message.model.js";
import MediaAsset from "../models/mediaAsset.model.js";
import User from "../models/user.model.js";
import { attemptDeleteMediaAsset } from "../lib/mediaCleanup.js";
import { decodeHistoryCursor, encodeHistoryCursor } from "../lib/messageHistory.js";
import { EDIT_UNSEND_WINDOW_MS, isWithinManagementWindow, MessageGuardError } from "../lib/messageManagement.js";
import { emitToUser } from "../lib/socket.js";
import {
    clearPinForUnsentMessage,
    emitConversationPinUpdated,
    type ConversationPinUpdatedEvent,
} from "./conversationPin.controller.js";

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

export async function unsendMessage(req: Request, res: Response) {
    try {
        const { messageId } = req.params;
        if (typeof messageId !== "string" || !mongoose.isValidObjectId(messageId)) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid message ID" });
        }
        const viewerId = String(req.user?._id);
        const session = await mongoose.startSession();
        let txResult: {
            before: InstanceType<typeof Message> | null;
            unsentAt: Date;
            editVersion: number;
            pendingDeleteFileId: string | null;
            clearedPinEvent: ConversationPinUpdatedEvent | null;
        };
        try {
            txResult = await session.withTransaction(async () => {
                const now = new Date();
                const cutoff = new Date(now.getTime() - EDIT_UNSEND_WINDOW_MS);
                const before = await Message.findOneAndUpdate(
                    { _id: messageId, senderId: viewerId, unsentAt: null, deletedFor: { $ne: viewerId }, createdAt: { $gte: cutoff } },
                    {
                        $set: { unsentAt: now, editedAt: null, text: "", reactions: [] },
                        $unset: { image: "", video: "", mediaFileId: "", replyToMessageId: "" },
                        $inc: { editVersion: 1, lockVersion: 1 },
                    },
                    { session, returnDocument: "before" },
                ).select("+mediaFileId");
                if (!before) {
                    return { before: null, unsentAt: now, editVersion: 0, pendingDeleteFileId: null, clearedPinEvent: null };
                }
                const clearedPinEvent = await clearPinForUnsentMessage(before._id, String(before.senderId), String(before.receiverId), session);
                const fileId = before.get("mediaFileId") as string | undefined;
                let pendingDeleteFileId: string | null = null;
                if (fileId) {
                    const updatedAsset = await MediaAsset.findOneAndUpdate(
                        { fileId, status: "active" },
                        [{
                            $set: {
                                refCount: { $max: [0, { $subtract: ["$refCount", 1] }] },
                                status: {
                                    $cond: [{ $lte: [{ $subtract: ["$refCount", 1] }, 0] }, "pending_delete", "active"],
                                },
                                nextRetryAt: {
                                    $cond: [{ $lte: [{ $subtract: ["$refCount", 1] }, 0] }, now, null],
                                },
                            },
                        }],
                        { session, returnDocument: "after", updatePipeline: true },
                    );
                    if (updatedAsset?.status === "pending_delete") pendingDeleteFileId = fileId;
                }
                return {
                    before,
                    unsentAt: now,
                    editVersion: Number(before.editVersion ?? 0) + 1,
                    pendingDeleteFileId,
                    clearedPinEvent,
                };
            });
        } finally {
            await session.endSession();
        }

        if (txResult.before) {
            if (txResult.pendingDeleteFileId) {
                void attemptDeleteMediaAsset(txResult.pendingDeleteFileId);
            }
            const result = {
                messageId: String(txResult.before._id),
                senderId: String(txResult.before.senderId),
                receiverId: String(txResult.before.receiverId),
                unsentAt: txResult.unsentAt.toISOString(),
                editVersion: txResult.editVersion,
            };
            emitToUser(result.senderId, "messageUnsent", result);
            emitToUser(result.receiverId, "messageUnsent", result);
            if (txResult.clearedPinEvent) {
                emitConversationPinUpdated(txResult.clearedPinEvent);
            }
            return res.status(200).json(result);
        }

        const existing = await Message.findById(messageId).select("senderId receiverId unsentAt editVersion createdAt +deletedFor");
        if (!existing) return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
        if (String(existing.senderId) !== viewerId) {
            return res.status(403).json({ code: "FORBIDDEN", message: "Cannot unsend this message" });
        }
        if (existing.deletedFor?.some((id) => String(id) === viewerId)) {
            return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
        }
        if (existing.unsentAt instanceof Date) {
            return res.status(200).json({
                messageId: String(existing._id),
                senderId: String(existing.senderId),
                receiverId: String(existing.receiverId),
                unsentAt: existing.unsentAt.toISOString(),
                editVersion: Number(existing.editVersion ?? 0),
            });
        }
        return res.status(403).json({ code: "WINDOW_EXPIRED", message: "Messages can only be unsent within 15 minutes" });
    } catch (error) {
        console.error("Error in unsendMessage:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}

export async function deleteMessageForMe(req: Request, res: Response) {
    try {
        const { messageId } = req.params;
        if (typeof messageId !== "string" || !mongoose.isValidObjectId(messageId)) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid message ID" });
        }
        const viewerId = req.user?._id;
        const existing = await Message.findById(messageId).select("senderId receiverId");
        if (!existing) return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
        const viewerIdStr = String(viewerId);
        const senderIdStr = String(existing.senderId);
        const receiverIdStr = String(existing.receiverId);
        if (senderIdStr !== viewerIdStr && receiverIdStr !== viewerIdStr) {
            return res.status(403).json({ code: "FORBIDDEN", message: "Cannot delete this message" });
        }
        const peerId = senderIdStr === viewerIdStr ? receiverIdStr : senderIdStr;
        await Message.updateOne({ _id: messageId }, { $addToSet: { deletedFor: viewerId } });
        const result = { messageId: String(existing._id), peerId };
        emitToUser(viewerIdStr, "messageDeletedForMe", result);
        return res.status(200).json(result);
    } catch (error) {
        console.error("Error in deleteMessageForMe:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}

function isClientMessageIdDuplicateKeyError(error: unknown): boolean {
    if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000) return false;
    if (Boolean(error.keyPattern?.clientMessageId)) return true;
    return error instanceof mongoose.mongo.MongoBulkWriteError &&
        /\bindex:\s*senderId_1_clientMessageId_1\b/.test(error.message);
}

function matchesForwardBatch(
    batch: InstanceType<typeof Message>[],
    sourceMessageId: string,
    sortedRecipientIds: string[],
) {
    if (batch.length !== sortedRecipientIds.length) return false;
    if (!batch.every((doc) => String(doc.get("forwardedFromMessageId")) === sourceMessageId)) return false;
    const batchRecipients = batch.map((doc) => String(doc.receiverId)).sort();
    return batchRecipients.every((id, index) => id === sortedRecipientIds[index]);
}

export async function forwardMessage(req: Request, res: Response) {
    try {
        const { messageId } = req.params;
        const rawRequestId: unknown = req.body?.forwardRequestId;
        const rawRecipientIds: unknown = req.body?.recipientIds;
        if (typeof messageId !== "string" || !mongoose.isValidObjectId(messageId)) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid message ID" });
        }
        const forwardRequestId = typeof rawRequestId === "string" ? rawRequestId.trim() : "";
        if (!forwardRequestId || forwardRequestId.length > 64) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid forward request ID" });
        }
        if (!Array.isArray(rawRecipientIds) || rawRecipientIds.some((id) => typeof id !== "string" || !mongoose.isValidObjectId(id))) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid recipient list" });
        }
        const viewerId = String(req.user?._id);
        const recipientIds = Array.from(new Set(rawRecipientIds as string[]));
        if (recipientIds.length < 1 || recipientIds.length > 10 || recipientIds.includes(viewerId)) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Select between 1 and 10 other recipients" });
        }
        const sortedRecipientIds = [...recipientIds].sort();

        let txResult: { status: "idempotent" | "created"; messages: InstanceType<typeof Message>[] };
        try {
            const session = await mongoose.startSession();
            try {
                txResult = await session.withTransaction(async () => {
                    const existingBatch = await Message.find({
                        senderId: viewerId,
                        forwardBatchId: forwardRequestId,
                    })
                        .select("+forwardBatchId +forwardedFromMessageId")
                        .session(session);
                    if (existingBatch.length > 0) {
                        if (matchesForwardBatch(existingBatch, messageId, sortedRecipientIds)) {
                            return { status: "idempotent" as const, messages: existingBatch };
                        }
                        throw new MessageGuardError("IDEMPOTENCY_CONFLICT");
                    }

                    const source = await Message.findOneAndUpdate(
                        {
                            _id: messageId,
                            $or: [{ senderId: viewerId }, { receiverId: viewerId }],
                            unsentAt: null,
                            deletedFor: { $ne: viewerId },
                        },
                        { $inc: { lockVersion: 1 } },
                        { session, returnDocument: "after", timestamps: false },
                    ).select("+mediaFileId");
                    if (!source) throw new MessageGuardError("SOURCE_UNAVAILABLE");

                    const recipientCount = await User.countDocuments({ _id: { $in: recipientIds } }).session(session);
                    if (recipientCount !== recipientIds.length) {
                        throw new MessageGuardError("RECIPIENT_NOT_FOUND");
                    }

                    const fileId = source.get("mediaFileId");
                    const mediaFileId = typeof fileId === "string" && fileId.length > 0 ? fileId : undefined;
                    if (mediaFileId) {
                        const asset = await MediaAsset.findOneAndUpdate(
                            { fileId: mediaFileId, status: "active", refCount: { $gte: 1 } },
                            { $inc: { refCount: recipientIds.length } },
                            { session, returnDocument: "after" },
                        );
                        if (!asset) throw new MessageGuardError("MESSAGE_UNSENT");
                    }

                    const text = typeof source.text === "string" ? source.text : "";
                    const image = typeof source.image === "string" ? source.image : undefined;
                    const video = typeof source.video === "string" ? source.video : undefined;

                    const docs = recipientIds.map((recipientId) => ({
                        senderId: req.user!._id,
                        receiverId: new mongoose.Types.ObjectId(recipientId),
                        text,
                        ...(image ? { image } : {}),
                        ...(video ? { video } : {}),
                        ...(mediaFileId ? { mediaFileId } : {}),
                        isForwarded: true,
                        clientMessageId: `fwd:${forwardRequestId}:${recipientId}`,
                        forwardBatchId: forwardRequestId,
                        forwardedFromMessageId: source._id,
                    }));

                    const inserted = await Message.insertMany(docs, { session, ordered: true });
                    return { status: "created" as const, messages: inserted as InstanceType<typeof Message>[] };
                });
            } finally {
                await session.endSession();
            }
        } catch (error) {
            if (error instanceof MessageGuardError) {
                if (error.code === "IDEMPOTENCY_CONFLICT") {
                    return res.status(409).json({ code: "IDEMPOTENCY_CONFLICT", message: "Forward request conflicts with an existing batch" });
                }
                if (error.code === "RECIPIENT_NOT_FOUND") {
                    return res.status(404).json({ code: "NOT_FOUND", message: "One or more recipients were not found" });
                }
                if (error.code === "MESSAGE_UNSENT") {
                    return res.status(409).json({ code: "MESSAGE_UNSENT", message: "Original message was unsent" });
                }
                if (error.code === "SOURCE_UNAVAILABLE") {
                    const existing = await Message.findById(messageId).select("senderId receiverId unsentAt +deletedFor");
                    if (!existing) {
                        return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
                    }
                    const isParticipant = String(existing.senderId) === viewerId || String(existing.receiverId) === viewerId;
                    if (!isParticipant) {
                        return res.status(403).json({ code: "FORBIDDEN", message: "Cannot forward this message" });
                    }
                    if (existing.deletedFor?.some((id) => String(id) === viewerId)) {
                        return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
                    }
                    if (existing.unsentAt) {
                        return res.status(409).json({ code: "MESSAGE_UNSENT", message: "Original message was unsent" });
                    }
                    return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
                }
            }
            if (isClientMessageIdDuplicateKeyError(error)) {
                const existingBatch = await Message.find({
                    senderId: viewerId,
                    forwardBatchId: forwardRequestId,
                }).select("+forwardBatchId +forwardedFromMessageId");
                if (existingBatch.length === 0) throw error;
                if (matchesForwardBatch(existingBatch, messageId, sortedRecipientIds)) {
                    return res.status(200).json({ messages: existingBatch.map((doc) => doc.toJSON()) });
                }
                return res.status(409).json({ code: "IDEMPOTENCY_CONFLICT", message: "Forward request conflicts with an existing batch" });
            }
            throw error;
        }

        const serialized = txResult.messages.map((doc) => doc.toJSON());
        if (txResult.status === "idempotent") {
            return res.status(200).json({ messages: serialized });
        }
        for (const message of serialized) {
            emitToUser(String(message.senderId), "newMessage", message);
            emitToUser(String(message.receiverId), "newMessage", message);
        }
        return res.status(201).json({ messages: serialized });
    } catch (error) {
        console.error("Error in forwardMessage:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}

export async function searchMessages(req: Request, res: Response) {
    try {
        const viewerId = String(req.user?._id);
        const { peerId } = req.params;
        if (typeof peerId !== "string" || !mongoose.isValidObjectId(peerId) || peerId === viewerId) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid peer ID" });
        }
        const rawQuery = req.query.q;
        if (typeof rawQuery !== "string") {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Search query is required" });
        }
        const query = rawQuery.trim();
        if (query.length < 1 || query.length > 100) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Search query must be 1 to 100 characters" });
        }
        let limit = 20;
        if (req.query.limit !== undefined) {
            if (typeof req.query.limit !== "string" || !/^\d+$/.test(req.query.limit)) {
                return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid limit" });
            }
            limit = Number(req.query.limit);
            if (!Number.isInteger(limit) || limit < 1 || limit > 50) {
                return res.status(400).json({ code: "VALIDATION_ERROR", message: "Limit must be between 1 and 50" });
            }
        }
        let cursor: { createdAt: Date; id: string } | null = null;
        if (req.query.cursor !== undefined) {
            if (typeof req.query.cursor !== "string") {
                return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid cursor" });
            }
            cursor = decodeHistoryCursor(req.query.cursor);
            if (!cursor) {
                return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid cursor" });
            }
        }

        const escaped = query.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const peerObjectId = new mongoose.Types.ObjectId(peerId);
        const viewerObjectId = req.user!._id;
        type SearchMessageRow = {
            _id: mongoose.Types.ObjectId;
            senderId: mongoose.Types.ObjectId;
            receiverId: mongoose.Types.ObjectId;
            text?: string | null;
            image?: string | null;
            video?: string | null;
            createdAt?: Date | null;
            editedAt?: Date | null;
            editVersion?: number | null;
        };

        const buildDirectionFilter = (
            senderId: mongoose.Types.ObjectId,
            receiverId: mongoose.Types.ObjectId,
        ) => {
            const base = {
                senderId,
                receiverId,
                unsentAt: null,
                deletedFor: { $ne: viewerObjectId },
                text: { $regex: escaped, $options: "i" },
            };
            if (!cursor) return base;
            return {
                ...base,
                createdAt: { $lte: cursor.createdAt },
                $or: [
                    { createdAt: { $lt: cursor.createdAt } },
                    { createdAt: cursor.createdAt, _id: { $lt: new mongoose.Types.ObjectId(cursor.id) } },
                ],
            };
        };

        const queryBranch = (
            senderId: mongoose.Types.ObjectId,
            receiverId: mongoose.Types.ObjectId,
        ) =>
            Message.find(buildDirectionFilter(senderId, receiverId))
                .hint({ senderId: 1, receiverId: 1, createdAt: -1, _id: -1 })
                .select("_id senderId receiverId text image video createdAt editedAt editVersion")
                .sort({ createdAt: -1, _id: -1 })
                .limit(limit + 1)
                .maxTimeMS(3000)
                .lean<SearchMessageRow[]>();

        const [outgoingRows, incomingRows] = await Promise.all([
            queryBranch(viewerObjectId, peerObjectId),
            queryBranch(peerObjectId, viewerObjectId),
        ]);

        const rows = [...outgoingRows, ...incomingRows]
            .sort((a, b) => {
                const timeDiff = (b.createdAt?.getTime() ?? 0) - (a.createdAt?.getTime() ?? 0);
                if (timeDiff !== 0) return timeDiff;
                const aId = String(a._id);
                const bId = String(b._id);
                return bId > aId ? 1 : bId < aId ? -1 : 0;
            })
            .slice(0, limit + 1);

        const hasMore = rows.length > limit;
        const slice = hasMore ? rows.slice(0, limit) : rows;
        const last = slice.at(-1);
        const nextCursor = hasMore && last?.createdAt instanceof Date
            ? encodeHistoryCursor(last.createdAt, String(last._id))
            : null;

        const matches = slice.map((row) => ({
            _id: String(row._id),
            senderId: String(row.senderId),
            receiverId: String(row.receiverId),
            text: typeof row.text === "string" ? row.text : "",
            ...(typeof row.image === "string" ? { image: row.image } : {}),
            ...(typeof row.video === "string" ? { video: row.video } : {}),
            createdAt: row.createdAt instanceof Date ? row.createdAt.toISOString() : undefined,
            editedAt: row.editedAt instanceof Date ? row.editedAt.toISOString() : null,
            editVersion: Number(row.editVersion ?? 0),
        }));

        return res.status(200).json({ matches, nextCursor });
    } catch (error) {
        if (error instanceof mongoose.mongo.MongoServerError && error.code === 50) {
            return res.status(503).json({ code: "SEARCH_TIMEOUT", message: "Search timed out. Try a more specific query." });
        }
        console.error("Error in searchMessages:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}
