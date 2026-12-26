import type { InfiniteData, QueryClient } from "@tanstack/react-query";
import { chatKeys } from "../hooks/queryKeys";
import type { ChatMessage, ConversationPinState, ConversationSummary, Message, MessageEditedEvent, MessageUnsentEvent, PinnedMessageSummary, SearchMatch } from "../types";

export interface MessageMutationRecord {
    editVersion: number;
    edited?: { text: string; editedAt: string | null };
    unsent?: { unsentAt: string; editVersion: number };
    deletedForViewer?: boolean;
}

const records = new WeakMap<QueryClient, Map<string, Map<string, MessageMutationRecord>>>();

function viewerRecords(client: QueryClient, viewerId: string) {
    const viewers = records.get(client) ?? new Map<string, Map<string, MessageMutationRecord>>();
    const entries = viewers.get(viewerId) ?? new Map<string, MessageMutationRecord>();
    viewers.set(viewerId, entries);
    records.set(client, viewers);
    return entries;
}

function store(client: QueryClient, viewerId: string, id: string, update: (old: MessageMutationRecord) => MessageMutationRecord) {
    const entries = viewerRecords(client, viewerId);
    const previous = entries.get(id);
    const next = update(previous ?? { editVersion: 0 });
    if (next === previous || (!previous && next.editVersion === 0 && !next.edited && !next.unsent && !next.deletedForViewer)) return false;
    entries.set(id, next);
    if (entries.size > 2000) entries.delete(entries.keys().next().value!);
    client.setQueriesData<ChatMessage[]>({ queryKey: [...chatKeys.all(viewerId), "messages"] },
        (list) => list && reconcileMessageMutations(client, viewerId, list));
    client.setQueryData<ConversationSummary[]>(chatKeys.conversations(viewerId),
        (list) => list && reconcileConversationMutations(client, viewerId, list));
    client.setQueriesData<ConversationPinState>({ queryKey: [...chatKeys.all(viewerId), "pin"] }, (state) => {
        if (!state?.pinnedMessage) return state;
        const nextMessage = reconcilePinnedMessage(client, viewerId, state.pinnedMessage);
        if (nextMessage === state.pinnedMessage) return state;
        return nextMessage
            ? { ...state, pinnedMessage: nextMessage }
            : { ...state, pinnedMessage: null, pinnedBy: null, pinnedAt: null };
    });
    client.setQueriesData<InfiniteData<{ matches: SearchMatch[]; nextCursor: string | null }>>(
        { queryKey: [...chatKeys.all(viewerId), "search"] },
        (data) => data && {
            ...data,
            pages: data.pages.map((page) => ({ ...page, matches: filterSearchMatches(client, viewerId, page.matches) })),
        },
    );
    return true;
}

export function recordMessageEdit(client: QueryClient, viewerId: string, event: Pick<MessageEditedEvent, "messageId" | "text" | "editedAt" | "editVersion">) {
    store(client, viewerId, event.messageId, (old) => old.deletedForViewer || old.unsent || old.editVersion >= event.editVersion ? old : {
        ...old, editVersion: event.editVersion, edited: { text: event.text, editedAt: event.editedAt },
    });
}

export function recordMessageUnsent(client: QueryClient, viewerId: string, event: Pick<MessageUnsentEvent, "messageId" | "unsentAt" | "editVersion">) {
    store(client, viewerId, event.messageId, (old) => old.deletedForViewer || old.unsent ? old : {
        ...old, editVersion: Math.max(old.editVersion, event.editVersion), edited: undefined,
        unsent: { unsentAt: event.unsentAt, editVersion: event.editVersion },
    });
}

export function recordMessageDeletedForViewer(client: QueryClient, viewerId: string, messageId: string) {
    const changed = store(client, viewerId, messageId, (old) => old.deletedForViewer ? old : { ...old, deletedForViewer: true });
    if (changed) void client.invalidateQueries({ queryKey: chatKeys.conversations(viewerId) });
}

export function mergeMessageMutationSnapshot(message: Message, cached?: Message): Message {
    if (!cached) return message;
    if (cached.unsentAt && !message.unsentAt) return { ...message, text: "", image: undefined, video: undefined,
        reactions: [], replyTo: undefined, unsentAt: cached.unsentAt, editedAt: null, editVersion: cached.editVersion };
    if (!message.unsentAt && (cached.editVersion ?? 0) > (message.editVersion ?? 0)) {
        return { ...message, text: cached.text, editedAt: cached.editedAt, editVersion: cached.editVersion };
    }
    return message;
}

function reconcileMessage(message: Message, entries: Map<string, MessageMutationRecord>): Message | null {
    const record = entries.get(message._id);
    if (record?.deletedForViewer) return null;
    let next = message;
    if (record?.unsent && !message.unsentAt) {
        next = { ...message, text: "", image: undefined, video: undefined, replyTo: undefined, reactions: [], editedAt: null,
            unsentAt: record.unsent.unsentAt, editVersion: record.unsent.editVersion };
    } else if (!message.unsentAt && record?.edited && record.editVersion > (message.editVersion ?? 0)) {
        next = { ...message, ...record.edited, editVersion: record.editVersion };
    }
    if (next.replyTo) {
        const original = entries.get(next.replyTo.messageId);
        if (original?.deletedForViewer || original?.unsent) {
            next = { ...next, replyTo: { messageId: next.replyTo.messageId, deleted: true } };
        } else if (original?.edited && !next.replyTo.deleted) {
            next = { ...next, replyTo: { ...next.replyTo, text: original.edited.text } };
        }
    }
    return next;
}

export function reconcileMessageMutations(client: QueryClient, viewerId: string, list: ChatMessage[]): ChatMessage[] {
    const entries = records.get(client)?.get(viewerId);
    if (!entries?.size) return list;
    return list.flatMap((item): ChatMessage[] => {
        if (item.kind !== "confirmed") return [item];
        const message = reconcileMessage(item.message, entries);
        return message ? [{ ...item, message }] : [];
    });
}

export function reconcileConversationMutations(client: QueryClient, viewerId: string, summaries: ConversationSummary[]) {
    const entries = records.get(client)?.get(viewerId);
    if (!entries?.size) return summaries;
    return summaries.flatMap((summary) => {
        const lastMessage = reconcileMessage(summary.lastMessage, entries);
        return lastMessage ? [{ ...summary, lastMessage }] : [];
    });
}

export function filterSearchMatches(client: QueryClient, viewerId: string, matches: SearchMatch[], query?: string): SearchMatch[] {
    const entries = records.get(client)?.get(viewerId);
    if (!entries?.size) return matches;
    const lowerQuery = query?.toLowerCase();
    return matches.flatMap((match) => {
        const record = entries.get(match._id);
        if (record?.deletedForViewer || record?.unsent || match.unsentAt) return [];
        if (record?.edited && record.editVersion > (match.editVersion ?? 0)) {
            if (lowerQuery && !record.edited.text.toLowerCase().includes(lowerQuery)) return [];
            return [{ ...match, ...record.edited, editVersion: record.editVersion }];
        }
        return [match];
    });
}

export function isMessageHiddenForViewer(client: QueryClient, viewerId: string, messageId: string): boolean {
    const record = records.get(client)?.get(viewerId)?.get(messageId);
    return Boolean(record?.deletedForViewer || record?.unsent);
}

export function reconcilePinnedMessage(client: QueryClient, viewerId: string, summary: PinnedMessageSummary | null): PinnedMessageSummary | null {
    if (!summary) return null;
    const record = records.get(client)?.get(viewerId)?.get(summary._id);
    if (record?.deletedForViewer || record?.unsent) return null;
    if (record?.edited && record.editVersion > (summary.editVersion ?? 0)) {
        return {
            ...summary,
            text: record.edited.text,
            editedAt: record.edited.editedAt,
            editVersion: record.editVersion,
        };
    }
    return summary;
}

export function reconcilePinState(client: QueryClient, viewerId: string, incoming: ConversationPinState): ConversationPinState {
    const reconciledMessage = reconcilePinnedMessage(client, viewerId, incoming.pinnedMessage);
    const normalized: ConversationPinState = reconciledMessage
        ? { ...incoming, pinnedMessage: reconciledMessage }
        : { ...incoming, pinnedMessage: null, pinnedBy: null, pinnedAt: null };
    const existing = client.getQueryData<ConversationPinState>(chatKeys.pin(viewerId, incoming.peerId));
    if (existing && existing.pinVersion > normalized.pinVersion) {
        const existingMessage = reconcilePinnedMessage(client, viewerId, existing.pinnedMessage);
        return existingMessage
            ? { ...existing, pinnedMessage: existingMessage }
            : { ...existing, pinnedMessage: null, pinnedBy: null, pinnedAt: null };
    }
    return normalized;
}

export function clearMessageMutations(client: QueryClient) { records.delete(client); }
