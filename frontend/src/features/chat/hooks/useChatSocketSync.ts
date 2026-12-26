import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { Socket } from "socket.io-client";
import { appendSocketMessage, applyConversationPinUpdated, applyMessageDeletedForMe, applyMessageEdited, applyMessageUnsent, applyReadEvent, bumpConversationToTop } from "../lib/messageCache";
import { bufferSocketMessage } from "../lib/socketMessageBuffer";
import { revokePreviewUrl } from "../lib/objectUrlRegistry";
import { useTypingStore } from "../store/useTypingStore";
import { applyReactionUpdate, reconcileReactionUpdates } from "../lib/reactionCache";
import type { ChatMessage, ConversationPinUpdatedEvent, Message, MessageDeletedForMeEvent, MessageEditedEvent, MessageUnsentEvent, MessagesReadEvent, ReactionUpdate } from "../types";
import { chatKeys } from "./queryKeys";
import { useChatUIStore } from "../store/useChatUIStore";
import { playIncomingSound } from "../lib/incomingSound";
import { reconcileMessageMutations } from "../lib/messageMutationCache";

export function useChatSocketSync(socket: Socket | null, viewerId: string | null) {
    const queryClient = useQueryClient();
    useEffect(() => {
        if (!socket || !viewerId) return;
        const heard = new Set<string>();
        const onMessage = (message: Message) => {
            const isOwn = String(message.senderId) === viewerId;
            if (!isOwn && String(message.receiverId) !== viewerId) return;
            const peerId = String(isOwn ? message.receiverId : message.senderId);
            if (!isOwn && !heard.has(message._id)) {
                heard.add(message._id);
                if (heard.size > 1000) heard.delete(heard.values().next().value!);
                if (useChatUIStore.getState().isSoundEnabled &&
                    (document.visibilityState === "hidden" || window.location.pathname.replace(/\/$/, "") !== `/chat/${peerId}`)) {
                    playIncomingSound();
                }
            }
            const key = chatKeys.messages(viewerId, peerId);
            const existing = queryClient.getQueryData<ChatMessage[]>(key);
            if (existing) {
                const matchedPending = isOwn && message.clientMessageId && existing.some((item) =>
                    item.kind === "pending" && item.clientId === message.clientMessageId);
                queryClient.setQueryData<ChatMessage[]>(key, (list = []) =>
                    reconcileMessageMutations(queryClient, viewerId,
                        reconcileReactionUpdates(queryClient, viewerId, appendSocketMessage(list, message, Date.now()))));
                if (matchedPending && message.clientMessageId && !message.image) {
                    const clientId = message.clientMessageId;
                    requestAnimationFrame(() => revokePreviewUrl(clientId));
                }
            } else if (queryClient.getQueryState(key)?.fetchStatus === "fetching") {
                // Preserve events received before the initial history request completes.
                bufferSocketMessage(viewerId, peerId, message);
            }
            bumpConversationToTop(queryClient, viewerId, peerId, message);
        };
        const onRead = (event: MessagesReadEvent) => applyReadEvent(queryClient, viewerId, event);
        const onReaction = (event: ReactionUpdate) => applyReactionUpdate(queryClient, viewerId, event);
        const onEdited = (event: MessageEditedEvent) => applyMessageEdited(queryClient, viewerId, event);
        const onUnsent = (event: MessageUnsentEvent) => applyMessageUnsent(queryClient, viewerId, event);
        const onDeletedForMe = (event: MessageDeletedForMeEvent) => applyMessageDeletedForMe(queryClient, viewerId, event);
        const onPinUpdated = (event: ConversationPinUpdatedEvent) => applyConversationPinUpdated(queryClient, viewerId, event);
        const timers = new Map<string, ReturnType<typeof setTimeout>>();
        const clearTyping = () => {
            for (const timer of timers.values()) clearTimeout(timer);
            timers.clear();
            useTypingStore.getState().resetTyping();
        };
        const onTypingStart = ({ fromUserId }: { fromUserId: string }) => {
            const previous = timers.get(fromUserId);
            if (previous) clearTimeout(previous);
            useTypingStore.getState().setTyping(fromUserId, true);
            timers.set(fromUserId, setTimeout(() => {
                timers.delete(fromUserId);
                useTypingStore.getState().setTyping(fromUserId, false);
            }, 4000));
        };
        const onTypingStop = ({ fromUserId }: { fromUserId: string }) => {
            const timer = timers.get(fromUserId);
            if (timer) clearTimeout(timer);
            timers.delete(fromUserId);
            useTypingStore.getState().setTyping(fromUserId, false);
        };
        const onReconnect = () => { void queryClient.invalidateQueries({ queryKey: chatKeys.all(viewerId) }); };
        socket.on("newMessage", onMessage);
        socket.on("messagesRead", onRead);
        socket.on("messageReaction", onReaction);
        socket.on("messageEdited", onEdited);
        socket.on("messageUnsent", onUnsent);
        socket.on("messageDeletedForMe", onDeletedForMe);
        socket.on("conversationPinUpdated", onPinUpdated);
        socket.on("typing:start", onTypingStart);
        socket.on("typing:stop", onTypingStop);
        socket.on("disconnect", clearTyping);
        socket.io.on("reconnect", onReconnect);
        return () => {
            socket.off("newMessage", onMessage);
            socket.off("messagesRead", onRead);
            socket.off("messageReaction", onReaction);
            socket.off("messageEdited", onEdited);
            socket.off("messageUnsent", onUnsent);
            socket.off("messageDeletedForMe", onDeletedForMe);
            socket.off("conversationPinUpdated", onPinUpdated);
            socket.off("typing:start", onTypingStart);
            socket.off("typing:stop", onTypingStop);
            socket.off("disconnect", clearTyping);
            clearTyping();
            socket.io.off("reconnect", onReconnect);
        };
    }, [socket, viewerId, queryClient]);
}
