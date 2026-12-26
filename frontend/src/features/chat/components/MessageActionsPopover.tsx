import { useCallback, useRef, type KeyboardEvent, type RefObject } from "react";
import { createPortal } from "react-dom";
import { CopyIcon, ForwardIcon, PencilIcon, PinIcon, PinOffIcon, ReplyIcon, Trash2Icon } from "lucide-react";
import { useFloatingPortal } from "../hooks/useFloatingPortal";

const ITEM_CLASS = "flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface focus-visible:bg-surface focus-visible:outline-accent";

export function MessageActionsPopover({
    triggerRef,
    own,
    unsent,
    text,
    canEdit,
    isPinned,
    onClose,
    onReply,
    onEdit,
    onCopy,
    onPinToggle,
    onForward,
    onDelete,
}: {
    triggerRef: RefObject<HTMLButtonElement | null>;
    own: boolean;
    unsent: boolean;
    text: string;
    canEdit: boolean;
    isPinned: boolean;
    onClose: (restoreFocus?: boolean) => void;
    onReply: () => void;
    onEdit?: () => void;
    onCopy: () => void;
    onPinToggle?: () => void;
    onForward?: () => void;
    onDelete?: () => void;
}) {
    const panelRef = useRef<HTMLDivElement>(null);
    const computePosition = useCallback((rect: DOMRect, panelRect: DOMRect) => {
        const { width, height } = panelRect;
        const top = rect.bottom + 6 + height <= window.innerHeight - 8 ? rect.bottom + 6 : rect.top - height - 6;
        return {
            top: Math.max(8, top),
            left: Math.max(8, Math.min(own ? rect.right - width : rect.left, window.innerWidth - width - 8)),
        };
    }, [own]);
    const getInitialFocus = useCallback((popup: HTMLElement) =>
        Array.from(popup.querySelectorAll<HTMLButtonElement>("button")).find((button) => button.getClientRects().length > 0) ?? null,
    []);

    useFloatingPortal({
        open: true,
        anchorRef: triggerRef,
        panelRef,
        onClose,
        computePosition,
        getInitialFocus,
    });

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onClose(true);
        }
        if (event.key === "Tab") onClose(true);
        if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
            event.preventDefault();
            const buttons = Array.from(panelRef.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])
                .filter((button) => button.getClientRects().length > 0);
            const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
            const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
                (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
            buttons[next]?.focus();
        }
    };

    return createPortal(
        <div
            ref={panelRef}
            role="menu"
            aria-label="Message actions"
            className="invisible fixed z-50 min-w-40 rounded-xl border border-border bg-background p-1 shadow-lg motion-safe:animate-[chat-control-in_160ms_ease-out]"
            onKeyDown={handleKeyDown}
        >
            {!unsent && (
                <button type="button" role="menuitem" className={`${ITEM_CLASS} lg:[@media(hover:hover)]:hidden`}
                    onClick={() => { onClose(); onReply(); }}><ReplyIcon className="size-4" aria-hidden /> Reply</button>
            )}
            {canEdit && <button type="button" role="menuitem" className={ITEM_CLASS}
                onClick={() => { onClose(); onEdit?.(); }}><PencilIcon className="size-4" aria-hidden /> Edit</button>}
            {!unsent && text.trim() && <button type="button" role="menuitem" className={ITEM_CLASS}
                onClick={onCopy}><CopyIcon className="size-4" aria-hidden /> Copy text</button>}
            {!unsent && onPinToggle && <button type="button" role="menuitem" className={ITEM_CLASS}
                onClick={() => { onClose(true); onPinToggle(); }}>
                {isPinned ? <PinOffIcon className="size-4" aria-hidden /> : <PinIcon className="size-4" aria-hidden />}
                {isPinned ? "Unpin" : "Pin"}
            </button>}
            {!unsent && onForward && <button type="button" role="menuitem" className={ITEM_CLASS}
                onClick={() => { onClose(true); onForward(); }}><ForwardIcon className="size-4" aria-hidden /> Forward</button>}
            {onDelete && <button type="button" role="menuitem" className={`${ITEM_CLASS} text-danger`}
                onClick={() => { onClose(true); onDelete(); }}><Trash2Icon className="size-4" aria-hidden /> {unsent ? "Delete for me" : "Delete"}</button>}
        </div>,
        document.body,
    );
}
