import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { formatMessageTime } from "@/shared/lib/date";
import { useChatStore, type User, type Message } from "../store/useChatStore";
import { useAuthUser, usePresenceStore, type AuthUser } from "@/features/auth";

export type MessageRole = "me" | "them";

export interface UIMessage {
    id: string;
    role: MessageRole;
    text: string;
    time: string;
    imageUrl?: string;
    videoUrl?: string;
}

export interface Peer {
    name: string;
    subtitle: string;
    isOnline: boolean;
    avatarUrl: string;
    initials: string;
}

export interface ActiveConversation {
    id: string;
    peer: Peer;
    messages: UIMessage[];
}

export interface MapUserToConversationParams {
    user: User;
    messages: Message[];
    authUser: AuthUser | null;
    onlineUsers: Record<string, true>;
}

export interface UseSelectedConversationReturn {
    activeConversation: ActiveConversation | null;
    activeConversationId: string | null;
    isLargeScreen: boolean;
}

// John Doe -> JD
export function getInitials(name?: string): string {
    if (!name) return "";
    return name
        .split(" ")
        .filter(Boolean)
        .map((namePart) => namePart[0] || "")
        .join("");
}

// mapUserToConversation is an adapter — it converts the raw backend shapes (a user document + an array of message documents) into the clean view-model that the chat UI components expect to render.

// Two transformations happen:
// 1. Messages → UI messages
// 2. User → peer

export function mapUserToConversation({
    user,
    messages,
    authUser,
    onlineUsers,
}: MapUserToConversationParams): ActiveConversation {
    const mappedMessages: UIMessage[] = messages.map((message: Message) => ({
        id: message._id,
        role: String(message.senderId) === String(authUser?._id) ? "me" : "them",
        text: message.text || "",
        time: formatMessageTime(message.createdAt),
        imageUrl: message.image,
        videoUrl: message.video,
    }));

    return {
        id: user._id,
        peer: {
            name: user.fullName,
            subtitle: user.email,
            isOnline: Boolean(onlineUsers[user._id]),
            avatarUrl: user.profilePic,
            initials: getInitials(user.fullName),
        },
        messages: mappedMessages,
    };
}

export function useSelectedConversation(): UseSelectedConversationReturn {
    const activeConversationId = useChatStore((state) => state.activeConversationId);
    const conversations = useChatStore((state) => state.conversations);
    const users = useChatStore((state) => state.users);
    const messages = useChatStore((state) => state.messages);

    const { data: authUser } = useAuthUser();
    const onlineUsers = usePresenceStore((state) => state.onlineUserIds);

    const isLargeScreen = useMediaQuery("(min-width: 1024px)");

    const selectedUser = activeConversationId
        ? users.find((user: User) => user._id === activeConversationId) ||
          conversations.find((user: User) => user._id === activeConversationId) ||
          null
        : null;

    const activeConversation: ActiveConversation | null = selectedUser
        ? mapUserToConversation({ user: selectedUser, messages, authUser: authUser ?? null, onlineUsers })
        : null;

    return {
        activeConversation,
        activeConversationId,
        isLargeScreen,
    };
}
