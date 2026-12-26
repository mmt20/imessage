import { useCallback, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { CopyIcon, EllipsisIcon, ForwardIcon, PencilIcon, PinIcon, PinOffIcon, ReplyIcon, Trash2Icon } from "lucide-react";
import { toast } from "react-hot-toast";

export function MessageActionsMenu({ text, onReply, own, editDeadline, onEdit, onDelete, unsent = false, isPinned = false, onPinToggle, onForward }: {
    text: string;
    onReply: () => void;
    own: boolean;
    editDeadline?: number;
    onEdit?: () => void;
    onDelete?: () => void;
    unsent?: boolean;
    isPinned?: boolean;
    onPinToggle?: () => void;
    onForward?: () => void;
}) {
    const [open, setOpen] = useState(false);
    const [openedAt, setOpenedAt] = useState(0);
    const trigger = useRef<HTMLButtonElement>(null);
    const panel = useRef<HTMLDivElement>(null);
    const close = useCallback((restoreFocus = false) => {
        setOpen(false);
        if (restoreFocus) trigger.current?.focus();
    }, []);
    useLayoutEffect(() => {
        const target = trigger.current;
        const popup = panel.current;
        if (!open || !target || !popup) return;
        const position = () => {
            const rect = target.getBoundingClientRect();
            const scroll = target.closest("[data-chat-scroll]")?.getBoundingClientRect();
            if (scroll && (rect.bottom <= scroll.top || rect.top >= scroll.bottom)) { close(); return; }
            const { width, height } = popup.getBoundingClientRect();
            const top = rect.bottom + 6 + height <= window.innerHeight - 8 ? rect.bottom + 6 : rect.top - height - 6;
            popup.style.top = `${Math.max(8, top)}px`;
            popup.style.left = `${Math.max(8, Math.min(own ? rect.right - width : rect.left, window.innerWidth - width - 8))}px`;
            popup.style.visibility = "visible";
        };
        let frame: number | null = null;
        const schedule = () => {
            if (frame !== null) return;
            frame = requestAnimationFrame(() => { frame = null; position(); });
        };
        const outside = (event: PointerEvent) => {
            if (event.target instanceof Node && !target.contains(event.target) && !popup.contains(event.target)) close();
        };
        const scrollTarget = target.closest("[data-chat-scroll]") ?? window;
        position();
        Array.from(popup.querySelectorAll<HTMLButtonElement>("button")).find((button) => button.getClientRects().length > 0)?.focus({ preventScroll: true });
        scrollTarget.addEventListener("scroll", schedule, { passive: true });
        window.addEventListener("resize", schedule, { passive: true });
        document.addEventListener("pointerdown", outside);
        return () => {
            if (frame !== null) cancelAnimationFrame(frame);
            scrollTarget.removeEventListener("scroll", schedule);
            window.removeEventListener("resize", schedule);
            document.removeEventListener("pointerdown", outside);
        };
    }, [open, own, close]);
    const copy = async () => {
        close(true);
        try { await navigator.clipboard.writeText(text); toast.success("Text copied"); }
        catch { toast.error("Could not copy text"); }
    };
    const canEdit = !unsent && Boolean(onEdit && editDeadline && openedAt < editDeadline);
    const controlClass = "flex size-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface hover:text-accent focus-visible:outline-2 focus-visible:outline-accent";
    const hoverClass = "[@media(hover:hover)_and_(min-width:1024px)]:opacity-0 [@media(hover:hover)_and_(min-width:1024px)]:group-hover:opacity-100 group-focus-within:opacity-100";
    return <>
        {!unsent && (
            <button type="button" aria-label="Reply to message" onClick={onReply}
                className={`${controlClass} hidden lg:[@media(hover:hover)]:flex ${hoverClass}`}><ReplyIcon className="size-4" aria-hidden /></button>
        )}
        <button ref={trigger} type="button" aria-label="More message actions" aria-haspopup="menu" aria-expanded={open}
            className={`${controlClass} ${open ? "bg-surface text-accent" : hoverClass}`}
            onClick={() => {
                if (!open) setOpenedAt(Date.now());
                setOpen(!open);
            }}>
            <EllipsisIcon className="size-5" aria-hidden />
        </button>
        {open && createPortal(<div ref={panel} role="menu" aria-label="Message actions"
            className="invisible fixed z-50 min-w-40 rounded-xl border border-border bg-background p-1 shadow-lg motion-safe:animate-[chat-control-in_160ms_ease-out]"
            onKeyDown={(event) => {
                if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(true); }
                if (event.key === "Tab") close(true);
                if (["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) {
                    event.preventDefault();
                    const buttons = Array.from(panel.current?.querySelectorAll<HTMLButtonElement>("button") ?? [])
                        .filter((button) => button.getClientRects().length > 0);
                    const index = buttons.indexOf(document.activeElement as HTMLButtonElement);
                    const next = event.key === "Home" ? 0 : event.key === "End" ? buttons.length - 1 :
                        (index + (event.key === "ArrowDown" ? 1 : -1) + buttons.length) % buttons.length;
                    buttons[next]?.focus();
                }
            }}>
            {!unsent && (
                <button type="button" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface focus-visible:bg-surface focus-visible:outline-accent lg:[@media(hover:hover)]:hidden"
                    onClick={() => { close(); onReply(); }}><ReplyIcon className="size-4" aria-hidden /> Reply</button>
            )}
            {canEdit && <button type="button" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface focus-visible:bg-surface focus-visible:outline-accent"
                onClick={() => { close(); onEdit?.(); }}><PencilIcon className="size-4" aria-hidden /> Edit</button>}
            {!unsent && text.trim() && <button type="button" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface focus-visible:bg-surface focus-visible:outline-accent"
                onClick={() => { void copy(); }}><CopyIcon className="size-4" aria-hidden /> Copy text</button>}
            {!unsent && onPinToggle && <button type="button" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface focus-visible:bg-surface focus-visible:outline-accent"
                onClick={() => { close(true); onPinToggle(); }}>
                {isPinned ? <PinOffIcon className="size-4" aria-hidden /> : <PinIcon className="size-4" aria-hidden />}
                {isPinned ? "Unpin" : "Pin"}
            </button>}
            {!unsent && onForward && <button type="button" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm hover:bg-surface focus-visible:bg-surface focus-visible:outline-accent"
                onClick={() => { close(true); onForward(); }}><ForwardIcon className="size-4" aria-hidden /> Forward</button>}
            {onDelete && <button type="button" role="menuitem" className="flex w-full cursor-pointer items-center gap-2 rounded-lg px-3 py-2 text-left text-sm text-danger hover:bg-surface focus-visible:bg-surface focus-visible:outline-accent"
                onClick={() => { close(true); onDelete(); }}><Trash2Icon className="size-4" aria-hidden /> {unsent ? "Delete for me" : "Delete"}</button>}
        </div>, document.body)}
    </>;
}
