import type { QueryClient } from "@tanstack/react-query";
import { chatKeys } from "../hooks/queryKeys";
import { isMessageHiddenForViewer, reconcilePinState } from "./messageMutationCache";
import type { ChatMessage, ConfirmedChatMessage, ConversationPinState, ConversationPinUpdatedEvent } from "../types";

export function applyPinState(client: QueryClient, viewerId: string, state: ConversationPinState) {
    client.setQueryData<ConversationPinState>(chatKeys.pin(viewerId, state.peerId), reconcilePinState(client, viewerId, state));
}

export function applyConversationPinUpdated(client: QueryClient, viewerId: string, event: ConversationPinUpdatedEvent) {
    const peerId = event.participants[0] === viewerId
        ? event.participants[1]
        : event.participants[1] === viewerId
            ? event.participants[0]
            : null;
    if (!peerId) return;
    const pinKey = chatKeys.pin(viewerId, peerId);
    const existing = client.getQueryData<ConversationPinState>(pinKey);
    if (existing && event.pinVersion <= existing.pinVersion) return;
    if (event.messageId === null || isMessageHiddenForViewer(client, viewerId, event.messageId)) {
        client.setQueryData<ConversationPinState>(pinKey, {
            peerId,
            pinnedMessage: null,
            pinnedBy: null,
            pinnedAt: null,
            pinVersion: event.pinVersion,
        });
        return;
    }
    const messages = client.getQueryData<ChatMessage[]>(chatKeys.messages(viewerId, peerId));
    const found = messages?.find((item): item is ConfirmedChatMessage =>
        item.kind === "confirmed" && item.message._id === event.messageId && !item.message.unsentAt);
    if (found) {
        const message = found.message;
        applyPinState(client, viewerId, {
            peerId,
            pinnedMessage: {
                _id: message._id,
                senderId: message.senderId,
                receiverId: message.receiverId,
                text: message.text ?? "",
                mediaKind: message.image ? "image" : message.video ? "video" : null,
                createdAt: message.createdAt ?? null,
                editedAt: message.editedAt ?? null,
                editVersion: message.editVersion ?? 0,
            },
            pinnedBy: event.pinnedBy,
            pinnedAt: event.pinnedAt,
            pinVersion: event.pinVersion,
        });
        return;
    }
    void client.invalidateQueries({ queryKey: pinKey });
}
