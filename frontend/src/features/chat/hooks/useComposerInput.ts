import { useEffect, type ClipboardEvent, type KeyboardEvent, type RefObject } from "react";
import type { EditingTarget } from "../store/useChatUIStore";
import type { ReplyPreview } from "../types";

export interface UseComposerInputOptions {
    inputRef: RefObject<HTMLTextAreaElement | null>;
    text: string;
    disabled: boolean;
    hasAttachment: boolean;
    replyTo?: ReplyPreview;
    editing?: EditingTarget;
    isSavingEdit: boolean;
    onSend: () => void;
    onCancelEdit?: () => void;
    onCancelReply: () => void;
    onFilePaste: (file: File) => void;
}

export function useComposerInput({
    inputRef,
    text,
    disabled,
    hasAttachment,
    replyTo,
    editing,
    isSavingEdit,
    onSend,
    onCancelEdit,
    onCancelReply,
    onFilePaste,
}: UseComposerInputOptions) {
    useEffect(() => {
        if (window.matchMedia("(pointer: fine) and (min-width: 1024px)").matches) inputRef.current?.focus();
    }, [inputRef]);

    useEffect(() => {
        if (replyTo) inputRef.current?.focus();
    }, [inputRef, replyTo]);

    useEffect(() => {
        const el = inputRef.current;
        if (!editing?.messageId || !el) return;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
    }, [inputRef, editing?.messageId]);

    const isEditing = Boolean(editing);
    const submitDisabled = isEditing
        ? (disabled || isSavingEdit || (!text.trim() && !editing?.hasMedia))
        : (disabled || (!text.trim() && !hasAttachment));

    const handlePaste = (event: ClipboardEvent<HTMLTextAreaElement>) => {
        if (isEditing) return;
        const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/") || item.type.startsWith("video/"));
        if (file) {
            event.preventDefault();
            onFilePaste(file);
        }
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLTextAreaElement>) => {
        if (event.key === "Escape" && isEditing && onCancelEdit) {
            event.preventDefault();
            onCancelEdit();
            return;
        }
        if (event.key === "Escape" && replyTo) {
            event.preventDefault();
            onCancelReply();
            return;
        }
        if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
            event.preventDefault();
            onSend();
        }
    };

    return {
        isEditing,
        submitDisabled,
        handlePaste,
        handleKeyDown,
    };
}
