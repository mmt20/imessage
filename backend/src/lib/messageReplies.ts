import Message from "../models/message.model.js";

type MessageDocument = InstanceType<typeof Message>;
interface ReplyOriginal {
    _id: unknown;
    senderId: unknown;
    receiverId: unknown;
    text?: string | null;
    image?: string | null;
    video?: string | null;
    unsentAt?: Date | null;
    deletedFor?: unknown[];
}

export async function loadReplyOriginals(messages: MessageDocument[]) {
    const ids = [...new Set(messages.flatMap((message) => message.replyToMessageId ? [String(message.replyToMessageId)] : []))];
    const originals: ReplyOriginal[] = ids.length
        ? await Message.find({ _id: { $in: ids } }).select("_id senderId receiverId text image video unsentAt +deletedFor").lean()
        : [];
    return new Map(originals.map((message) => [String(message._id), message]));
}

export function resolveReplyPreviewsForViewer(messages: MessageDocument[], originalsById: Map<string, ReplyOriginal>, viewerId: unknown) {
    return messages.map((message) => {
        const result = message.toJSON();
        if (!message.replyToMessageId) return result;
        const messageId = String(message.replyToMessageId);
        const original = originalsById.get(messageId);
        const sameConversation = original && (
            (String(original.senderId) === String(message.senderId) && String(original.receiverId) === String(message.receiverId)) ||
            (String(original.senderId) === String(message.receiverId) && String(original.receiverId) === String(message.senderId))
        );
        const available = sameConversation && !original.unsentAt && !original.deletedFor?.some((id) => String(id) === String(viewerId));
        return { ...result, replyTo: available ? {
            messageId, senderId: String(original.senderId), text: original.text ?? "",
            mediaKind: original.image ? "image" : original.video ? "video" : undefined,
        } : { messageId, deleted: true } };
    });
}

export async function withReplyPreviews(messages: MessageDocument[], viewerId: unknown) {
    return resolveReplyPreviewsForViewer(messages, await loadReplyOriginals(messages), viewerId);
}
