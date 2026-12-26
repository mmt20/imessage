import type { Request, Response } from "express";
import mongoose, { type ClientSession } from "mongoose";
import ConversationPin from "../models/conversationPin.model.js";
import Message from "../models/message.model.js";
import {
    acquireLiveMessageGuard,
    canonicalPairKey,
    MessageGuardError,
    withDuplicateKeyRetry,
} from "../lib/messageManagement.js";
import { emitToUser } from "../lib/socket.js";

export interface ConversationPinUpdatedEvent {
    participants: [string, string];
    messageId: string | null;
    pinnedBy: string | null;
    pinnedAt: string | null;
    pinVersion: number;
}

export function emitConversationPinUpdated(event: ConversationPinUpdatedEvent) {
    for (const userId of new Set(event.participants)) {
        emitToUser(userId, "conversationPinUpdated", event);
    }
}

function serializePinnedMessage(message: {
    _id: unknown;
    senderId?: unknown;
    receiverId?: unknown;
    text?: unknown;
    image?: unknown;
    video?: unknown;
    createdAt?: unknown;
    editedAt?: unknown;
    editVersion?: unknown;
}) {
    return {
        _id: String(message._id),
        senderId: String(message.senderId),
        receiverId: String(message.receiverId),
        text: typeof message.text === "string" ? message.text : "",
        mediaKind: message.image ? "image" : message.video ? "video" : null,
        createdAt: message.createdAt instanceof Date ? message.createdAt.toISOString() : null,
        editedAt: message.editedAt instanceof Date ? message.editedAt.toISOString() : null,
        editVersion: Number(message.editVersion ?? 0),
    };
}

function isValidPeerId(peerId: unknown, viewerId: string): peerId is string {
    return typeof peerId === "string" && mongoose.isValidObjectId(peerId) && peerId !== viewerId;
}

export async function clearPinForUnsentMessage(
    messageId: mongoose.Types.ObjectId | string,
    senderId: mongoose.Types.ObjectId | string,
    receiverId: mongoose.Types.ObjectId | string,
    session: ClientSession,
): Promise<ConversationPinUpdatedEvent | null> {
    const pairKey = canonicalPairKey(senderId, receiverId);
    const cleared = await ConversationPin.findOneAndUpdate(
        { pairKey, messageId },
        { $set: { messageId: null, pinnedBy: null, pinnedAt: null }, $inc: { pinVersion: 1 } },
        { session, returnDocument: "after" },
    );
    if (!cleared) return null;
    const sorted = [String(senderId), String(receiverId)].sort() as [string, string];
    return {
        participants: sorted,
        messageId: null,
        pinnedBy: null,
        pinnedAt: null,
        pinVersion: Number(cleared.pinVersion ?? 0),
    };
}

export async function getPinnedMessage(req: Request, res: Response) {
    try {
        const viewerId = String(req.user?._id);
        const { peerId } = req.params;
        if (!isValidPeerId(peerId, viewerId)) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid peer ID" });
        }
        const pairKey = canonicalPairKey(viewerId, peerId);
        const pin = await ConversationPin.findOne({ pairKey });
        const pinVersion = Number(pin?.pinVersion ?? 0);
        if (!pin || !pin.messageId) {
            return res.status(200).json({
                peerId,
                pinnedMessage: null,
                pinnedBy: null,
                pinnedAt: null,
                pinVersion,
            });
        }
        const message = await Message.findById(pin.messageId)
            .select("_id senderId receiverId text image video createdAt editedAt editVersion unsentAt +deletedFor");
        if (!message || message.unsentAt || message.deletedFor?.some((id) => String(id) === viewerId)) {
            return res.status(200).json({
                peerId,
                pinnedMessage: null,
                pinnedBy: null,
                pinnedAt: null,
                pinVersion,
            });
        }
        return res.status(200).json({
            peerId,
            pinnedMessage: serializePinnedMessage(message),
            pinnedBy: pin.pinnedBy ? String(pin.pinnedBy) : null,
            pinnedAt: pin.pinnedAt instanceof Date ? pin.pinnedAt.toISOString() : null,
            pinVersion,
        });
    } catch (error) {
        console.error("Error in getPinnedMessage:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}

export async function pinMessage(req: Request, res: Response) {
    const viewerId = String(req.user?._id);
    const { peerId } = req.params;
    const messageId: unknown = req.body?.messageId;
    if (!isValidPeerId(peerId, viewerId)) {
        return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid peer ID" });
    }
    if (typeof messageId !== "string" || !mongoose.isValidObjectId(messageId)) {
        return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid message ID" });
    }
    const pairKey = canonicalPairKey(viewerId, peerId);
    const sortedParticipants = [viewerId, peerId].sort() as [string, string];
    try {
        const txResult = await withDuplicateKeyRetry(
            async () => {
                const session = await mongoose.startSession();
                try {
                    return await session.withTransaction(async () => {
                        const target = await acquireLiveMessageGuard(
                            {
                                _id: messageId,
                                $or: [
                                    { senderId: viewerId, receiverId: peerId },
                                    { senderId: peerId, receiverId: viewerId },
                                ],
                                deletedFor: { $ne: viewerId },
                            },
                            session,
                        );
                        if (!target) throw new MessageGuardError("PIN_TARGET_UNAVAILABLE");
                        const now = new Date();
                        const pin = await ConversationPin.findOneAndUpdate(
                            { pairKey },
                            {
                                $set: { messageId: target._id, pinnedBy: req.user!._id, pinnedAt: now },
                                $setOnInsert: {
                                    pairKey,
                                    participants: sortedParticipants.map((id) => new mongoose.Types.ObjectId(id)),
                                },
                                $inc: { pinVersion: 1 },
                            },
                            { session, upsert: true, returnDocument: "after" },
                        );
                        return { target, pin, now };
                    });
                } finally {
                    await session.endSession();
                }
            },
            (error) => Boolean(error.keyPattern?.pairKey),
        );

        const pinVersion = Number(txResult.pin?.pinVersion ?? 0);
        const pinnedAt = txResult.pin?.pinnedAt instanceof Date
            ? txResult.pin.pinnedAt.toISOString()
            : txResult.now.toISOString();
        const event: ConversationPinUpdatedEvent = {
            participants: sortedParticipants,
            messageId: String(txResult.target._id),
            pinnedBy: viewerId,
            pinnedAt,
            pinVersion,
        };
        emitConversationPinUpdated(event);
        return res.status(200).json({
            peerId,
            pinnedMessage: serializePinnedMessage(txResult.target),
            pinnedBy: event.pinnedBy,
            pinnedAt: event.pinnedAt,
            pinVersion: event.pinVersion,
        });
    } catch (error) {
        if (error instanceof MessageGuardError && error.code === "PIN_TARGET_UNAVAILABLE") {
            const existing = await Message.findById(messageId).select("senderId receiverId unsentAt +deletedFor");
            if (!existing) {
                return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
            }
            const sender = String(existing.senderId);
            const receiver = String(existing.receiverId);
            const inConversation = (sender === viewerId && receiver === peerId) || (sender === peerId && receiver === viewerId);
            if (!inConversation || existing.deletedFor?.some((id) => String(id) === viewerId)) {
                return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
            }
            if (existing.unsentAt) {
                return res.status(409).json({ code: "MESSAGE_UNSENT", message: "Cannot pin an unsent message" });
            }
            return res.status(404).json({ code: "NOT_FOUND", message: "Message not found" });
        }
        console.error("Error in pinMessage:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}

export async function unpinConversation(req: Request, res: Response) {
    try {
        const viewerId = String(req.user?._id);
        const { peerId } = req.params;
        if (!isValidPeerId(peerId, viewerId)) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid peer ID" });
        }
        const pairKey = canonicalPairKey(viewerId, peerId);
        const sortedParticipants = [viewerId, peerId].sort() as [string, string];
        const expectedMessageId = req.query.expectedMessageId;
        if (expectedMessageId !== undefined && (typeof expectedMessageId !== "string" || !mongoose.isValidObjectId(expectedMessageId))) {
            return res.status(400).json({ code: "VALIDATION_ERROR", message: "Invalid expected message ID" });
        }
        const filter = expectedMessageId !== undefined
            ? { pairKey, messageId: expectedMessageId }
            : { pairKey, messageId: { $ne: null } };
        const cleared = await ConversationPin.findOneAndUpdate(
            filter,
            { $set: { messageId: null, pinnedBy: null, pinnedAt: null }, $inc: { pinVersion: 1 } },
            { returnDocument: "after" },
        );
        if (!cleared) {
            const current = await ConversationPin.findOne({ pairKey });
            if (expectedMessageId !== undefined && current?.messageId && String(current.messageId) !== expectedMessageId) {
                return res.status(409).json({ code: "PIN_CONFLICT", message: "A different message is currently pinned" });
            }
            return res.status(200).json({
                peerId,
                pinnedMessage: null,
                pinnedBy: null,
                pinnedAt: null,
                pinVersion: Number(current?.pinVersion ?? 0),
            });
        }
        const pinVersion = Number(cleared.pinVersion ?? 0);
        emitConversationPinUpdated({
            participants: sortedParticipants,
            messageId: null,
            pinnedBy: null,
            pinnedAt: null,
            pinVersion,
        });
        return res.status(200).json({
            peerId,
            pinnedMessage: null,
            pinnedBy: null,
            pinnedAt: null,
            pinVersion,
        });
    } catch (error) {
        console.error("Error in unpinConversation:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}
