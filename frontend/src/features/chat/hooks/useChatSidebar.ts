import { useNavigate, useParams } from "react-router";
import { getInitials } from "../lib/chatViewModels";
import { useChatUIStore } from "../store/useChatUIStore";
import type { User } from "../types";
import { useConversationsQuery } from "./useConversationsQuery";
import { useUsersQuery } from "./useUsersQuery";

export function useChatSidebar() {
    const usersQuery = useUsersQuery();
    const conversationsQuery = useConversationsQuery();
    const searchQuery = useChatUIStore((state) => state.searchQuery);
    const setSearchQuery = useChatUIStore((state) => state.setSearchQuery);
    const sidebarTab = useChatUIStore((state) => state.sidebarTab);
    const setSidebarTab = useChatUIStore((state) => state.setSidebarTab);
    const { userId } = useParams<{ userId: string }>();
    const navigate = useNavigate();
    const search = searchQuery.trim().toLowerCase();
    const rows = (users: User[]) => users
        .filter((user) => !search || user.fullName.toLowerCase().includes(search))
        .map((user) => ({
            id: user._id, name: user.fullName, avatarUrl: user.profilePic, initials: getInitials(user.fullName),
        }));
    return {
        conversations: rows(conversationsQuery.data ?? []),
        users: rows(usersQuery.data ?? []),
        usersQuery, conversationsQuery, searchQuery, setSearchQuery, sidebarTab, setSidebarTab,
        activeUserId: userId ?? null,
        selectUser: (id: string) => navigate(`/chat/${id}`),
    };
}
