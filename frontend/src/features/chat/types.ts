export const ALLOWED_REACTIONS = ["👍", "❤️", "😂", "😮", "😢", "🔥"] as const;
export type AllowedReaction = (typeof ALLOWED_REACTIONS)[number];
export interface MessageReaction { userId: string; emoji: AllowedReaction }
export interface ReactionUpdate { messageId: string; reactions: MessageReaction[]; reactionVersion: number }
export interface ReplyPreview {
    messageId: string;
    senderId?: string;
    text?: string;
    mediaKind?: "image" | "video";
    deleted?: boolean;
}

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
    replyToMessageId?: string;
    replyTo?: ReplyPreview;
    senderId: string;
    receiverId: string;
    text?: string;
    image?: string;
    video?: string;
    readAt?: string | null;
    reactions?: MessageReaction[];
    reactionVersion?: number;
    createdAt?: string;
    updatedAt?: string;
    editedAt?: string | null;
    editVersion?: number;
    unsentAt?: string | null;
    isForwarded?: boolean;
}

export interface MessageEditedEvent {
    messageId: string; senderId: string; receiverId: string; text: string; editedAt: string | null; editVersion: number;
}
export interface MessageUnsentEvent {
    messageId: string; senderId: string; receiverId: string; unsentAt: string; editVersion: number;
}
export interface MessageDeletedForMeEvent { messageId: string; peerId: string }
export interface PinnedMessageSummary {
    _id: string;
    senderId: string;
    receiverId: string;
    text: string;
    mediaKind: "image" | "video" | null;
    createdAt: string | null;
    editedAt: string | null;
    editVersion: number;
}
export interface ConversationPinState {
    peerId: string;
    pinnedMessage: PinnedMessageSummary | null;
    pinnedBy: string | null;
    pinnedAt: string | null;
    pinVersion: number;
}
export interface ConversationPinUpdatedEvent {
    participants: [string, string];
    messageId: string | null;
    pinnedBy: string | null;
    pinnedAt: string | null;
    pinVersion: number;
}
export interface MessageApiError { code?: string; message: string }
export interface SearchMatch {
    _id: string; senderId: string; receiverId: string; text?: string; image?: string; video?: string;
    createdAt?: string; editedAt?: string | null; editVersion?: number; unsentAt?: string | null;
}

export interface ConversationSummary {
    user: User;
    lastMessage: Message;
    unreadCount: number;
}

export interface MessagesReadEvent {
    readerId: string;
    peerId: string;
    readThroughMessageId: string;
    readThroughCreatedAt: string;
    readAt: string;
    remainingUnreadCount: number;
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
    replyTo?: ReplyPreview;
    previewUrl?: string;
    mediaKind?: "image" | "video";
    createdAt: string;
    retryPayload: { text?: string; file?: File; replyToMessageId?: string };
}

export type ChatMessage = ConfirmedChatMessage | PendingChatMessage;
export type SidebarTab = "chats" | "users";
export type MessageRole = "me" | "them";

export interface UIMessage {
    id: string;
    role: MessageRole;
    senderId?: string;
    replyTo?: ReplyPreview;
    text: string;
    time: string;
    createdAt?: string;
    readAt?: string | null;
    reactions?: MessageReaction[];
    reactionVersion?: number;
    imageUrl?: string;
    videoUrl?: string;
    kind: ChatMessage["kind"];
    status?: PendingChatMessage["status"];
    clientId?: string;
    retryPayload?: PendingChatMessage["retryPayload"];
    editedAt?: string | null;
    unsentAt?: string | null;
    isForwarded?: boolean;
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
