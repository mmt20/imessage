import { getInitials } from "./useSelectedConversation";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { usePresenceStore } from "@/features/auth";
import { useNavigate } from "react-router";
import { useChatStore, type User } from "../store/useChatStore";
import type { ConversationRowUser } from "../components/chat/ConversationRow";

function toRowUser(user: User, onlineUsers: Record<string, true>): ConversationRowUser {
    return {
        id: user._id,
        name: user.fullName,
        avatarUrl: user.profilePic,
        initials: getInitials(user.fullName),
        isOnline: Boolean(onlineUsers[user._id]),
    };
}

export function useChatSidebar() {
    const conversations = useChatStore((state) => state.conversations);
    const users = useChatStore((state) => state.users);
    const searchQuery = useChatStore((state) => state.searchQuery);
    const setSearchQuery = useChatStore((state) => state.setSearchQuery);
    const sidebarTab = useChatStore((state) => state.sidebarTab);
    const setSidebarTab = useChatStore((state) => state.setSidebarTab);
    const activeConversationId = useChatStore((state) => state.activeConversationId);
    const navigate = useNavigate();
    const setActiveConversationId = (id: string | null) => navigate(id ? `/chat/${id}` : "/chat");
    const onlineUsers = usePresenceStore((state) => state.onlineUserIds);
    const isLargeScreen = useMediaQuery("(min-width: 1024px)");
    const search = searchQuery.trim().toLowerCase();
    const filterRows = (list: User[]) => list
        .map((user) => toRowUser(user, onlineUsers))
        .filter((user) => !search || user.name.toLowerCase().includes(search));

    return {
        conversations: filterRows(conversations),
        users: filterRows(users),
        searchQuery, setSearchQuery, sidebarTab, setSidebarTab,
        activeConversationId, setActiveConversationId, isLargeScreen,
    };
}
