import { useCallback, useLayoutEffect, useRef, useState, type UIEvent } from "react";
import type { UIMessage } from "../types";

const NEAR_BOTTOM_PX = 120;

export function useScrollToBottom(peerUserId: string | null, messages: UIMessage[], isReady: boolean) {
    const scrollRef = useRef<HTMLDivElement>(null);
    const nearBottom = useRef(true);
    const [scrollState, setScrollState] = useState<{ peer: string | null; near: boolean }>({ peer: null, near: true });
    const previousPeer = useRef<string | null>(null);
    const previousLastId = useRef<string | undefined>(undefined);
    const lastMessage = messages.at(-1);
    const lastId = lastMessage?.id;
    const lastRole = lastMessage?.role;

    const onScroll = useCallback((event: UIEvent<HTMLDivElement>) => {
        const element = event.currentTarget;
        const near = element.scrollHeight - element.scrollTop - element.clientHeight < NEAR_BOTTOM_PX;
        nearBottom.current = near;
        setScrollState((previous) => previous.peer === peerUserId && previous.near === near ? previous : { peer: peerUserId, near });
    }, [peerUserId]);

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
            element.scrollTo({ top: element.scrollHeight, behavior: "auto" });
        } else if (changed && (nearBottom.current || (lastChanged && lastRole === "me"))) {
            const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
            element.scrollTo({ top: element.scrollHeight, behavior: reducedMotion ? "auto" : "smooth" });
        }
        previousPeer.current = peerUserId;
        previousLastId.current = lastId;
    }, [peerUserId, isReady, lastId, lastRole]);

    return { scrollRef, onScroll, isNearBottom: scrollState.peer !== peerUserId || scrollState.near };
}
