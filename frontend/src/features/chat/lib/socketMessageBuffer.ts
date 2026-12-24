import type { Message, MessagesReadEvent } from "../types";

interface BufferedMessage {
    message: Message;
    receivedAt: number;
}

const buffers = new Map<string, BufferedMessage[]>();
const readBuffers = new Map<string, MessagesReadEvent[]>();
const olderReadBuffers = new Map<string, Set<MessagesReadEvent[]>>();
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

export function bufferReadEvent(viewerId: string, peerUserId: string, event: MessagesReadEvent) {
    const key = bufferKey(viewerId, peerUserId);
    readBuffers.set(key, [...(readBuffers.get(key) ?? []), event]);
}

export function takeBufferedReadEvents(viewerId: string, peerUserId: string) {
    const key = bufferKey(viewerId, peerUserId);
    const events = readBuffers.get(key) ?? [];
    readBuffers.delete(key);
    return events;
}

export function beginOlderReadBuffer(viewerId: string, peerUserId: string) {
    const key = bufferKey(viewerId, peerUserId);
    const buffers = olderReadBuffers.get(key) ?? new Set<MessagesReadEvent[]>();
    const events: MessagesReadEvent[] = [];
    buffers.add(events);
    olderReadBuffers.set(key, buffers);
    return {
        events,
        dispose: () => {
            buffers.delete(events);
            if (buffers.size === 0 && olderReadBuffers.get(key) === buffers) olderReadBuffers.delete(key);
        },
    };
}

export function bufferOlderReadEvent(viewerId: string, peerUserId: string, event: MessagesReadEvent) {
    for (const events of olderReadBuffers.get(bufferKey(viewerId, peerUserId)) ?? []) events.push(event);
}

export function clearSocketMessageBuffers() {
    buffers.clear();
    readBuffers.clear();
    olderReadBuffers.clear();
}

export function discardBufferedMessages(viewerId: string, peerUserId: string) {
    buffers.delete(bufferKey(viewerId, peerUserId));
    readBuffers.delete(bufferKey(viewerId, peerUserId));
    olderReadBuffers.delete(bufferKey(viewerId, peerUserId));
}
