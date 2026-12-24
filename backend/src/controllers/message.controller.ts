import { Request, Response } from "express";
import mongoose from "mongoose";
import User from "../models/user.model.js";
import Message from "../models/message.model.js";
import { deleteChatMedia, hasImageKitConfig, uploadChatMedia } from "../lib/imagekit.js";
import {
    decodeHistoryCursor, DEFAULT_HISTORY_LIMIT, encodeHistoryCursor, fingerprintFile,
    matchesSendPayload, MAX_HISTORY_LIMIT,
} from "../lib/messageHistory.js";
import { getResverSocketId, io } from "../lib/socket.js";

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
            { $match: { $or: [{ senderId: loggedInUserId }, { receiverId: loggedInUserId }] } },
            // 2. Collapse them into one row per chat partner, noting our latest message time.
            {
                $group: {
                    // The partner is the other person on the message (not me).
                    _id: { $cond: [{ $eq: ["$senderId", loggedInUserId] }, "$receiverId", "$senderId"] },
                    lastMessageAt: { $max: "$createdAt" },
                },
            },
            // 3. Put the most recent conversation at the top.
            { $sort: { lastMessageAt: -1 } },
            // 4. Look up each partner's user profile (comes back as an array).
            { $lookup: { from: "users", localField: "_id", foreignField: "_id", as: "user" } },
            { $unwind: "$user" },
            // 5. Pull that profile out of the array and make it the document.
            { $replaceRoot: { newRoot: "$user" } },
            // 6. Hide the private clerkId field from the result.
            { $project: { clerkId: 0 } },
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

export async function getMessages(req: Request, res: Response) {
    try {
        const { id: userToChatId } = req.params;
        const myId = req.user?._id;

        if (typeof userToChatId !== "string" || !mongoose.isValidObjectId(userToChatId)) {
            return res.status(400).json({ message: "Invalid user ID" });
        }

        const conversation = {
            $or: [
                { senderId: myId, receiverId: userToChatId },
                { senderId: userToChatId, receiverId: myId },
            ],
        };

        // Older clients still receive the complete ascending array.
        if (req.query.limit === undefined && req.query.cursor === undefined) {
            const messages = await Message.find(conversation).sort({ createdAt: 1, _id: 1 });
            return res.status(200).json(messages);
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
            messages: page.reverse(),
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
        const attachmentFingerprint = req.file ? fingerprintFile(req.file.buffer) : null;
        const payload = { receiverId, text, attachmentFingerprint };
        const existingResponse = async () => {
            if (!clientMessageId) return false;
            const existing = await Message.findOne({ senderId, clientMessageId }).select("+attachmentFingerprint");
            if (!existing) return false;
            if (!matchesSendPayload({
                receiverId: existing.receiverId,
                text: existing.get("text") as string | undefined,
                attachmentFingerprint: existing.get("attachmentFingerprint") as string | undefined,
            }, payload)) {
                res.status(409).json({ message: "clientMessageId was already used for a different message" });
            } else {
                res.status(200).json(existing);
            }
            return true;
        };
        if (await existingResponse()) return;

        let imageUrl;
        let videoUrl;
        let uploadedFileId: string | undefined;

        if (req.file) {
            if (!hasImageKitConfig()) {
                return res.status(500).json({ message: "Media upload is not configured" });
            }

            const uploaded = await uploadChatMedia(req.file);
            uploadedFileId = uploaded.fileId;
            if (req.file.mimetype.startsWith("video/")) videoUrl = uploaded.url;
            else imageUrl = uploaded.url;
        }

        const newMessage = new Message({
            senderId,
            receiverId,
            text,
            clientMessageId,
            attachmentFingerprint: attachmentFingerprint ?? undefined,
            image: imageUrl,
            video: videoUrl,
        });

        try {
            await newMessage.save();
        } catch (error) {
            // Validation fails before an insert is attempted.
            if (uploadedFileId && error instanceof mongoose.Error.ValidationError) {
                await deleteChatMedia(uploadedFileId);
            }
            if (clientMessageId && error instanceof mongoose.mongo.MongoServerError && error.code === 11000 &&
                error.keyPattern?.clientMessageId) {
                if (uploadedFileId) await deleteChatMedia(uploadedFileId);
                if (await existingResponse()) return;
            }
            throw error;
        }

        const receverSocketId = getResverSocketId(receiverId as string);
        //only send the message in real time if the receiver is online
        if (receverSocketId) {
            // io.to(socketId).emit() sends event to a specific socket
            io.to(receverSocketId).emit("newMessage", newMessage);
        }

        res.status(201).json(newMessage);
    } catch (error) {
        if (error instanceof Error) {
            console.error("Error in sendMessage:", error.message);
        } else {
            console.error("Error in sendMessage:", error);
        }
        res.status(500).json({ message: "Internal server error" });
    }
}
