import type { QueryClient } from "@tanstack/react-query";
import { chatKeys } from "../hooks/queryKeys";
import type { ChatMessage, Message, ReactionUpdate } from "../types";

const updates = new WeakMap<QueryClient, Map<string, Map<string, ReactionUpdate>>>();

export function mergeReactionSnapshot(message: Message, cached?: Message): Message {
    if (!cached || (cached.reactionVersion ?? 0) <= (message.reactionVersion ?? 0)) return message;
    return { ...message, reactions: cached.reactions ?? [], reactionVersion: cached.reactionVersion };
}

export function applyMessageReactions(list: ChatMessage[], update: ReactionUpdate): ChatMessage[] {
    return list.map((item) => item.kind === "confirmed" && item.message._id === update.messageId &&
        (item.message.reactionVersion ?? 0) <= update.reactionVersion
        ? { ...item, message: { ...item.message, reactions: update.reactions, reactionVersion: update.reactionVersion } }
        : item);
}

export function applyReactionUpdate(client: QueryClient, viewerId: string, update: ReactionUpdate) {
    const viewers = updates.get(client) ?? new Map<string, Map<string, ReactionUpdate>>();
    const messages = viewers.get(viewerId) ?? new Map<string, ReactionUpdate>();
    const previous = messages.get(update.messageId);
    if (previous && previous.reactionVersion > update.reactionVersion) return;
    messages.set(update.messageId, update);
    if (messages.size > 1000) messages.delete(messages.keys().next().value!);
    viewers.set(viewerId, messages);
    updates.set(client, viewers);
    client.setQueriesData<ChatMessage[]>({ queryKey: [...chatKeys.all(viewerId), "messages"] },
        (list) => list && applyMessageReactions(list, update));
}

export function reconcileReactionUpdates(client: QueryClient, viewerId: string, list: ChatMessage[]) {
    const messages = updates.get(client)?.get(viewerId);
    if (!messages?.size) return list;
    return list.map((item) => {
        if (item.kind !== "confirmed") return item;
        const update = messages.get(item.message._id);
        return update && update.reactionVersion > (item.message.reactionVersion ?? 0)
            ? { ...item, message: { ...item.message, reactions: update.reactions, reactionVersion: update.reactionVersion } }
            : item;
    });
}

export function clearReactionUpdates(client: QueryClient) {
    updates.delete(client);
}
