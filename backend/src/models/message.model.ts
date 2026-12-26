import mongoose from "mongoose";

export const ALLOWED_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"] as const;
export type AllowedReaction = (typeof ALLOWED_REACTIONS)[number];

const messageSchema = new mongoose.Schema(
    {
        senderId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        receiverId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        text: {
            type: String,
        },
        image: {
            type: String,
        },
        video: {
            type: String,
        },
        replyToMessageId: { type: mongoose.Schema.Types.ObjectId, ref: "Message" },
        editedAt: { type: Date, default: null },
        editVersion: { type: Number, default: 0 },
        lockVersion: { type: Number, default: 0, select: false },
        unsentAt: { type: Date, default: null },
        deletedFor: { type: [mongoose.Schema.Types.ObjectId], default: [], select: false },
        isForwarded: { type: Boolean, default: false },
        mediaFileId: { type: String, select: false },
        forwardBatchId: { type: String, select: false },
        forwardedFromMessageId: { type: mongoose.Schema.Types.ObjectId, select: false },
        clientMessageId: { type: String, trim: true },
        attachmentFingerprint: { type: String, select: false },
        readAt: { type: Date, default: null },
        reactions: [{
            _id: false,
            userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
            emoji: { type: String, enum: ALLOWED_REACTIONS, required: true },
        }],
        reactionVersion: { type: Number, default: 0 },
    },
    {
        timestamps: true,
        toJSON: {
            transform: (_document, result) => {
                const fields: Record<string, unknown> = result;
                delete fields.attachmentFingerprint;
                delete fields.lockVersion;
                delete fields.mediaFileId;
                delete fields.deletedFor;
                delete fields.forwardBatchId;
                delete fields.forwardedFromMessageId;
                return result;
            },
        },
    },
);

messageSchema.index({ senderId: 1, receiverId: 1, createdAt: 1, _id: 1 });
messageSchema.index({ senderId: 1, receiverId: 1, createdAt: -1, _id: -1 });
messageSchema.index({ senderId: 1, forwardBatchId: 1 }, { partialFilterExpression: { forwardBatchId: { $type: "string" } } });
messageSchema.index({ senderId: 1, createdAt: -1, _id: -1 });
messageSchema.index({ receiverId: 1, createdAt: -1, _id: -1 });
messageSchema.index({ receiverId: 1, senderId: 1, readAt: 1 });
messageSchema.index(
    { senderId: 1, clientMessageId: 1 },
    { unique: true, partialFilterExpression: { clientMessageId: { $type: "string" } } },
);

const Message = mongoose.model("Message", messageSchema);
export default Message;
