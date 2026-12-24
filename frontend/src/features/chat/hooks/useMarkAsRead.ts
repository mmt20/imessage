import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { markMessagesRead } from "../api/chatApi";
import { applyReadEvent } from "../lib/messageCache";
import type { UIMessage } from "../types";
import { useChatViewerId } from "./useChatViewerId";

function subscribeVisibility(callback: () => void) {
    document.addEventListener("visibilitychange", callback);
    return () => document.removeEventListener("visibilitychange", callback);
}

export function useMarkAsRead(peerId: string | null, isNearBottom: boolean, messages: UIMessage[]) {
    const viewerId = useChatViewerId();
    const queryClient = useQueryClient();
    const visible = useSyncExternalStore(subscribeVisibility, () => document.visibilityState === "visible", () => false);
    const inFlight = useRef(new Map<string, Promise<void>>());
    const [attempt, setAttempt] = useState({ key: "", count: 0 });
    const boundary = [...messages].reverse().find((message) =>
        message.kind === "confirmed" && message.role === "them" && !message.readAt)?.id;
    const key = viewerId && peerId && visible && isNearBottom && boundary
        ? JSON.stringify([viewerId, peerId, boundary]) : "";
    if (attempt.key !== key) setAttempt({ key, count: 0 });
    const retry = attempt.key === key ? attempt.count : 0;

    useEffect(() => {
        if (!viewerId || !peerId || !visible || !isNearBottom || !boundary || retry >= 4) return;
        let active = true;
        let timer: ReturnType<typeof setTimeout> | undefined;
        let request = inFlight.current.get(key);
        if (!request) {
            request = markMessagesRead(peerId, boundary)
                .then((event) => { applyReadEvent(queryClient, viewerId, event); })
                .finally(() => { inFlight.current.delete(key); });
            inFlight.current.set(key, request);
        }
        void request.catch(() => {
            void queryClient.invalidateQueries({ queryKey: ["chat", viewerId, "conversations"] });
            if (active) timer = setTimeout(() => setAttempt({ key, count: retry + 1 }), Math.min(1000 * 2 ** retry, 8000));
        });
        return () => {
            active = false;
            if (timer) clearTimeout(timer);
        };
    }, [viewerId, peerId, visible, isNearBottom, boundary, key, retry, queryClient]);
}
