import type { QueryClient } from "@tanstack/react-query";
import { chatKeys } from "../hooks/queryKeys";
import { useChatUIStore } from "../store/useChatUIStore";
import { reactionKey, useReactionStore } from "../store/useReactionStore";
import { compareMessages } from "./messageListCache";
import { recordMessageDeletedForViewer, recordMessageEdit, recordMessageUnsent } from "./messageMutationCache";
import type {
    ConversationPinState, ConversationSummary, Message,
    MessageDeletedForMeEvent, MessageEditedEvent, MessageUnsentEvent, User,
} from "../types";

const conversationRevisions = new WeakMap<QueryClient, Map<string, number>>();
const handledConversationMessages = new WeakMap<QueryClient, Set<string>>();

export function conversationRevision(client: QueryClient, viewerId: string) {
    return conversationRevisions.get(client)?.get(viewerId) ?? 0;
}

export function noteConversationChange(client: QueryClient, viewerId: string) {
    const revisions = conversationRevisions.get(client) ?? new Map<string, number>();
    revisions.set(viewerId, conversationRevision(client, viewerId) + 1);
    conversationRevisions.set(client, revisions);
}

function clearComposerTargetsForMessage(peerId: string, messageId: string) {
    const ui = useChatUIStore.getState();
    if (ui.editingTargets[peerId]?.messageId === messageId) ui.clearEditingTarget(peerId);
    if (ui.replyTargets[peerId]?.messageId === messageId) ui.setReplyTarget(peerId, null);
}

export function applyMessageEdited(client: QueryClient, viewerId: string, event: MessageEditedEvent) {
    if (event.senderId !== viewerId && event.receiverId !== viewerId) return;
    noteConversationChange(client, viewerId);
    recordMessageEdit(client, viewerId, event);
}

export function applyMessageUnsent(client: QueryClient, viewerId: string, event: MessageUnsentEvent) {
    if (event.senderId !== viewerId && event.receiverId !== viewerId) return;
    const peerId = event.senderId === viewerId ? event.receiverId : event.senderId;
    noteConversationChange(client, viewerId);
    recordMessageUnsent(client, viewerId, event);
    useReactionStore.getState().clearOverlay(reactionKey(viewerId, event.messageId));
    clearComposerTargetsForMessage(peerId, event.messageId);
    void client.invalidateQueries({ queryKey: chatKeys.conversations(viewerId) });
}

export function applyMessageDeletedForMe(client: QueryClient, viewerId: string, event: MessageDeletedForMeEvent) {
    noteConversationChange(client, viewerId);
    const matchesPin = client.getQueryData<ConversationPinState>(chatKeys.pin(viewerId, event.peerId))?.pinnedMessage?._id === event.messageId;
    recordMessageDeletedForViewer(client, viewerId, event.messageId);
    useReactionStore.getState().clearOverlay(reactionKey(viewerId, event.messageId));
    clearComposerTargetsForMessage(event.peerId, event.messageId);
    if (matchesPin) {
        void client.invalidateQueries({ queryKey: chatKeys.pin(viewerId, event.peerId) });
    }
}

export function bumpConversationToTop(queryClient: QueryClient, viewerId: string, peerUserId: string, message: Message) {
    const handled = handledConversationMessages.get(queryClient) ?? new Set<string>();
    const messageKey = JSON.stringify([viewerId, message._id]);
    if (handled.has(messageKey)) return;
    handled.add(messageKey);
    if (handled.size > 1000) handled.delete(handled.values().next().value!);
    handledConversationMessages.set(queryClient, handled);
    noteConversationChange(queryClient, viewerId);
    const key = chatKeys.conversations(viewerId);
    const conversations = queryClient.getQueryData<ConversationSummary[]>(key);
    const current = conversations?.find((item) => item.user._id === peerUserId);
    const user = current?.user
        ?? queryClient.getQueryData<User[]>(chatKeys.users(viewerId))?.find((item) => item._id === peerUserId);
    if (user && conversations) {
        // A fetched summary can already include a message whose socket event arrives later.
        const newerThanSummary = !current || compareMessages(message, current.lastMessage) > 0;
        const incoming = message.receiverId === viewerId && !message.readAt && newerThanSummary;
        const lastMessage = current && compareMessages(current.lastMessage, message) > 0 ? current.lastMessage : message;
        const summary: ConversationSummary = { user, lastMessage, unreadCount: (current?.unreadCount ?? 0) + (incoming ? 1 : 0) };
        queryClient.setQueryData<ConversationSummary[]>(key, [summary, ...conversations.filter((item) => item.user._id !== peerUserId)]
            .sort((a, b) => compareMessages(b.lastMessage, a.lastMessage)));
    }
    void queryClient.invalidateQueries({ queryKey: key });
}
