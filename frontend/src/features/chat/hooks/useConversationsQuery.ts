import { useQuery, useQueryClient } from "@tanstack/react-query";
import { fetchConversations } from "../api/chatApi";
import { conversationRevision } from "../lib/messageCache";
import { reconcileConversationMutations } from "../lib/messageMutationCache";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";

export function useConversationsQuery() {
    const viewerId = useChatViewerId();
    const queryClient = useQueryClient();
    const key = chatKeys.conversations(viewerId ?? "");
    return useQuery({
        queryKey: key,
        queryFn: async ({ signal }) => {
            for (let attempt = 0; ; attempt++) {
                const revision = conversationRevision(queryClient, viewerId!);
                const summaries = await fetchConversations(signal);
                if (revision === conversationRevision(queryClient, viewerId!)) return reconcileConversationMutations(queryClient, viewerId!, summaries);
                if (attempt >= 2) {
                    // The initial request may not be cancellable while it has no cached data.
                    setTimeout(() => { void queryClient.invalidateQueries({ queryKey: key }); }, 0);
                    return reconcileConversationMutations(queryClient, viewerId!, summaries);
                }
            }
        },
        enabled: Boolean(viewerId),
    });
}
