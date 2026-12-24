import type { QueryClient } from "@tanstack/react-query";
import { chatKeys } from "../hooks/queryKeys";
import type { ChatMessage, ConfirmedChatMessage, Message, PendingChatMessage, User } from "../types";

export function toConfirmed(message: Message, receivedAt?: number): ConfirmedChatMessage {
    return { kind: "confirmed", message, receivedAt };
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

function messageTime(item: ConfirmedChatMessage) {
    const date = item.message.createdAt;
    const time = date ? Date.parse(date) : 0;
    return Number.isNaN(time) ? 0 : time;
}

export function compareConfirmed(a: ConfirmedChatMessage, b: ConfirmedChatMessage) {
    return messageTime(a) - messageTime(b) || a.message._id.localeCompare(b.message._id);
}

export function mergeHistoryPage(list: ChatMessage[], messages: Message[]): ChatMessage[] {
    const confirmed = new Map<string, ConfirmedChatMessage>();
    for (const message of messages) confirmed.set(message._id, toConfirmed(message));
    for (const item of list) if (item.kind === "confirmed") confirmed.set(item.message._id, item);
    return [
        ...Array.from(confirmed.values()).sort(compareConfirmed),
        ...list.filter((item): item is PendingChatMessage => item.kind === "pending"),
    ];
}

export function reconcileMessages(serverMessages: Message[], existing: ChatMessage[], fetchStartedAt: number): ChatMessage[] {
    const ids = new Set(serverMessages.map((message) => message._id));
    const retained = existing.filter((item): item is ConfirmedChatMessage => item.kind === "confirmed" &&
        !ids.has(item.message._id) && item.receivedAt !== undefined && item.receivedAt >= fetchStartedAt);
    const confirmed = [...serverMessages.map((message) => toConfirmed(message)), ...retained]
        .sort(compareConfirmed);
    const pending = existing.filter((item): item is PendingChatMessage => item.kind === "pending" &&
        !serverMessages.some((message) => message.clientMessageId === item.clientId &&
            message.senderId === item.senderId && message.receiverId === item.receiverId));
    return [...confirmed, ...pending];
}

const handledConversationMessages = new WeakMap<QueryClient, Set<string>>();

export function bumpConversationToTop(queryClient: QueryClient, viewerId: string, peerUserId: string, messageId: string) {
    const handled = handledConversationMessages.get(queryClient) ?? new Set<string>();
    const messageKey = JSON.stringify([viewerId, messageId]);
    if (handled.has(messageKey)) return;
    handled.add(messageKey);
    if (handled.size > 1000) handled.delete(handled.values().next().value!);
    handledConversationMessages.set(queryClient, handled);
    const key = chatKeys.conversations(viewerId);
    const conversations = queryClient.getQueryData<User[]>(key);
    const user = conversations?.find((item) => item._id === peerUserId)
        ?? queryClient.getQueryData<User[]>(chatKeys.users(viewerId))?.find((item) => item._id === peerUserId);
    if (user && conversations) {
        queryClient.setQueryData<User[]>(key, [user, ...conversations.filter((item) => item._id !== peerUserId)]);
    }
    void queryClient.invalidateQueries({ queryKey: key });
}
