import { useQuery } from "@tanstack/react-query";
import { fetchUsers } from "../api/chatApi";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";

export function useUsersQuery() {
    const viewerId = useChatViewerId();
    return useQuery({
        queryKey: chatKeys.users(viewerId ?? ""),
        queryFn: ({ signal }) => fetchUsers(signal),
        enabled: Boolean(viewerId),
    });
}
