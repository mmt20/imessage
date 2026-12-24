import type { Message } from "../types";

interface BufferedMessage {
    message: Message;
    receivedAt: number;
}

const buffers = new Map<string, BufferedMessage[]>();
const bufferKey = (viewerId: string, peerUserId: string) => JSON.stringify([viewerId, peerUserId]);

export function bufferSocketMessage(viewerId: string, peerUserId: string, message: Message) {
    const key = bufferKey(viewerId, peerUserId);
    const messages = buffers.get(key) ?? [];
    if (!messages.some((item) => item.message._id === message._id)) {
        buffers.set(key, [...messages, { message, receivedAt: Date.now() }]);
    }
}

export function takeBufferedMessages(viewerId: string, peerUserId: string) {
    const key = bufferKey(viewerId, peerUserId);
    const messages = buffers.get(key) ?? [];
    buffers.delete(key);
    return messages;
}

export function clearSocketMessageBuffers() {
    buffers.clear();
}

export function discardBufferedMessages(viewerId: string, peerUserId: string) {
    buffers.delete(bufferKey(viewerId, peerUserId));
}
