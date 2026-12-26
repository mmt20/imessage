import { Request, Response } from "express";
import mongoose from "mongoose";
import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import { hasImageKitConfig, uploadChatMedia } from "../lib/imagekit.js";
import MediaAsset from "../models/mediaAsset.model.js";
import { cleanUpUnusedUpload } from "../lib/mediaCleanup.js";
import { acquireLiveMessageGuard, MessageGuardError } from "../lib/messageManagement.js";
import {
    decodeHistoryCursor, DEFAULT_HISTORY_LIMIT, encodeHistoryCursor, fingerprintFile,
    matchesSendPayload, MAX_HISTORY_LIMIT,
} from "../lib/messageHistory.js";
import { emitToUser } from "../lib/socket.js";
import { loadReplyOriginals, resolveReplyPreviewsForViewer, withReplyPreviews } from "../lib/messageReplies.js";

export async function getUsersForSidebar(req: Request, res: Response) {
    try {
        const loggedInUserId = req.user?._id;

        const filteredUsers = await User.find({ _id: { $ne: loggedInUserId } }).select("-clerkId");
        res.status(200).json(filteredUsers);
    } catch (error) {
        if (error instanceof Error) {
            console.error("Error in getUsersForSidebar:", error.message);
        } else {
            console.error("Error in getUsersForSidebar:", error);
        }
        res.status(500).json({ message: "Internal server error" });
    }
}

export async function getConversationsForSidebar(req: Request, res: Response) {
    try {
        const loggedInUserId = req.user?._id;
        const conversations = await Message.aggregate([
            // 1. Keep only the messages I sent or received.
            { $match: { $or: [{ senderId: loggedInUserId }, { receiverId: loggedInUserId }], deletedFor: { $ne: loggedInUserId } } },
            // Sort first so the first message in each group is the latest.
            { $sort: { createdAt: -1, _id: -1 } },
            // 2. Collapse messages into one row per chat partner.
            {
                $group: {
                    // The partner is the other person on the message.
                    _id: { $cond: [{ $eq: ["$senderId", loggedInUserId] }, "$receiverId", "$senderId"] },
                    lastMessage: { $first: "$$ROOT" },
                    // Count only unread messages received by the current user.
                    unreadCount: { $sum: { $cond: [
                        { $and: [{ $eq: ["$receiverId", loggedInUserId] }, { $eq: [{ $ifNull: ["$readAt", null] }, null] }, { $eq: [{ $ifNull: ["$unsentAt", null] }, null] }] },
                        1, 0,
                    ] } },
                },
            },
            // 3. Put the most recent conversation at the top.
            { $sort: { "lastMessage.createdAt": -1, "lastMessage._id": -1 } },
            // 4. Look up each partner's user profile.
            { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
            // Drop rows whose partner no longer exists.
            { $unwind: "$user" },
            // 5. Return the profile and message fields needed by the sidebar.
            { $project: {
                _id: 0,
                user: { _id: 1, email: 1, fullName: 1, profilePic: 1 },
                lastMessage: { _id: 1, senderId: 1, receiverId: 1, text: 1, image: 1, video: 1,
                    clientMessageId: 1, createdAt: 1, readAt: 1, editedAt: 1, editVersion: 1, unsentAt: 1, isForwarded: 1 },
                unreadCount: 1,
            } },
        ]);

        res.status(200).json(conversations);
    } catch (error) {
        if (error instanceof Error) {
            console.error("Error in getConversationsForSidebar:", error.message);
        } else {
            console.error("Error in getConversationsForSidebar:", error);
        }
        res.status(500).json({ message: "Internal server error" });
    }
}

export async function markMessagesAsRead(req: Request, res: Response) {
    try {
        const { id: peerId } = req.params;
        const myId = req.user?._id;
        const upToMessageId: unknown = req.body?.upToMessageId;
        if (typeof peerId !== "string" || !mongoose.isValidObjectId(peerId) ||
            typeof upToMessageId !== "string" || !mongoose.isValidObjectId(upToMessageId)) {
            return res.status(400).json({ message: "A valid peer and message boundary are required" });
        }
        const boundary = await Message.findOne({ _id: upToMessageId, senderId: peerId, receiverId: myId, deletedFor: { $ne: myId } })
            .select("_id createdAt").lean<{ _id: mongoose.Types.ObjectId; createdAt: Date }>();
        if (!boundary) return res.status(404).json({ message: "Message boundary not found" });
        const readAt = new Date();
        const result = await Message.updateMany({
            senderId: peerId, receiverId: myId, readAt: null, unsentAt: null, deletedFor: { $ne: myId },
            $or: [
                { createdAt: { $lt: boundary.createdAt } },
                { createdAt: boundary.createdAt, _id: { $lte: boundary._id } },
            ],
        }, { $set: { readAt } });
        const remainingUnreadCount = await Message.countDocuments({ senderId: peerId, receiverId: myId, readAt: null, unsentAt: null, deletedFor: { $ne: myId } });
        const event = {
            readerId: String(myId), peerId, readThroughMessageId: String(boundary._id),
            readThroughCreatedAt: boundary.createdAt.toISOString(), readAt: readAt.toISOString(), remainingUnreadCount,
        };
        if (result.modifiedCount > 0) {
            emitToUser(peerId, "messagesRead", event);
            emitToUser(String(myId), "messagesRead", event);
        }
        return res.status(200).json({ ...event, count: result.modifiedCount });
    } catch (error) {
        console.error("Error in markMessagesAsRead:", error);
        return res.status(500).json({ message: "Internal server error" });
    }
}

export async function getMessages(req: Request, res: Response) {
    try {
        const { id: userToChatId } = req.params;
        const myId = req.user?._id;

        if (typeof userToChatId !== "string" || !mongoose.isValidObjectId(userToChatId)) {
            return res.status(400).json({ message: "Invalid user ID" });
        }

        const conversation = {
            deletedFor: { $ne: myId },
            $or: [
                { senderId: myId, receiverId: userToChatId },
                { senderId: userToChatId, receiverId: myId },
            ],
        };

        // Older clients still receive the complete ascending array.
        if (req.query.limit === undefined && req.query.cursor === undefined) {
            const messages = await Message.find(conversation).sort({ createdAt: 1, _id: 1 });
            return res.status(200).json(await withReplyPreviews(messages, myId));
        }

        const limit = req.query.limit === undefined ? DEFAULT_HISTORY_LIMIT : Number(req.query.limit);
        if (!Number.isInteger(limit) || limit < 1 || limit > MAX_HISTORY_LIMIT) {
            return res.status(400).json({ message: `limit must be between 1 and ${MAX_HISTORY_LIMIT}` });
        }
        const cursor = typeof req.query.cursor === "string" ? decodeHistoryCursor(req.query.cursor) : null;
        if (req.query.cursor !== undefined && !cursor) {
            return res.status(400).json({ message: "Invalid history cursor" });
        }
        const filter = cursor ? {
            $and: [conversation, {
                $or: [
                    { createdAt: { $lt: cursor.createdAt } },
                    { createdAt: cursor.createdAt, _id: { $lt: cursor.id } },
                ],
            }],
        } : conversation;
        const rows = await Message.find(filter).sort({ createdAt: -1, _id: -1 }).limit(limit + 1);
        const hasMore = rows.length > limit;
        const page = rows.slice(0, limit);
        const oldest = page.at(-1);
        return res.status(200).json({
            messages: await withReplyPreviews(page.reverse(), myId),
            nextCursor: hasMore && oldest ? encodeHistoryCursor(oldest.createdAt, String(oldest._id)) : null,
        });
    } catch (error) {
        if (error instanceof Error) {
            console.error("Error in getMessages:", error.message);
        } else {
            console.error("Error in getMessages:", error);
        }
        res.status(500).json({ message: "Internal server error" });
    }
}

export async function sendMessage(req: Request, res: Response) {
    try {
        const text = typeof req.body?.text === "string" ? req.body.text.trim() : "";
        const { id: receiverId } = req.params;
        const senderId = req.user?._id;
        if (typeof receiverId !== "string" || !mongoose.isValidObjectId(receiverId)) return res.status(400).json({ message: "Invalid user ID" });
        if (String(receiverId) === String(senderId)) return res.status(400).json({ message: "Cannot send a message to yourself" });
        if (!await User.exists({ _id: receiverId })) return res.status(404).json({ message: "Recipient not found" });
        if (!text && !req.file) return res.status(400).json({ message: "Message text or media is required" });
        if (text.length > 5000) return res.status(400).json({ message: "Message is too long" });
        const rawId: unknown = req.body?.clientMessageId;
        if (rawId !== undefined && (typeof rawId !== "string" || !rawId.trim() || rawId.trim().length > 100)) {
            return res.status(400).json({ message: "Invalid clientMessageId" });
        }
        const clientMessageId = typeof rawId === "string" ? rawId.trim() : undefined;
        const rawReplyId: unknown = req.body?.replyToMessageId;
        if (rawReplyId !== undefined && (typeof rawReplyId !== "string" || !mongoose.isValidObjectId(rawReplyId))) {
            return res.status(400).json({ message: "Invalid reply message ID" });
        }
        const replyToMessageId = typeof rawReplyId === "string" ? rawReplyId.toLowerCase() : undefined;
        const attachmentFingerprint = req.file ? fingerprintFile(req.file.buffer) : null;
        const payload = { receiverId, text, attachmentFingerprint, replyToMessageId };
        const existingResponse = async () => {
            if (!clientMessageId) return false;
            const existing = await Message.findOne({ senderId, clientMessageId }).select("+attachmentFingerprint");
            if (!existing) return false;
            if (!matchesSendPayload({
                receiverId: existing.receiverId,
                text: existing.get("text") as string | undefined,
                attachmentFingerprint: existing.get("attachmentFingerprint") as string | undefined,
                replyToMessageId: existing.replyToMessageId,
            }, payload)) {
                res.status(409).json({ message: "clientMessageId was already used for a different message" });
            } else {
                const [message] = await withReplyPreviews([existing], senderId);
                res.status(200).json(message);
            }
            return true;
        };
        if (await existingResponse()) return;
        let imageUrl: string | undefined;
        let videoUrl: string | undefined;
        let uploadedFileId: string | undefined;

        let newMessage: InstanceType<typeof Message>;
        try {
            if (req.file && replyToMessageId) {
                const available = await Message.exists({ _id: replyToMessageId, unsentAt: null,
                    deletedFor: { $ne: senderId },
                    $or: [{ senderId, receiverId }, { senderId: receiverId, receiverId: senderId }],
                });
                if (!available) throw new MessageGuardError("REPLY_UNAVAILABLE");
            }
            if (req.file) {
                if (!hasImageKitConfig()) return res.status(500).json({ message: "Media upload is not configured" });
                const uploaded = await uploadChatMedia(req.file);
                uploadedFileId = uploaded.fileId;
                if (req.file.mimetype.startsWith("video/")) videoUrl = uploaded.url;
                else imageUrl = uploaded.url;
            }
            const insert = async (session?: mongoose.ClientSession) => {
                if (replyToMessageId && session) {
                    const original = await acquireLiveMessageGuard({
                        _id: replyToMessageId, deletedFor: { $ne: senderId },
                        $or: [{ senderId, receiverId }, { senderId: receiverId, receiverId: senderId }],
                    }, session);
                    if (!original) throw new MessageGuardError("REPLY_UNAVAILABLE");
                }
                if (uploadedFileId && session) {
                    await MediaAsset.create([{
                        fileId: uploadedFileId, url: imageUrl ?? videoUrl,
                        mediaKind: videoUrl ? "video" : "image", refCount: 1, status: "active",
                    }], { session });
                }
                const message = new Message({ senderId, receiverId, text, clientMessageId, replyToMessageId,
                    attachmentFingerprint: attachmentFingerprint ?? undefined, image: imageUrl, video: videoUrl,
                    mediaFileId: uploadedFileId });
                await message.save(session ? { session } : undefined);
                return message;
            };
            if (uploadedFileId || replyToMessageId) {
                const session = await mongoose.startSession();
                try { newMessage = await session.withTransaction(() => insert(session)); }
                finally { await session.endSession(); }
            } else newMessage = await insert();
        } catch (error) {
            if (uploadedFileId) {
                if (!(error instanceof mongoose.mongo.MongoError && error.hasErrorLabel("UnknownTransactionCommitResult"))) {
                    await cleanUpUnusedUpload({ fileId: uploadedFileId, url: imageUrl ?? videoUrl!, mediaKind: videoUrl ? "video" : "image" });
                }
                uploadedFileId = undefined;
            }
            if (error instanceof MessageGuardError && error.code === "REPLY_UNAVAILABLE") {
                const original = await Message.findOne({ _id: replyToMessageId,
                    $or: [{ senderId, receiverId }, { senderId: receiverId, receiverId: senderId }],
                }).select("unsentAt +deletedFor");
                const hiddenForSender = original?.deletedFor?.some((id) => String(id) === String(senderId));
                if (original?.unsentAt && !hiddenForSender) return res.status(409).json({ code: "MESSAGE_UNSENT", message: "Original message was unsent" });
                return res.status(404).json({ code: "NOT_FOUND", message: "Original message is unavailable" });
            }
            if (clientMessageId && error instanceof mongoose.mongo.MongoServerError && error.code === 11000 &&
                error.keyPattern?.clientMessageId) {
                if (await existingResponse()) return;
            }
            throw error;
        }

        // Notify both participants, including their other open tabs.
        const originals = await loadReplyOriginals([newMessage]);
        const [message] = resolveReplyPreviewsForViewer([newMessage], originals, senderId);
        const [recipientMessage] = resolveReplyPreviewsForViewer([newMessage], originals, receiverId);
        emitToUser(receiverId, "newMessage", recipientMessage);
        emitToUser(String(senderId), "newMessage", message);

        res.status(201).json(message);
    } catch (error) {
        if (error instanceof Error) {
            console.error("Error in sendMessage:", error.message);
        } else {
            console.error("Error in sendMessage:", error);
        }
        res.status(500).json({ message: "Internal server error" });
    }
}
