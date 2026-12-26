import { axiosInstance } from "@/shared/lib/apiClient";
import type { AllowedReaction, ConversationPinState, ConversationSummary, Message, MessageDeletedForMeEvent, MessageEditedEvent, MessageUnsentEvent, MessagesReadEvent, ReactionUpdate, SearchMatch, User } from "../types";

export async function fetchUsers(signal?: AbortSignal): Promise<User[]> {
    return (await axiosInstance.get<User[]>("/messages/users", { signal })).data;
}

export async function fetchConversations(signal?: AbortSignal): Promise<ConversationSummary[]> {
    return (await axiosInstance.get<ConversationSummary[]>("/messages/conversations", { signal })).data;
}

export async function markMessagesRead(peerId: string, upToMessageId: string): Promise<MessagesReadEvent> {
    return (await axiosInstance.post<MessagesReadEvent>(`/messages/${peerId}/read`, { upToMessageId })).data;
}

export async function setMessageReaction(messageId: string, emoji: AllowedReaction | null): Promise<ReactionUpdate> {
    return (await axiosInstance.put<ReactionUpdate>(`/messages/${messageId}/reaction`, { emoji })).data;
}

export async function editMessage(messageId: string, text: string): Promise<MessageEditedEvent> {
    return (await axiosInstance.patch<MessageEditedEvent>(`/messages/${messageId}`, { text })).data;
}

export async function unsendMessage(messageId: string): Promise<MessageUnsentEvent> {
    return (await axiosInstance.delete<MessageUnsentEvent>(`/messages/${messageId}`)).data;
}

export async function deleteMessageForMe(messageId: string): Promise<MessageDeletedForMeEvent> {
    return (await axiosInstance.delete<MessageDeletedForMeEvent>(`/messages/${messageId}/for-me`)).data;
}

export async function fetchPinnedMessage(peerUserId: string, signal?: AbortSignal): Promise<ConversationPinState> {
    return (await axiosInstance.get<ConversationPinState>(`/messages/conversations/${peerUserId}/pin`, { signal })).data;
}

export async function pinMessage(peerUserId: string, messageId: string): Promise<ConversationPinState> {
    return (await axiosInstance.put<ConversationPinState>(`/messages/conversations/${peerUserId}/pin`, { messageId })).data;
}

export async function unpinConversation(peerUserId: string, expectedMessageId?: string): Promise<ConversationPinState> {
    return (await axiosInstance.delete<ConversationPinState>(`/messages/conversations/${peerUserId}/pin`, {
        params: expectedMessageId ? { expectedMessageId } : undefined,
    })).data;
}

export async function forwardMessage(
    messageId: string,
    recipientIds: string[],
    forwardRequestId: string,
): Promise<{ messages: Message[] }> {
    return (await axiosInstance.post<{ messages: Message[] }>(`/messages/${messageId}/forward`, {
        recipientIds,
        forwardRequestId,
    })).data;
}

export interface SearchMessagesPage {
    matches: SearchMatch[];
    nextCursor: string | null;
}

export async function searchMessages(
    peerUserId: string,
    query: string,
    options?: { limit?: number; cursor?: string; signal?: AbortSignal },
): Promise<SearchMessagesPage> {
    return (await axiosInstance.get<SearchMessagesPage>(`/messages/conversations/${peerUserId}/search`, {
        signal: options?.signal,
        params: {
            q: query,
            limit: options?.limit ?? 20,
            ...(options?.cursor ? { cursor: options.cursor } : {}),
        },
    })).data;
}

export async function fetchMessages(peerUserId: string, signal?: AbortSignal): Promise<Message[]> {
    return (await axiosInstance.get<Message[]>(`/messages/${peerUserId}`, { signal })).data;
}

export interface MessagePage {
    messages: Message[];
    nextCursor: string | null;
}

export async function fetchMessagePage(peerUserId: string, cursor?: string, signal?: AbortSignal): Promise<MessagePage> {
    return (await axiosInstance.get<MessagePage>(`/messages/${peerUserId}`, {
        signal, params: { limit: 50, ...(cursor ? { cursor } : {}) },
    })).data;
}

export async function sendMessage(peerUserId: string, payload: { text?: string; clientMessageId: string; replyToMessageId?: string } | FormData): Promise<Message> {
    return (await axiosInstance.post<Message>(`/messages/send/${peerUserId}`, payload)).data;
}
