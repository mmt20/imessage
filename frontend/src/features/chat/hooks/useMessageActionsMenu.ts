import { useCallback, useState, type RefObject } from "react";
import { toast } from "react-hot-toast";

export interface UseMessageActionsMenuOptions {
    triggerRef: RefObject<HTMLButtonElement | null>;
    text: string;
    unsent: boolean;
    editDeadline?: number;
    hasEditHandler: boolean;
}

export function useMessageActionsMenu({
    triggerRef,
    text,
    unsent,
    editDeadline,
    hasEditHandler,
}: UseMessageActionsMenuOptions) {
    const [open, setOpen] = useState(false);
    const [openedAt, setOpenedAt] = useState(0);

    const close = useCallback((restoreFocus = false) => {
        setOpen(false);
        if (restoreFocus) triggerRef.current?.focus();
    }, [triggerRef]);

    const toggle = () => {
        if (!open) setOpenedAt(Date.now());
        setOpen((current) => !current);
    };

    const copyText = async () => {
        close(true);
        try {
            await navigator.clipboard.writeText(text);
            toast.success("Text copied");
        } catch {
            toast.error("Could not copy text");
        }
    };

    const canEdit = !unsent && Boolean(hasEditHandler && editDeadline && openedAt < editDeadline);

    return {
        open,
        canEdit,
        close,
        toggle,
        copyText,
    };
}
