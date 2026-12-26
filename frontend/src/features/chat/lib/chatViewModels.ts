import { formatMessageTime } from "@/shared/lib/date";
import type { ChatMessage, Peer, UIMessage, User } from "../types";

export function getInitials(name: string) {
    return name.trim().split(/\s+/).filter(Boolean).map((part) => part[0]).join("");
}

export function toPeer(user: User): Peer {
    return {
        name: user.fullName,
        subtitle: user.email,
        avatarUrl: user.profilePic,
        initials: getInitials(user.fullName),
    };
}

export function toUIMessage(message: ChatMessage, viewerId?: string): UIMessage {
    if (message.kind === "pending") {
        return {
            id: message.clientId,
            role: "me",
            text: message.text ?? "",
            replyTo: message.replyTo,
            time: formatMessageTime(message.createdAt),
            createdAt: message.createdAt,
            imageUrl: message.mediaKind === "image" ? message.previewUrl : undefined,
            videoUrl: message.mediaKind === "video" ? message.previewUrl : undefined,
            kind: "pending",
            status: message.status,
            clientId: message.clientId,
            retryPayload: message.retryPayload,
        };
    }
    const dto = message.message;
    return {
        id: dto._id,
        role: dto.senderId === viewerId ? "me" : "them",
        senderId: dto.senderId,
        editedAt: dto.editedAt ?? null,
        unsentAt: dto.unsentAt ?? null,
        isForwarded: dto.isForwarded ?? false,
        replyTo: dto.replyTo ?? (dto.replyToMessageId ? { messageId: dto.replyToMessageId, deleted: true } : undefined),
        text: dto.text ?? "",
        time: formatMessageTime(dto.createdAt),
        createdAt: dto.createdAt,
        readAt: dto.readAt ?? null,
        reactions: dto.reactions ?? [],
        reactionVersion: dto.reactionVersion ?? 0,
        imageUrl: dto.image,
        videoUrl: dto.video,
        clientId: dto.senderId === viewerId ? dto.clientMessageId : undefined,
        kind: "confirmed",
    };
}
