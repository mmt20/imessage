import { useRef } from "react";
import { EllipsisIcon, ReplyIcon } from "lucide-react";
import { useMessageActionsMenu } from "../hooks/useMessageActionsMenu";
import { MessageActionsPopover } from "./MessageActionsPopover";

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
    const trigger = useRef<HTMLButtonElement>(null);
    const menu = useMessageActionsMenu({
        triggerRef: trigger,
        text,
        unsent,
        editDeadline,
        hasEditHandler: Boolean(onEdit),
    });

    const controlClass = "flex size-8 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface hover:text-accent focus-visible:outline-2 focus-visible:outline-accent";
    const hoverClass = "[@media(hover:hover)_and_(min-width:1024px)]:opacity-0 [@media(hover:hover)_and_(min-width:1024px)]:group-hover:opacity-100 group-focus-within:opacity-100";

    return <>
        {!unsent && (
            <button type="button" aria-label="Reply to message" onClick={onReply}
                className={`${controlClass} hidden lg:[@media(hover:hover)]:flex ${hoverClass}`}><ReplyIcon className="size-4" aria-hidden /></button>
        )}
        <button ref={trigger} type="button" aria-label="More message actions" aria-haspopup="menu" aria-expanded={menu.open}
            className={`${controlClass} ${menu.open ? "bg-surface text-accent" : hoverClass}`}
            onClick={menu.toggle}>
            <EllipsisIcon className="size-5" aria-hidden />
        </button>
        {menu.open && (
            <MessageActionsPopover
                triggerRef={trigger}
                own={own}
                unsent={unsent}
                text={text}
                canEdit={menu.canEdit}
                isPinned={isPinned}
                onClose={menu.close}
                onReply={onReply}
                onEdit={onEdit}
                onCopy={() => { void menu.copyText(); }}
                onPinToggle={onPinToggle}
                onForward={onForward}
                onDelete={onDelete}
            />
        )}
    </>;
}
