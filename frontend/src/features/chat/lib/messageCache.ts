import type { QueryClient } from "@tanstack/react-query";
import { chatKeys } from "../hooks/queryKeys";
import { bufferOlderReadEvent, bufferReadEvent } from "./socketMessageBuffer";
import { mergeReactionSnapshot } from "./reactionCache";
import { isMessageHiddenForViewer, mergeMessageMutationSnapshot, reconcilePinState, recordMessageDeletedForViewer, recordMessageEdit, recordMessageUnsent } from "./messageMutationCache";
import { useChatUIStore } from "../store/useChatUIStore";
import { reactionKey, useReactionStore } from "../store/useReactionStore";
import type {
    ChatMessage, ConfirmedChatMessage, ConversationPinState, ConversationPinUpdatedEvent,
    ConversationSummary, Message, MessageDeletedForMeEvent, MessageEditedEvent, MessageUnsentEvent,
    MessagesReadEvent, PendingChatMessage, User,
} from "../types";

export function applyMessageEdited(client: QueryClient, viewerId: string, event: MessageEditedEvent) {
    if (event.senderId !== viewerId && event.receiverId !== viewerId) return;
    noteConversationChange(client, viewerId);
    recordMessageEdit(client, viewerId, event);
}

function clearComposerTargetsForMessage(peerId: string, messageId: string) {
    const ui = useChatUIStore.getState();
    if (ui.editingTargets[peerId]?.messageId === messageId) ui.clearEditingTarget(peerId);
    if (ui.replyTargets[peerId]?.messageId === messageId) ui.setReplyTarget(peerId, null);
}

export function applyMessageUnsent(client: QueryClient, viewerId: string, event: MessageUnsentEvent) {
    if (event.senderId !== viewerId && event.receiverId !== viewerId) return;
    const peerId = event.senderId === viewerId ? event.receiverId : event.senderId;
    noteConversationChange(client, viewerId);
    recordMessageUnsent(client, viewerId, event);
    useReactionStore.getState().clearOverlay(reactionKey(viewerId, event.messageId));
    clearComposerTargetsForMessage(peerId, event.messageId);
    void client.invalidateQueries({ queryKey: chatKeys.conversations(viewerId) });
}

export function applyMessageDeletedForMe(client: QueryClient, viewerId: string, event: MessageDeletedForMeEvent) {
    noteConversationChange(client, viewerId);
    const matchesPin = client.getQueryData<ConversationPinState>(chatKeys.pin(viewerId, event.peerId))?.pinnedMessage?._id === event.messageId;
    recordMessageDeletedForViewer(client, viewerId, event.messageId);
    useReactionStore.getState().clearOverlay(reactionKey(viewerId, event.messageId));
    clearComposerTargetsForMessage(event.peerId, event.messageId);
    if (matchesPin) {
        void client.invalidateQueries({ queryKey: chatKeys.pin(viewerId, event.peerId) });
    }
}

export function applyPinState(client: QueryClient, viewerId: string, state: ConversationPinState) {
    client.setQueryData<ConversationPinState>(chatKeys.pin(viewerId, state.peerId), reconcilePinState(client, viewerId, state));
}

export function applyConversationPinUpdated(client: QueryClient, viewerId: string, event: ConversationPinUpdatedEvent) {
    const peerId = event.participants[0] === viewerId
        ? event.participants[1]
        : event.participants[1] === viewerId
            ? event.participants[0]
            : null;
    if (!peerId) return;
    const pinKey = chatKeys.pin(viewerId, peerId);
    const existing = client.getQueryData<ConversationPinState>(pinKey);
    if (existing && event.pinVersion <= existing.pinVersion) return;
    if (event.messageId === null || isMessageHiddenForViewer(client, viewerId, event.messageId)) {
        client.setQueryData<ConversationPinState>(pinKey, {
            peerId,
            pinnedMessage: null,
            pinnedBy: null,
            pinnedAt: null,
            pinVersion: event.pinVersion,
        });
        return;
    }
    const messages = client.getQueryData<ChatMessage[]>(chatKeys.messages(viewerId, peerId));
    const found = messages?.find((item): item is ConfirmedChatMessage =>
        item.kind === "confirmed" && item.message._id === event.messageId && !item.message.unsentAt);
    if (found) {
        const message = found.message;
        applyPinState(client, viewerId, {
            peerId,
            pinnedMessage: {
                _id: message._id,
                senderId: message.senderId,
                receiverId: message.receiverId,
                text: message.text ?? "",
                mediaKind: message.image ? "image" : message.video ? "video" : null,
                createdAt: message.createdAt ?? null,
                editedAt: message.editedAt ?? null,
                editVersion: message.editVersion ?? 0,
            },
            pinnedBy: event.pinnedBy,
            pinnedAt: event.pinnedAt,
            pinVersion: event.pinVersion,
        });
        return;
    }
    void client.invalidateQueries({ queryKey: pinKey });
}

const conversationRevisions = new WeakMap<QueryClient, Map<string, number>>();

export function conversationRevision(client: QueryClient, viewerId: string) {
    return conversationRevisions.get(client)?.get(viewerId) ?? 0;
}

function noteConversationChange(client: QueryClient, viewerId: string) {
    const revisions = conversationRevisions.get(client) ?? new Map<string, number>();
    revisions.set(viewerId, conversationRevision(client, viewerId) + 1);
    conversationRevisions.set(client, revisions);
}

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

export function compareMessages(a: Message, b: Message) {
    return compareConfirmed(toConfirmed(a), toConfirmed(b));
}

export function applyMessagesRead(list: ChatMessage[], event: MessagesReadEvent): ChatMessage[] {
    const boundaryTime = Date.parse(event.readThroughCreatedAt);
    return list.map((item) => {
        if (item.kind !== "confirmed" || item.message.receiverId !== event.readerId ||
            item.message.senderId !== event.peerId || item.message.readAt) return item;
        const time = Date.parse(item.message.createdAt ?? "");
        if (time < boundaryTime || (time === boundaryTime && item.message._id <= event.readThroughMessageId)) {
            return { ...item, message: { ...item.message, readAt: event.readAt } };
        }
        return item;
    });
}

export function applyReadEvent(queryClient: QueryClient, viewerId: string, event: MessagesReadEvent) {
    const otherId = event.readerId === viewerId ? event.peerId : event.peerId === viewerId ? event.readerId : null;
    if (!otherId) return;
    noteConversationChange(queryClient, viewerId);
    bufferOlderReadEvent(viewerId, otherId, event);
    const messagesKey = chatKeys.messages(viewerId, otherId);
    if (queryClient.getQueryState(messagesKey)?.fetchStatus === "fetching") {
        bufferReadEvent(viewerId, otherId, event);
    }
    if (queryClient.getQueryData(messagesKey)) {
        queryClient.setQueryData<ChatMessage[]>(messagesKey, (list = []) => applyMessagesRead(list, event));
    }
    const key = chatKeys.conversations(viewerId);
    queryClient.setQueryData<ConversationSummary[]>(key, (list) => list?.map((summary) => {
        if (summary.user._id !== otherId) return summary;
        const last = summary.lastMessage;
        const time = Date.parse(last.createdAt ?? "");
        const boundaryTime = Date.parse(event.readThroughCreatedAt);
        const within = time < boundaryTime || (time === boundaryTime && last._id <= event.readThroughMessageId);
        if (!within || last.receiverId !== event.readerId || last.senderId !== event.peerId) return summary;
        return { ...summary, lastMessage: { ...last, readAt: last.readAt ?? event.readAt },
            unreadCount: event.readerId === viewerId ? 0 : summary.unreadCount };
    }));
    // Counts are snapshots and may overlap newer arrivals or another tab's read.
    void queryClient.invalidateQueries({ queryKey: key });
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

const handledConversationMessages = new WeakMap<QueryClient, Set<string>>();

export function bumpConversationToTop(queryClient: QueryClient, viewerId: string, peerUserId: string, message: Message) {
    const handled = handledConversationMessages.get(queryClient) ?? new Set<string>();
    const messageKey = JSON.stringify([viewerId, message._id]);
    if (handled.has(messageKey)) return;
    handled.add(messageKey);
    if (handled.size > 1000) handled.delete(handled.values().next().value!);
    handledConversationMessages.set(queryClient, handled);
    noteConversationChange(queryClient, viewerId);
    const key = chatKeys.conversations(viewerId);
    const conversations = queryClient.getQueryData<ConversationSummary[]>(key);
    const current = conversations?.find((item) => item.user._id === peerUserId);
    const user = current?.user
        ?? queryClient.getQueryData<User[]>(chatKeys.users(viewerId))?.find((item) => item._id === peerUserId);
    if (user && conversations) {
        // A fetched summary can already include a message whose socket event arrives later.
        const newerThanSummary = !current || compareMessages(message, current.lastMessage) > 0;
        const incoming = message.receiverId === viewerId && !message.readAt && newerThanSummary;
        const lastMessage = current && compareMessages(current.lastMessage, message) > 0 ? current.lastMessage : message;
        const summary: ConversationSummary = { user, lastMessage, unreadCount: (current?.unreadCount ?? 0) + (incoming ? 1 : 0) };
        queryClient.setQueryData<ConversationSummary[]>(key, [summary, ...conversations.filter((item) => item.user._id !== peerUserId)]
            .sort((a, b) => compareMessages(b.lastMessage, a.lastMessage)));
    }
    void queryClient.invalidateQueries({ queryKey: key });
}
