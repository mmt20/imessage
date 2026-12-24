import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import type { Socket } from "socket.io-client";
import { appendSocketMessage, applyReadEvent, bumpConversationToTop } from "../lib/messageCache";
import { bufferSocketMessage } from "../lib/socketMessageBuffer";
import { revokePreviewUrl } from "../lib/objectUrlRegistry";
import type { ChatMessage, Message, MessagesReadEvent } from "../types";
import { chatKeys } from "./queryKeys";

export function useChatSocketSync(socket: Socket | null, viewerId: string | null) {
    const queryClient = useQueryClient();
    useEffect(() => {
        if (!socket || !viewerId) return;
        const onMessage = (message: Message) => {
            const isOwn = String(message.senderId) === viewerId;
            if (!isOwn && String(message.receiverId) !== viewerId) return;
            const peerId = String(isOwn ? message.receiverId : message.senderId);
            const key = chatKeys.messages(viewerId, peerId);
            const existing = queryClient.getQueryData<ChatMessage[]>(key);
            if (existing) {
                const matchedPending = isOwn && message.clientMessageId && existing.some((item) =>
                    item.kind === "pending" && item.clientId === message.clientMessageId);
                queryClient.setQueryData<ChatMessage[]>(key, (list = []) => appendSocketMessage(list, message, Date.now()));
                if (matchedPending && message.clientMessageId) {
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
        const onReconnect = () => { void queryClient.invalidateQueries({ queryKey: chatKeys.all(viewerId) }); };
        socket.on("newMessage", onMessage);
        socket.on("messagesRead", onRead);
        socket.io.on("reconnect", onReconnect);
        return () => {
            socket.off("newMessage", onMessage);
            socket.off("messagesRead", onRead);
            socket.io.off("reconnect", onReconnect);
        };
    }, [socket, viewerId, queryClient]);
}
