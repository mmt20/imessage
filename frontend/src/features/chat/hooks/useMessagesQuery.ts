import { skipToken, useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useRef } from "react";
import { fetchMessagePage } from "../api/chatApi";
import type { ChatMessage } from "../types";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";
import { appendSocketMessage, applyMessagesRead, mergeHistoryPage, reconcileMessages } from "../lib/messageCache";
import { beginOlderReadBuffer, takeBufferedMessages, takeBufferedReadEvents } from "../lib/socketMessageBuffer";
import { reconcileReactionUpdates } from "../lib/reactionCache";

interface HistoryState {
    nextCursor: string | null;
    loadedOlder: boolean;
}

export function useMessagesQuery(peerUserId?: string) {
    const viewerId = useChatViewerId();
    const queryClient = useQueryClient();
    const historyKey = chatKeys.history(viewerId ?? "", peerUserId ?? "");
    const history = useQuery<HistoryState>({ queryKey: historyKey, queryFn: skipToken });
    const inFlight = useRef(new Set<string>());
    const query = useQuery({
        queryKey: chatKeys.messages(viewerId ?? "", peerUserId ?? ""),
        queryFn: async ({ signal }): Promise<ChatMessage[]> => {
            const startedAt = Date.now();
            const page = await fetchMessagePage(peerUserId!, undefined, signal);
            const existing = queryClient.getQueryData<ChatMessage[]>(chatKeys.messages(viewerId!, peerUserId!)) ?? [];
            const historyKey = chatKeys.history(viewerId!, peerUserId!);
            const previousHistory = queryClient.getQueryData<HistoryState>(historyKey);
            const headIds = new Set(page.messages.map((message) => message._id));
            const overlaps = existing.some((item) => item.kind === "confirmed" && headIds.has(item.message._id));
            const keepOlder = Boolean(previousHistory?.loadedOlder && overlaps);
            if (!signal.aborted && !keepOlder) {
                queryClient.setQueryData<HistoryState>(historyKey, { nextCursor: page.nextCursor, loadedOlder: false });
            }
            const buffered = takeBufferedMessages(viewerId!, peerUserId!);
            const withSocketMessages = buffered.reduce(
                (list, item) => appendSocketMessage(list, item.message, item.receivedAt), existing,
            );
            const reconciled = takeBufferedReadEvents(viewerId!, peerUserId!).reduce(
                (list, event) => applyMessagesRead(list, event), reconcileMessages(page.messages, withSocketMessages, startedAt),
            );
            const oldest = page.messages[0];
            if (!keepOlder || !oldest) return reconcileReactionUpdates(queryClient, viewerId!, reconciled);
            const older = existing.filter((item) => item.kind === "confirmed" &&
                (Date.parse(item.message.createdAt ?? "") < Date.parse(oldest.createdAt ?? "") ||
                (item.message.createdAt === oldest.createdAt && item.message._id < oldest._id)));
            const olderMessages = older.flatMap((item) => item.kind === "confirmed" ? [item.message] : []);
            return reconcileReactionUpdates(queryClient, viewerId!, mergeHistoryPage(reconciled, olderMessages));
        },
        enabled: Boolean(viewerId && peerUserId),
    });

    const older = useMutation({
        mutationFn: ({ peer, cursor }: { viewer: string; peer: string; cursor: string }) => fetchMessagePage(peer, cursor),
        onMutate: ({ viewer, peer }) => beginOlderReadBuffer(viewer, peer),
        onSuccess: (page, { viewer, peer, cursor }, readBuffer) => {
            const key = chatKeys.messages(viewer, peer);
            const metaKey = chatKeys.history(viewer, peer);
            const meta = queryClient.getQueryData<HistoryState>(metaKey);
            if (!queryClient.getQueryState(key) || meta?.nextCursor !== cursor) return;
            queryClient.setQueryData<ChatMessage[]>(key, (list = []) => {
                const merged = reconcileReactionUpdates(queryClient, viewer, mergeHistoryPage(list, page.messages));
                return (readBuffer?.events ?? []).reduce((items, event) => applyMessagesRead(items, event), merged);
            });
            queryClient.setQueryData<HistoryState>(metaKey, { nextCursor: page.nextCursor, loadedOlder: true });
        },
        onSettled: (_data, _error, { viewer, peer }, readBuffer) => {
            readBuffer?.dispose();
            inFlight.current.delete(JSON.stringify([viewer, peer]));
        },
    });
    const loadOlder = async () => {
        const cursor = history.data?.nextCursor;
        const key = JSON.stringify([viewerId, peerUserId]);
        if (!viewerId || !peerUserId || !cursor || inFlight.current.has(key)) return;
        inFlight.current.add(key);
        try {
            await older.mutateAsync({ viewer: viewerId, peer: peerUserId, cursor });
        } catch {
            // The caller renders the mutation error and offers a retry.
        }
    };
    return {
        ...query, hasOlder: Boolean(history.data?.nextCursor), loadOlder,
        isLoadingOlder: older.isPending && older.variables?.peer === peerUserId,
        olderError: older.variables?.peer === peerUserId ? older.error : null,
    };
}
