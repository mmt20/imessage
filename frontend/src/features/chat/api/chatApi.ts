import { axiosInstance } from "@/shared/lib/apiClient";
import type { Message, User } from "../types";

export async function fetchUsers(signal?: AbortSignal): Promise<User[]> {
    return (await axiosInstance.get<User[]>("/messages/users", { signal })).data;
}

export async function fetchConversations(signal?: AbortSignal): Promise<User[]> {
    return (await axiosInstance.get<User[]>("/messages/conversations", { signal })).data;
}

export async function fetchMessages(peerUserId: string, signal?: AbortSignal): Promise<Message[]> {
    return (await axiosInstance.get<Message[]>(`/messages/${peerUserId}`, { signal })).data;
}

export async function sendMessage(peerUserId: string, payload: { text?: string } | FormData): Promise<Message> {
    return (await axiosInstance.post<Message>(`/messages/send/${peerUserId}`, payload)).data;
}
