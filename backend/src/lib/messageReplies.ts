import Message from "../models/message.model.js";

type MessageDocument = InstanceType<typeof Message>;

// Resolve one level only. Missing originals retain their reference.
export async function withReplyPreviews(messages: MessageDocument[]) {
    const ids = [...new Set(messages.flatMap((message) => message.replyToMessageId ? [String(message.replyToMessageId)] : []))];
    const originals = ids.length
        ? await Message.find({ _id: { $in: ids } }).select("_id senderId receiverId text image video").lean()
        : [];
    const byId = new Map(originals.map((message) => [String(message._id), message]));
    return messages.map((message) => {
        const result = message.toJSON();
        if (!message.replyToMessageId) return result;
        const messageId = String(message.replyToMessageId);
        const original = byId.get(messageId);
        const sameConversation = original && (
            (String(original.senderId) === String(message.senderId) && String(original.receiverId) === String(message.receiverId)) ||
            (String(original.senderId) === String(message.receiverId) && String(original.receiverId) === String(message.senderId))
        );
        return {
            ...result,
            replyTo: sameConversation ? {
                messageId, senderId: String(original.senderId), text: original.text ?? "",
                mediaKind: original.image ? "image" : original.video ? "video" : undefined,
            } : { messageId, deleted: true },
        };
    });
}
