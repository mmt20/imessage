import { useCallback, useRef, type RefObject } from "react";
import { createPortal } from "react-dom";
import { useFloatingPortal } from "../hooks/useFloatingPortal";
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
    const computePosition = useCallback((rect: DOMRect, panelRect: DOMRect) => {
        const { width, height } = panelRect;
        const gap = 6;
        const edge = 8;
        const below = rect.bottom + gap;
        const above = rect.top - height - gap;
        const preferBelow = hasMedia || above < edge;
        const top = preferBelow && below + height <= window.innerHeight - edge
            ? below : above >= edge ? above : Math.min(below, window.innerHeight - height - edge);
        const left = own ? rect.right - width : rect.left;
        return {
            top: Math.max(edge, top),
            left: Math.max(edge, Math.min(left, window.innerWidth - width - edge)),
        };
    }, [own, hasMedia]);
    const getInitialFocus = useCallback((panel: HTMLElement) =>
        panel.querySelector<HTMLButtonElement>("button[aria-pressed='true']") ?? panel.querySelector<HTMLButtonElement>("button"),
    []);
    useFloatingPortal({
        open: true,
        anchorRef: anchor,
        panelRef: popup,
        onClose,
        computePosition,
        getInitialFocus,
    });

    return createPortal(
        <div ref={popup} data-reaction-picker className="fixed z-50 invisible motion-safe:animate-[chat-control-in_160ms_ease-out]">
            <ReactionPicker selected={selected} onSelect={onSelect} />
        </div>,
        document.body,
    );
}
