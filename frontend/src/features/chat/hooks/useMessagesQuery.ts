import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { fetchMessagePage } from "../api/chatApi";
import type { ChatMessage } from "../types";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";
import { appendSocketMessage, applyMessagesRead, isConversationEntry, isConversationMessage, mergeHistoryPage, reconcileMessages } from "../lib/messageCache";
import { beginOlderReadBuffer, takeBufferedMessages, takeBufferedReadEvents } from "../lib/socketMessageBuffer";
import { reconcileReactionUpdates } from "../lib/reactionCache";
import { reconcileMessageMutations } from "../lib/messageMutationCache";

interface HistoryState {
    nextCursor: string | null;
    loadedOlder: boolean;
}

const MAX_JUMP_PAGES = 10;

export function useMessagesQuery(peerUserId?: string) {
    const viewerId = useChatViewerId();
    const queryClient = useQueryClient();
    const historyKey = chatKeys.history(viewerId ?? "", peerUserId ?? "");
    const history = useQuery<HistoryState>({ queryKey: historyKey, queryFn: skipToken });
    const inFlight = useRef(new Map<string, Promise<void>>());
    const query = useQuery({
        queryKey: chatKeys.messages(viewerId ?? "", peerUserId ?? ""),
        queryFn: async ({ signal, queryKey }): Promise<ChatMessage[]> => {
            const [, viewer, , peer] = queryKey;
            const startedAt = Date.now();
            const page = await fetchMessagePage(peer, undefined, signal);
            if (page.messages.some((message) => !isConversationMessage(message, viewer, peer))) {
                throw new Error("Received messages for a different conversation");
            }
            const existing = (queryClient.getQueryData<ChatMessage[]>(chatKeys.messages(viewer, peer)) ?? [])
                .filter((entry) => isConversationEntry(entry, viewer, peer));
            const historyKey = chatKeys.history(viewer, peer);
            const previousHistory = queryClient.getQueryData<HistoryState>(historyKey);
            const headIds = new Set(page.messages.map((message) => message._id));
            const overlaps = existing.some((item) => item.kind === "confirmed" && headIds.has(item.message._id));
            const keepOlder = Boolean(previousHistory?.loadedOlder && overlaps);
            if (!signal.aborted && !keepOlder) {
                queryClient.setQueryData<HistoryState>(historyKey, { nextCursor: page.nextCursor, loadedOlder: false });
            }
            const buffered = takeBufferedMessages(viewer, peer);
            const withSocketMessages = buffered.reduce(
                (list, item) => appendSocketMessage(list, item.message, item.receivedAt), existing,
            );
            const reconciled = takeBufferedReadEvents(viewer, peer).reduce(
                (list, event) => applyMessagesRead(list, event), reconcileMessages(page.messages, withSocketMessages, startedAt),
            );
            const oldest = page.messages[0];
            const finalize = (list: ChatMessage[]) => reconcileMessageMutations(queryClient, viewer, reconcileReactionUpdates(queryClient, viewer, list));
            if (!keepOlder || !oldest) return finalize(reconciled);
            const older = existing.filter((item) => item.kind === "confirmed" &&
                (Date.parse(item.message.createdAt ?? "") < Date.parse(oldest.createdAt ?? "") ||
                (item.message.createdAt === oldest.createdAt && item.message._id < oldest._id)));
            const olderMessages = older.flatMap((item) => item.kind === "confirmed" ? [item.message] : []);
            return finalize(mergeHistoryPage(reconciled, olderMessages));
        },
        enabled: Boolean(viewerId && peerUserId),
    });

    const older = useMutation({
        mutationFn: async ({ viewer, peer, cursor }: { viewer: string; peer: string; cursor: string }) => {
            const page = await fetchMessagePage(peer, cursor);
            if (page.messages.some((message) => !isConversationMessage(message, viewer, peer))) {
                throw new Error("Received messages for a different conversation");
            }
            return page;
        },
        onMutate: ({ viewer, peer }) => beginOlderReadBuffer(viewer, peer),
        onSuccess: (page, { viewer, peer, cursor }, readBuffer) => {
            const key = chatKeys.messages(viewer, peer);
            const metaKey = chatKeys.history(viewer, peer);
            const meta = queryClient.getQueryData<HistoryState>(metaKey);
            if (!queryClient.getQueryState(key) || meta?.nextCursor !== cursor) return;
            queryClient.setQueryData<ChatMessage[]>(key, (list = []) => {
                const merged = reconcileMessageMutations(queryClient, viewer,
                    reconcileReactionUpdates(queryClient, viewer, mergeHistoryPage(list, page.messages)));
                return (readBuffer?.events ?? []).reduce((items, event) => applyMessagesRead(items, event), merged);
            });
            queryClient.setQueryData<HistoryState>(metaKey, { nextCursor: page.nextCursor, loadedOlder: true });
        },
        onSettled: (_data, _error, { viewer, peer }, readBuffer) => {
            readBuffer?.dispose();
            inFlight.current.delete(JSON.stringify([viewer, peer]));
        },
    });
    const loadPage = (): Promise<void> => {
        const cursor = queryClient.getQueryData<HistoryState>(historyKey)?.nextCursor;
        const key = JSON.stringify([viewerId, peerUserId]);
        const pending = inFlight.current.get(key);
        if (pending) return pending;
        if (!viewerId || !peerUserId || !cursor) return Promise.resolve();
        const request = older.mutateAsync({ viewer: viewerId, peer: peerUserId, cursor }).then(() => undefined);
        inFlight.current.set(key, request);
        return request;
    };
    const loadOlder = async () => {
        try {
            await loadPage();
        } catch {
            // The caller renders the mutation error and offers a retry.
        }
    };
    const loadUntilMessage = async (messageId: string, signal: AbortSignal) => {
        if (!viewerId || !peerUserId) return false;
        const key = chatKeys.messages(viewerId, peerUserId);
        const contains = () => queryClient.getQueryData<ChatMessage[]>(key)?.some((item) =>
            item.kind === "confirmed" && item.message._id === messageId);
        let pagesLoaded = 0;
        while (!signal.aborted && !contains() && pagesLoaded < MAX_JUMP_PAGES) {
            const cursor = queryClient.getQueryData<HistoryState>(historyKey)?.nextCursor;
            if (!cursor) return false;
            await loadPage();
            pagesLoaded += 1;
            if (queryClient.getQueryData<HistoryState>(historyKey)?.nextCursor === cursor) return false;
        }
        return !signal.aborted && Boolean(contains());
    };
    return {
        ...query, hasOlder: Boolean(history.data?.nextCursor), loadOlder, loadUntilMessage,
        isLoadingOlder: older.isPending && older.variables?.peer === peerUserId,
        olderError: older.variables?.peer === peerUserId ? older.error : null,
    };
}
