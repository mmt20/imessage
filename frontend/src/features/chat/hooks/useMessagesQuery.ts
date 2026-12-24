import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchMessages } from "../api/chatApi";
import type { ChatMessage } from "../types";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";
import { appendSocketMessage, reconcileMessages } from "../lib/messageCache";
import { takeBufferedMessages } from "../lib/socketMessageBuffer";

export function useMessagesQuery(peerUserId?: string) {
    const viewerId = useChatViewerId();
    const queryClient = useQueryClient();
    return useQuery({
        queryKey: chatKeys.messages(viewerId ?? "", peerUserId ?? ""),
        queryFn: async ({ signal }): Promise<ChatMessage[]> => {
            const startedAt = Date.now();
            const messages = await fetchMessages(peerUserId!, signal);
            const existing = queryClient.getQueryData<ChatMessage[]>(chatKeys.messages(viewerId!, peerUserId!)) ?? [];
            const buffered = takeBufferedMessages(viewerId!, peerUserId!);
            const withSocketMessages = buffered.reduce(
                (list, item) => appendSocketMessage(list, item.message, item.receivedAt), existing,
            );
            return reconcileMessages(messages, withSocketMessages, startedAt);
        },
        enabled: Boolean(viewerId && peerUserId),
    });
}
