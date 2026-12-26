import { useMemo } from "react";
import { useNavigate, useParams } from "react-router";
import { formatConversationTime } from "@/shared/lib/date";
import { getInitials } from "../lib/chatViewModels";
import { useChatUIStore } from "../store/useChatUIStore";
import { useChatViewerId } from "./useChatViewerId";
import { useConversationsQuery } from "./useConversationsQuery";
import { useUsersQuery } from "./useUsersQuery";

export function useChatSidebar() {
    const usersQuery = useUsersQuery();
    const conversationsQuery = useConversationsQuery();
    const viewerId = useChatViewerId();
    const searchQuery = useChatUIStore((state) => state.searchQuery);
    const setSearchQuery = useChatUIStore((state) => state.setSearchQuery);
    const sidebarTab = useChatUIStore((state) => state.sidebarTab);
    const setSidebarTab = useChatUIStore((state) => state.setSidebarTab);
    const { userId } = useParams<{ userId: string }>();
    const navigate = useNavigate();
    const search = searchQuery.trim().toLowerCase();

    const conversations = useMemo(
        () => (conversationsQuery.data ?? [])
            .filter(({ user }) => !search || user.fullName.toLowerCase().includes(search))
            .map(({ user, lastMessage, unreadCount }) => ({
                id: user._id,
                name: user.fullName,
                avatarUrl: user.profilePic,
                initials: getInitials(user.fullName),
                preview: lastMessage.unsentAt
                    ? (lastMessage.senderId === viewerId ? "You unsent a message" : "Message unsent")
                    : `${lastMessage.senderId === viewerId ? "You: " : ""}${lastMessage.text || (lastMessage.image ? "Photo" : lastMessage.video ? "Video" : "Message")}`,
                timestamp: formatConversationTime(lastMessage.createdAt),
                unreadCount,
            })),
        [conversationsQuery.data, search, viewerId],
    );

    const users = useMemo(
        () => (usersQuery.data ?? [])
            .filter((user) => !search || user.fullName.toLowerCase().includes(search))
            .map((user) => ({
                id: user._id,
                name: user.fullName,
                avatarUrl: user.profilePic,
                initials: getInitials(user.fullName),
            })),
        [usersQuery.data, search],
    );

    return {
        conversations,
        users,
        usersQuery,
        conversationsQuery,
        searchQuery,
        setSearchQuery,
        sidebarTab,
        setSidebarTab,
        activeUserId: userId ?? null,
        selectUser: (id: string) => navigate(`/chat/${id}`),
    };
}
