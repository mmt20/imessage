import { useCallback, useEffect, useLayoutEffect, useRef, useState, type UIEvent } from "react";
import { useSocketConnection } from "@/shared/lib/socketConnection";
import type { Message, UIMessage } from "../types";

const NEAR_BOTTOM_PX = 120;

export function useScrollToBottom(peerUserId: string | null, messages: UIMessage[], isReady: boolean) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const contentRef = useRef<HTMLDivElement>(null);
    const connection = useSocketConnection();
    const nearBottom = useRef(true);
    const smoothScrolling = useRef(false);
    const pendingMediaResize = useRef(false);
    const smoothTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const [scrollState, setScrollState] = useState<{ peer: string | null; near: boolean }>({ peer: null, near: true });
    const [unseen, setUnseen] = useState<{ peer: string | null; ids: Set<string> }>(() => ({ peer: peerUserId, ids: new Set() }));
    if (unseen.peer !== peerUserId) setUnseen({ peer: peerUserId, ids: new Set() });
    const previousPeer = useRef<string | null>(null);
    const previousLastId = useRef<string | undefined>(undefined);
    const lastMessage = messages.at(-1);
    const lastId = lastMessage?.id;
    const lastRole = lastMessage?.role;

    const finishSmoothScroll = useCallback((element: HTMLDivElement) => {
        if (smoothTimer.current) clearTimeout(smoothTimer.current);
        smoothTimer.current = null;
        smoothScrolling.current = false;
        if (pendingMediaResize.current && nearBottom.current) element.scrollTop = element.scrollHeight;
        pendingMediaResize.current = false;
    }, []);

    const onScroll = useCallback((event: UIEvent<HTMLDivElement>) => {
        const element = event.currentTarget;
        if (smoothScrolling.current) {
            if (smoothTimer.current) clearTimeout(smoothTimer.current);
            smoothTimer.current = setTimeout(() => finishSmoothScroll(element), 150);
        }
        const near = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX;
        nearBottom.current = near;
        setScrollState((previous) => previous.peer === peerUserId && previous.near === near ? previous : { peer: peerUserId, near });
        if (near) setUnseen((previous) => previous.ids.size ? { peer: peerUserId, ids: new Set() } : previous);
    }, [peerUserId, finishSmoothScroll]);

    useEffect(() => {
        if (!connection || !peerUserId) return;
        const onMessage = (message: Message) => {
            if (message.senderId !== peerUserId || message.receiverId !== connection.viewerId || nearBottom.current) return;
            setUnseen((previous) => {
                if (previous.ids.has(message._id)) return previous;
                return { peer: peerUserId, ids: new Set([...previous.ids, message._id]) };
            });
        };
        connection.socket.on("newMessage", onMessage);
        return () => { connection.socket.off("newMessage", onMessage); };
    }, [connection, peerUserId]);

    useEffect(() => () => {
        if (smoothTimer.current) clearTimeout(smoothTimer.current);
        smoothScrolling.current = false;
        pendingMediaResize.current = false;
    }, []);

    const scrollElementToBottom = useCallback((element: HTMLDivElement, behavior: ScrollBehavior) => {
        if (smoothTimer.current) clearTimeout(smoothTimer.current);
        smoothScrolling.current = behavior === "smooth";
        pendingMediaResize.current = false;
        if (smoothScrolling.current) {
            smoothTimer.current = setTimeout(() => finishSmoothScroll(element), 1500);
        }
        element.scrollTo({ top: element.scrollHeight, behavior });
    }, [finishSmoothScroll]);

    useLayoutEffect(() => {
        const content = contentRef.current;
        const element = scrollRef.current;
        if (!content || !element || !isReady || typeof ResizeObserver === "undefined") return;
        const sizes = new Map<Element, { width: number; height: number }>();
        const observer = new ResizeObserver((entries) => {
            let changed = false;
            for (const { target } of entries) {
                const previous = sizes.get(target);
                const { width, height } = target.getBoundingClientRect();
                if (previous && (previous.width !== width || previous.height !== height)) changed = true;
                sizes.set(target, { width, height });
            }
            if (!changed) return;
            if (smoothScrolling.current) pendingMediaResize.current = true;
            else if (nearBottom.current) element.scrollTop = element.scrollHeight;
        });
        const syncMedia = () => {
            const media = new Set(content.querySelectorAll("img, video"));
            for (const target of sizes.keys()) {
                if (!media.has(target as HTMLImageElement | HTMLVideoElement)) {
                    observer.unobserve(target);
                    sizes.delete(target);
                }
            }
            for (const target of media) {
                if (sizes.has(target)) continue;
                const { width, height } = target.getBoundingClientRect();
                sizes.set(target, { width, height });
                observer.observe(target);
            }
        };
        syncMedia();
        const mutations = new MutationObserver(syncMedia);
        mutations.observe(content, { childList: true, subtree: true });
        return () => { mutations.disconnect(); observer.disconnect(); };
    }, [peerUserId, isReady]);

    const scrollToBottom = useCallback(() => {
        const element = scrollRef.current;
        if (!element) return;
        const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
        scrollElementToBottom(element, reducedMotion ? "auto" : "smooth");
        setUnseen({ peer: peerUserId, ids: new Set() });
    }, [peerUserId, scrollElementToBottom]);

    useLayoutEffect(() => {
        const element = scrollRef.current;
        if (!peerUserId || !isReady || !element) {
            previousPeer.current = null;
            nearBottom.current = true;
            return;
        }

        const switched = previousPeer.current !== peerUserId;
        const lastChanged = previousLastId.current !== lastId;
        const changed = lastChanged;
        if (switched) {
            nearBottom.current = true;
            scrollElementToBottom(element, "auto");
        } else if (changed && (nearBottom.current || (lastChanged && lastRole === "me"))) {
            const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            scrollElementToBottom(element, reducedMotion ? "auto" : "smooth");
        }
        previousPeer.current = peerUserId;
        previousLastId.current = lastId;
    }, [peerUserId, isReady, lastId, lastRole, scrollElementToBottom]);

    return {
        scrollRef, contentRef, onScroll, scrollToBottom,
        isNearBottom: scrollState.peer !== peerUserId || scrollState.near,
        unseenCount: unseen.peer === peerUserId ? unseen.ids.size : 0,
    };
}
