import { useLayoutEffect, useRef, type RefObject } from "react";
import type { UIMessage } from "../types";

export function useHistoryScrollAnchor(
    scrollRef: RefObject<HTMLDivElement | null>,
    peerUserId: string | null,
    messages: UIMessage[],
    isLoadingOlder: boolean,
) {
    const anchor = useRef<{ id: string; offset: number; firstId?: string; peer: string | null } | null>(null);

    const captureAnchor = () => {
        const container = scrollRef.current;
        if (!container) return;
        const top = container.getBoundingClientRect().top;
        const item = Array.from(container.querySelectorAll<HTMLElement>("[data-history-message]"))
            .find((element) => element.getBoundingClientRect().bottom > top);
        if (item?.dataset.historyMessage) {
            anchor.current = { id: item.dataset.historyMessage, offset: item.getBoundingClientRect().top - top, firstId: messages[0]?.id, peer: peerUserId };
        }
    };

    useLayoutEffect(() => {
        const saved = anchor.current;
        const container = scrollRef.current;
        if (!saved || !container) return;
        if (saved.peer !== peerUserId) { anchor.current = null; return; }
        if (saved.firstId === messages[0]?.id) return;
        const item = Array.from(container.querySelectorAll<HTMLElement>("[data-history-message]"))
            .find((element) => element.dataset.historyMessage === saved.id);
        if (item) {
            const offset = item.getBoundingClientRect().top - container.getBoundingClientRect().top;
            container.scrollTop += offset - saved.offset;
        }
        anchor.current = null;
    }, [messages, peerUserId, scrollRef]);

    return {
        captureAnchor,
        updateAnchorOnScroll: () => { if (anchor.current && isLoadingOlder) captureAnchor(); },
    };
}
