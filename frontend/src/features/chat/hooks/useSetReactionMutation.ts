import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-hot-toast";
import { setMessageReaction } from "../api/chatApi";
import { applyReactionUpdate, clearReactionUpdates } from "../lib/reactionCache";
import { reactionKey, useReactionStore } from "../store/useReactionStore";
import type { AllowedReaction, ChatMessage } from "../types";
import { chatKeys } from "./queryKeys";

interface ReactionQueue { desired: AllowedReaction | null; sequence: number }
const queues = new WeakMap<QueryClient, Map<string, ReactionQueue>>();

export function resetReactionState(client: QueryClient) {
    queues.delete(client);
    clearReactionUpdates(client);
    useReactionStore.getState().reset();
}

function confirmedChoice(client: QueryClient, viewerId: string, messageId: string) {
    const queries = client.getQueriesData<ChatMessage[]>({ queryKey: [...chatKeys.all(viewerId), "messages"] });
    for (const [, list] of queries) {
        const item = list?.find((entry) => entry.kind === "confirmed" && entry.message._id === messageId);
        if (item?.kind === "confirmed") return item.message.reactions?.find((reaction) => reaction.userId === viewerId)?.emoji ?? null;
    }
    return undefined;
}

export function useSetReactionMutation(viewerId?: string) {
    const client = useQueryClient();
    const setReaction = (messageId: string, desired: AllowedReaction | null) => {
        if (!viewerId) return;
        const key = reactionKey(viewerId, messageId);
        const all = queues.get(client) ?? new Map<string, ReactionQueue>();
        queues.set(client, all);
        useReactionStore.getState().setOverlay(key, desired);
        const existing = all.get(key);
        if (existing) {
            existing.desired = desired;
            existing.sequence++;
            return;
        }
        const queue: ReactionQueue = { desired, sequence: 0 };
        all.set(key, queue);
        const current = () => queues.get(client) === all && all.get(key) === queue;
        const run = async () => {
            while (current()) {
                const sequence = queue.sequence;
                const choice = queue.desired;
                try {
                    const result = await setMessageReaction(messageId, choice);
                    if (!current()) return;
                    applyReactionUpdate(client, viewerId, result);
                } catch (error) {
                    if (!current()) return;
                    if (queue.sequence === sequence) {
                        // A lost response may have committed. Refresh before deciding whether to retry.
                        await client.invalidateQueries({ queryKey: [...chatKeys.all(viewerId), "messages"] });
                        if (!current()) return;
                        if (queue.sequence === sequence && confirmedChoice(client, viewerId, messageId) !== choice &&
                            isAxiosError(error) && !error.response) {
                            try {
                                const result = await setMessageReaction(messageId, choice);
                                if (!current()) return;
                                applyReactionUpdate(client, viewerId, result);
                            } catch {
                                if (current()) {
                                    await client.invalidateQueries({ queryKey: [...chatKeys.all(viewerId), "messages"] });
                                    if (current() && queue.sequence === sequence &&
                                        confirmedChoice(client, viewerId, messageId) !== choice) {
                                        toast.error("Unable to save reaction");
                                    }
                                }
                            }
                        } else if (queue.sequence === sequence && confirmedChoice(client, viewerId, messageId) !== choice) {
                            toast.error("Unable to save reaction");
                        }
                    }
                }
                if (!current()) return;
                if (queue.sequence !== sequence) continue;
                all.delete(key);
                useReactionStore.getState().clearOverlay(key);
                return;
            }
        };
        void run();
    };
    return { setReaction };
}
