import { useLayoutEffect, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import type { AllowedReaction } from "../types";
import { ReactionPicker } from "./ReactionPicker";

interface ReactionPickerPortalProps {
    anchor: RefObject<HTMLDivElement | null>;
    own: boolean;
    hasMedia: boolean;
    selected?: AllowedReaction;
    onSelect: (emoji: AllowedReaction) => void;
    onClose: () => void;
}

export function ReactionPickerPortal({ anchor, own, hasMedia, selected, onSelect, onClose }: ReactionPickerPortalProps) {
    const popup = useRef<HTMLDivElement>(null);
    useLayoutEffect(() => {
        const target = anchor.current;
        const panel = popup.current;
        if (!target || !panel) return;
        const position = () => {
            const rect = target.getBoundingClientRect();
            const scroller = target.closest("[data-chat-scroll]")?.getBoundingClientRect();
            if (scroller && (rect.bottom <= scroller.top || rect.top >= scroller.bottom)) {
                onClose();
                return;
            }
            const { width, height } = panel.getBoundingClientRect();
            const gap = 6;
            const edge = 8;
            const below = rect.bottom + gap;
            const above = rect.top - height - gap;
            const preferBelow = hasMedia || above < edge;
            const top = preferBelow && below + height <= window.innerHeight - edge
                ? below : above >= edge ? above : Math.min(below, window.innerHeight - height - edge);
            const left = own ? rect.right - width : rect.left;
            panel.style.top = `${Math.max(edge, top)}px`;
            panel.style.left = `${Math.max(edge, Math.min(left, window.innerWidth - width - edge))}px`;
            panel.style.visibility = "visible";
        };
        const onPointerDown = (event: PointerEvent) => {
            const node = event.target;
            if (node instanceof Node && !target.contains(node) && !panel.contains(node)) onClose();
        };
        let rafId: number | null = null;
        const schedulePosition = () => {
            if (rafId !== null) return;
            rafId = requestAnimationFrame(() => {
                rafId = null;
                position();
            });
        };
        const scrollTarget = target.closest("[data-chat-scroll]") ?? window;
        position();
        const first = panel.querySelector<HTMLButtonElement>("button[aria-pressed='true']") ?? panel.querySelector<HTMLButtonElement>("button");
        first?.focus({ preventScroll: true });
        scrollTarget.addEventListener("scroll", schedulePosition, { passive: true });
        window.addEventListener("resize", schedulePosition, { passive: true });
        document.addEventListener("pointerdown", onPointerDown);
        return () => {
            if (rafId !== null) cancelAnimationFrame(rafId);
            scrollTarget.removeEventListener("scroll", schedulePosition);
            window.removeEventListener("resize", schedulePosition);
            document.removeEventListener("pointerdown", onPointerDown);
        };
    }, [anchor, own, hasMedia, onClose]);

    return createPortal(
        <div ref={popup} data-reaction-picker className="fixed z-50 invisible motion-safe:animate-[chat-control-in_160ms_ease-out]">
            <ReactionPicker selected={selected} onSelect={onSelect} />
        </div>,
        document.body,
    );
}
