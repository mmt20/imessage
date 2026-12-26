import { mergeReactionSnapshot } from "./reactionCache";
import { mergeMessageMutationSnapshot } from "./messageMutationCache";
import type { ChatMessage, ConfirmedChatMessage, Message, PendingChatMessage } from "../types";

export function isConversationMessage(message: { senderId: string; receiverId: string }, viewerId: string, peerId: string) {
    return (message.senderId === viewerId && message.receiverId === peerId) ||
        (message.senderId === peerId && message.receiverId === viewerId);
}

export function isConversationEntry(entry: ChatMessage, viewerId: string, peerId: string) {
    return isConversationMessage(entry.kind === "confirmed" ? entry.message : entry, viewerId, peerId);
}

export function toConfirmed(message: Message, receivedAt?: number): ConfirmedChatMessage {
    return { kind: "confirmed", message, receivedAt };
}

function messageTime(item: ConfirmedChatMessage) {
    const date = item.message.createdAt;
    const time = date ? Date.parse(date) : 0;
    return Number.isNaN(time) ? 0 : time;
}

export function compareConfirmed(a: ConfirmedChatMessage, b: ConfirmedChatMessage) {
    return messageTime(a) - messageTime(b) || a.message._id.localeCompare(b.message._id);
}

export function compareMessages(a: Message, b: Message) {
    return compareConfirmed(toConfirmed(a), toConfirmed(b));
}

export function upsertPendingMessage(list: ChatMessage[], pending: PendingChatMessage): ChatMessage[] {
    const exists = list.some((item) => item.kind === "pending" && item.clientId === pending.clientId);
    return exists
        ? list.map((item) => item.kind === "pending" && item.clientId === pending.clientId
            ? { ...item, status: "sending" } : item)
        : [...list, pending];
}

export function confirmPendingMessage(list: ChatMessage[], clientId: string, message: Message, confirmedAt: number): ChatMessage[] {
    const confirmed = toConfirmed(message, confirmedAt);
    const alreadyPresent = list.some((item) => item.kind === "confirmed" && item.message._id === message._id);
    let replaced = false;
    const next = list.flatMap((item): ChatMessage[] => {
        if (item.kind !== "pending" || item.clientId !== clientId) return [item];
        replaced = true;
        return alreadyPresent ? [] : [confirmed];
    });
    const result = replaced || alreadyPresent ? next : [...next, confirmed];
    return [
        ...result.filter((item): item is ConfirmedChatMessage => item.kind === "confirmed").sort(compareConfirmed),
        ...result.filter((item): item is PendingChatMessage => item.kind === "pending"),
    ];
}

export function markPendingFailed(list: ChatMessage[], clientId: string): ChatMessage[] {
    return list.map((item) => item.kind === "pending" && item.clientId === clientId
        ? { ...item, status: "failed" } : item);
}

export function removePendingMessage(list: ChatMessage[], clientId: string): ChatMessage[] {
    return list.filter((item) => item.kind !== "pending" || item.clientId !== clientId);
}

export function mergeHistoryPage(list: ChatMessage[], messages: Message[]): ChatMessage[] {
    const confirmed = new Map<string, ConfirmedChatMessage>();
    for (const message of messages) confirmed.set(message._id, toConfirmed(message));
    for (const item of list) {
        if (item.kind !== "confirmed") continue;
        const pageMessage = confirmed.get(item.message._id)?.message;
        confirmed.set(item.message._id, pageMessage
            ? { ...item, message: mergeMessageMutationSnapshot(mergeReactionSnapshot(item.message, pageMessage), pageMessage) } : item);
    }
    return [
        ...Array.from(confirmed.values()).sort(compareConfirmed),
        ...list.filter((item): item is PendingChatMessage => item.kind === "pending"),
    ];
}

export function appendSocketMessage(list: ChatMessage[], incoming: Message, receivedAt: number): ChatMessage[] {
    if (incoming.clientMessageId && list.some((item) => item.kind === "pending" &&
        item.clientId === incoming.clientMessageId && item.senderId === incoming.senderId &&
        item.receiverId === incoming.receiverId)) {
        return confirmPendingMessage(list, incoming.clientMessageId, incoming, receivedAt);
    }
    if (list.some((item) => item.kind === "confirmed" && item.message._id === incoming._id)) return list;
    return mergeHistoryPage(list, [incoming]).map((item) =>
        item.kind === "confirmed" && item.message._id === incoming._id ? { ...item, receivedAt } : item);
}

export function reconcileMessages(serverMessages: Message[], existing: ChatMessage[], fetchStartedAt: number): ChatMessage[] {
    const ids = new Set(serverMessages.map((message) => message._id));
    const retained = existing.filter((item): item is ConfirmedChatMessage => item.kind === "confirmed" &&
        !ids.has(item.message._id) && item.receivedAt !== undefined && item.receivedAt >= fetchStartedAt);
    const existingById = new Map(existing.filter((item): item is ConfirmedChatMessage => item.kind === "confirmed")
        .map((item) => [item.message._id, item.message]));
    const confirmed = [...serverMessages.map((message) => {
        const cached = existingById.get(message._id);
        const merged = mergeMessageMutationSnapshot(mergeReactionSnapshot(message, cached), cached);
        return toConfirmed(cached?.readAt && !merged.readAt ? { ...merged, readAt: cached.readAt } : merged);
    }), ...retained]
        .sort(compareConfirmed);
    const pending = existing.filter((item): item is PendingChatMessage => item.kind === "pending" &&
        !serverMessages.some((message) => message.clientMessageId === item.clientId &&
            message.senderId === item.senderId && message.receiverId === item.receiverId));
    return [...confirmed, ...pending];
}
