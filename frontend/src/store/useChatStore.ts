import { create } from "zustand";
import { persist } from "zustand/middleware";
import { axiosInstance } from "@/shared/lib/apiClient";
import type { Socket } from "socket.io-client";
import toast from "react-hot-toast";
import { isAxiosError } from "axios";

export interface User {
    _id: string;
    clerkId?: string;
    email: string;
    fullName: string;
    profilePic: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface Message {
    _id: string;
    senderId: string;
    receiverId: string;
    text?: string;
    image?: string;
    video?: string;
    createdAt?: string;
    updatedAt?: string;
}

export type SidebarTab = "chats" | "users";

let sessionGeneration = 0;

/** Temporary cleanup for the legacy chat store until its query migration. */
export function resetLegacyChatSession() {
    sessionGeneration += 1;
    useChatStore.setState({
        users: [], conversations: [], messages: [], selectedUser: null,
        activeConversationId: null, searchQuery: "", composerText: "",
        isUsersLoading: false, isConversationsLoading: false,
        isMessagesLoading: false, isSendingMedia: false,
    });
}

export interface ChatStore {
    users: User[];
    conversations: User[];
    messages: Message[];
    selectedUser: User | null;
    isConversationsLoading: boolean;
    isUsersLoading: boolean;
    isMessagesLoading: boolean;
    activeConversationId: string | null;
    searchQuery: string;
    sidebarTab: SidebarTab;
    composerText: string;
    isSoundEnabled: boolean;
    isSendingMedia: boolean;

    getUsers: () => Promise<void>;
    getConversations: () => Promise<void>;
    getMessages: (userId: string) => Promise<void>;
    sendMessage: (messageData: { text?: string } | FormData) => Promise<boolean>;
    subscribeToMessages: (userId: string, socket: Socket | null) => () => void;
    setSelectedUser: (user: User | null) => void;
    setActiveConversationId: (conversationId: string | null) => void;
    setSearchQuery: (searchQuery: string) => void;
    setSidebarTab: (sidebarTab: SidebarTab) => void;
    setComposerText: (composerText: string) => void;
    setSoundEnabled: (isSoundEnabled: boolean) => void;
    sendTextMessage: (conversationId: string) => Promise<boolean | void>;
    sendMediaMessages: (params: { conversationId: string; file: File }) => Promise<boolean>;
}

export const useChatStore = create<ChatStore>()(
    persist(
        (set, get) => ({
    users: [],
    conversations: [],
    messages: [],
    selectedUser: null,
    isConversationsLoading: false,
    isUsersLoading: false,
    isMessagesLoading: false,
    activeConversationId: null,
    searchQuery: "",
    sidebarTab: "chats",
    composerText: "",
    isSoundEnabled: true,
    isSendingMedia: false,

    getUsers: async () => {
        const generation = sessionGeneration;
        set({ isUsersLoading: true });
        try {
            const res = await axiosInstance.get<User[]>("/messages/users");
            if (generation !== sessionGeneration) return;
            if (res.status === 200) {
                set((state) => {
                    const targetId = state.activeConversationId ?? state.selectedUser?._id ?? null;
                    const matchedUser = targetId
                        ? (res.data.find((user: User) => String(user._id) === String(targetId)) ?? null)
                        : null;
                    return {
                        users: res.data,
                        selectedUser: matchedUser,
                        activeConversationId: matchedUser ? state.activeConversationId : null,
                        messages: matchedUser ? state.messages : [],
                    };
                });
            }
        } catch (error) {
            console.error("Error in getUsers : ", error);
        } finally {
            if (generation === sessionGeneration) set({ isUsersLoading: false });
        }
    },

    getConversations: async () => {
        const generation = sessionGeneration;
        set({ isConversationsLoading: true });
        try {
            const res = await axiosInstance.get<User[]>("/messages/conversations");
            if (generation !== sessionGeneration) return;
            if (res.status === 200) {
                set((state) => ({
                    conversations: res.data,
                    selectedUser:
                        state.selectedUser ??
                        (state.activeConversationId
                            ? (res.data.find(
                                  (user: User) => String(user._id) === String(state.activeConversationId),
                              ) ?? null)
                            : null),
                }));
            }
        } catch (error) {
            console.error("Error in getConversations : ", error);
        } finally {
            if (generation === sessionGeneration) set({ isConversationsLoading: false });
        }
    },

    getMessages: async (userId: string) => {
        if (!userId) return;
        const generation = sessionGeneration;
        set({ isMessagesLoading: true });
        try {
            const res = await axiosInstance.get<Message[]>(`/messages/${userId}`);
            if (generation !== sessionGeneration) return;
            if (res.status === 200) {
                set({ messages: res.data });
            }
        } catch (error) {
            const message = isAxiosError(error) ? error.response?.data?.message : undefined;
            toast.error(message || "Failed to load messages");
        } finally {
            if (generation === sessionGeneration) set({ isMessagesLoading: false });
        }
    },

    sendMessage: async (messageData: { text?: string } | FormData) => {
        const generation = sessionGeneration;
        const { selectedUser, activeConversationId } = get();
        const receiverId = selectedUser?._id ?? activeConversationId;
        if (!receiverId) return false;
        try {
            const res = await axiosInstance.post<Message>(`/messages/send/${receiverId}`, messageData);
            if (generation !== sessionGeneration) return false;
            set((state) => ({ messages: [...state.messages, res.data] }));
            get().getConversations();
            return true;
        } catch (error) {
            if (generation !== sessionGeneration) return false;
            const message = isAxiosError(error) ? error.response?.data?.message : undefined;
            toast.error(message || "Failed to send messages");
            return false;
        }
    },

    subscribeToMessages: (userId: string, socket: Socket | null) => {
        if (!userId || !socket) return () => {};
        const onMessage = (newMessage: Message) => {
            // if i am not the recvier then i will not recive the message
            if (String(newMessage.senderId) !== String(userId)) return;
            set((state) => ({ messages: [...state.messages, newMessage] }));
            get().getConversations();
        };
        socket.on("newMessage", onMessage);
        return () => { socket.off("newMessage", onMessage); };
    },

    setSelectedUser: (user: User | null) => set({ selectedUser: user }),

    setActiveConversationId: (conversationId: string | null) =>
        set((state) => ({
            activeConversationId: conversationId,
            selectedUser:
                state.users.find((user) => String(user._id) === conversationId) ||
                state.conversations.find((user) => String(user._id) === conversationId) ||
                null,
            messages: conversationId ? state.messages : [],
        })),

    setSearchQuery: (searchQuery: string) => set({ searchQuery }),
    setSidebarTab: (sidebarTab: SidebarTab) => set({ sidebarTab }),
    setComposerText: (composerText: string) => set({ composerText }),
    setSoundEnabled: (isSoundEnabled: boolean) => set({ isSoundEnabled }),

    sendTextMessage: async (conversationId: string) => {
        const generation = sessionGeneration;
        const rawText = get().composerText;
        const messageText = rawText.trim();
        if (!messageText || !conversationId) return false;
        set({ composerText: "" });
        const didSend = await get().sendMessage({
            text: messageText,
        });
        if (!didSend && generation === sessionGeneration) {
            set((state) => ({ composerText: state.composerText || rawText }));
        }
        return didSend;
    },

    sendMediaMessages: async ({ conversationId, file }: { conversationId: string; file: File }) => {
        if (!conversationId || !file) return false;
        const generation = sessionGeneration;
        const formData = new FormData();
        formData.append("media", file);
        set({ isSendingMedia: true });
        try {
            return await get().sendMessage(formData);
        } finally {
            if (generation === sessionGeneration) set({ isSendingMedia: false });
        }
    },
        }),
        {
            name: "imessage-storage",
            partialize: (state) => ({
                isSoundEnabled: state.isSoundEnabled,
                sidebarTab: state.sidebarTab,
            }),
            // Ignore the activeConversationId saved by older versions.
            merge: (persisted, current) => {
                const saved = persisted as Partial<Pick<ChatStore, "isSoundEnabled" | "sidebarTab">>;
                return {
                    ...current,
                    isSoundEnabled: saved.isSoundEnabled ?? current.isSoundEnabled,
                    sidebarTab: saved.sidebarTab ?? current.sidebarTab,
                };
            },
        },
    ),
);
