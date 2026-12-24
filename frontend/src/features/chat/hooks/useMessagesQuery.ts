import { useQuery } from "@tanstack/react-query";
import { fetchMessages } from "../api/chatApi";
import type { ChatMessage } from "../types";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";

export function useMessagesQuery(peerUserId?: string) {
    const viewerId = useChatViewerId();
    return useQuery({
        queryKey: chatKeys.messages(viewerId ?? "", peerUserId ?? ""),
        queryFn: async ({ signal }): Promise<ChatMessage[]> => {
            const messages = await fetchMessages(peerUserId!, signal);
            return messages.map((message) => ({ kind: "confirmed", message }));
        },
        enabled: Boolean(viewerId && peerUserId),
    });
}
