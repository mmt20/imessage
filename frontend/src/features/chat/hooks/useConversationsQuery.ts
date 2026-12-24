import { useQuery } from "@tanstack/react-query";
import { fetchConversations } from "../api/chatApi";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";

export function useConversationsQuery() {
    const viewerId = useChatViewerId();
    return useQuery({
        queryKey: chatKeys.conversations(viewerId ?? ""),
        queryFn: ({ signal }) => fetchConversations(signal),
        enabled: Boolean(viewerId),
    });
}
