import { useLayoutEffect, useRef, type RefObject } from "react";

export interface FloatingPortalOptions {
    open: boolean;
    anchorRef: RefObject<HTMLElement | null>;
    panelRef: RefObject<HTMLElement | null>;
    onClose: () => void;
    computePosition: (anchorRect: DOMRect, panelRect: DOMRect) => { top: number; left: number };
    getInitialFocus?: (panel: HTMLElement) => HTMLElement | null;
}

function positionPanel(
    target: HTMLElement,
    panel: HTMLElement,
    computePosition: FloatingPortalOptions["computePosition"],
    onClose: () => void,
) {
    const rect = target.getBoundingClientRect();
    const scroller = target.closest("[data-chat-scroll]")?.getBoundingClientRect();
    if (scroller && (rect.bottom <= scroller.top || rect.top >= scroller.bottom)) {
        onClose();
        return;
    }
    const { top, left } = computePosition(rect, panel.getBoundingClientRect());
    panel.style.top = `${top}px`;
    panel.style.left = `${left}px`;
    panel.style.visibility = "visible";
}

export function useFloatingPortal({
    open,
    anchorRef,
    panelRef,
    onClose,
    computePosition,
    getInitialFocus,
}: FloatingPortalOptions) {
    const onCloseRef = useRef(onClose);
    const computePositionRef = useRef(computePosition);
    const getInitialFocusRef = useRef(getInitialFocus);
    const lastComputeRef = useRef(computePosition);

    useLayoutEffect(() => {
        onCloseRef.current = onClose;
        computePositionRef.current = computePosition;
        getInitialFocusRef.current = getInitialFocus;
    });

    useLayoutEffect(() => {
        const target = anchorRef.current;
        const panel = panelRef.current;
        if (!open || !target || !panel) return;

        const position = () => positionPanel(target, panel, computePositionRef.current, onCloseRef.current);

        let rafId: number | null = null;
        const schedulePosition = () => {
            if (rafId !== null) return;
            rafId = requestAnimationFrame(() => {
                rafId = null;
                position();
            });
        };

        const onPointerDown = (event: PointerEvent) => {
            const node = event.target;
            if (node instanceof Node && !target.contains(node) && !panel.contains(node)) {
                onCloseRef.current();
            }
        };

        const scrollTarget = target.closest("[data-chat-scroll]") ?? window;
        lastComputeRef.current = computePositionRef.current;
        position();
        getInitialFocusRef.current?.(panel)?.focus({ preventScroll: true });
        scrollTarget.addEventListener("scroll", schedulePosition, { passive: true });
        window.addEventListener("resize", schedulePosition, { passive: true });
        document.addEventListener("pointerdown", onPointerDown);
        return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            scrollTarget.removeEventListener("scroll", schedulePosition);
            window.removeEventListener("resize", schedulePosition);
            document.removeEventListener("pointerdown", onPointerDown);
        };
    }, [open, anchorRef, panelRef]);

    useLayoutEffect(() => {
        const target = anchorRef.current;
        const panel = panelRef.current;
        if (!open || !target || !panel || lastComputeRef.current === computePosition) return;
        lastComputeRef.current = computePosition;
        positionPanel(target, panel, computePosition, onCloseRef.current);
    }, [open, anchorRef, panelRef, computePosition]);
}
