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
    clientMessageId?: string;
    senderId: string;
    receiverId: string;
    text?: string;
    image?: string;
    video?: string;
    createdAt?: string;
    updatedAt?: string;
}

export interface ConfirmedChatMessage {
    kind: "confirmed";
    message: Message;
    receivedAt?: number;
}

export interface PendingChatMessage {
    kind: "pending";
    clientId: string;
    status: "sending" | "failed";
    senderId: string;
    receiverId: string;
    text?: string;
    previewUrl?: string;
    mediaKind?: "image" | "video";
    createdAt: string;
    retryPayload: { text?: string; file?: File };
}

export type ChatMessage = ConfirmedChatMessage | PendingChatMessage;
export type SidebarTab = "chats" | "users";
export type MessageRole = "me" | "them";

export interface UIMessage {
    id: string;
    role: MessageRole;
    text: string;
    time: string;
    createdAt?: string;
    imageUrl?: string;
    videoUrl?: string;
    kind: ChatMessage["kind"];
    status?: PendingChatMessage["status"];
    clientId?: string;
    retryPayload?: PendingChatMessage["retryPayload"];
}

export interface Peer {
    name: string;
    subtitle: string;
    avatarUrl: string;
    initials: string;
}

export interface ActiveConversation {
    id: string;
    peer: Peer;
    messages: UIMessage[];
}
