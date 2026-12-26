import type { QueryClient } from "@tanstack/react-query";
import { chatKeys } from "../hooks/queryKeys";
import { noteConversationChange } from "./conversationCache";
import { bufferOlderReadEvent, bufferReadEvent } from "./socketMessageBuffer";
import type { ChatMessage, ConversationSummary, MessagesReadEvent } from "../types";

export function applyMessagesRead(list: ChatMessage[], event: MessagesReadEvent): ChatMessage[] {
    const boundaryTime = Date.parse(event.readThroughCreatedAt);
    return list.map((item) => {
        if (item.kind !== "confirmed" || item.message.receiverId !== event.readerId ||
            item.message.senderId !== event.peerId || item.message.readAt) return item;
        const time = Date.parse(item.message.createdAt ?? "");
        if (time < boundaryTime || (time === boundaryTime && item.message._id <= event.readThroughMessageId)) {
            return { ...item, message: { ...item.message, readAt: event.readAt } };
        }
        return item;
    });
}

export function applyReadEvent(queryClient: QueryClient, viewerId: string, event: MessagesReadEvent) {
    const otherId = event.readerId === viewerId ? event.peerId : event.peerId === viewerId ? event.readerId : null;
    if (!otherId) return;
    noteConversationChange(queryClient, viewerId);
    bufferOlderReadEvent(viewerId, otherId, event);
    const messagesKey = chatKeys.messages(viewerId, otherId);
    if (queryClient.getQueryState(messagesKey)?.fetchStatus === "fetching") {
        bufferReadEvent(viewerId, otherId, event);
    }
    if (queryClient.getQueryData(messagesKey)) {
        queryClient.setQueryData<ChatMessage[]>(messagesKey, (list = []) => applyMessagesRead(list, event));
    }
    const key = chatKeys.conversations(viewerId);
    queryClient.setQueryData<ConversationSummary[]>(key, (list) => list?.map((summary) => {
        if (summary.user._id !== otherId) return summary;
        const last = summary.lastMessage;
        const time = Date.parse(last.createdAt ?? "");
        const boundaryTime = Date.parse(event.readThroughCreatedAt);
        const within = time < boundaryTime || (time === boundaryTime && last._id <= event.readThroughMessageId);
        if (!within || last.receiverId !== event.readerId || last.senderId !== event.peerId) return summary;
        return {
            ...summary,
            lastMessage: { ...last, readAt: last.readAt ?? event.readAt },
            unreadCount: event.readerId === viewerId ? 0 : summary.unreadCount,
        };
    }));
    // Counts are snapshots and may overlap newer arrivals or another tab's read.
    void queryClient.invalidateQueries({ queryKey: key });
}
