import mongoose from "mongoose";

const conversationPinSchema = new mongoose.Schema(
    {
        pairKey: { type: String, required: true, unique: true },
        participants: {
            type: [mongoose.Schema.Types.ObjectId],
            ref: "User",
            required: true,
        },
        messageId: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Message",
            default: null,
        },
        pinnedBy: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            default: null,
        },
        pinnedAt: { type: Date, default: null },
        pinVersion: { type: Number, default: 0 },
    },
    { timestamps: true },
);

export default mongoose.model("ConversationPin", conversationPinSchema);
