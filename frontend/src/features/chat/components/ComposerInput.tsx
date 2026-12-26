import { Button, TextArea } from "@heroui/react";
import { CheckIcon, SendHorizontalIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import type { EditingTarget } from "../store/useChatUIStore";
import type { ReplyPreview } from "../types";

interface ComposerInputProps {
    text: string;
    onTextChange: (text: string) => void;
    onSend: () => void;
    disabled?: boolean;
    hasAttachment?: boolean;
    replyTo?: ReplyPreview;
    editing?: EditingTarget;
    isSavingEdit?: boolean;
    onCancelEdit?: () => void;
    onCancelReply: () => void;
    onFilePaste: (file: File) => void;
}

export function ComposerInput({
    text, onTextChange, onSend, disabled = false, hasAttachment = false,
    replyTo, editing, isSavingEdit = false, onCancelEdit, onCancelReply, onFilePaste,
}: ComposerInputProps) {
    const inputRef = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        if (window.matchMedia("(pointer: fine) and (min-width: 1024px)").matches) inputRef.current?.focus();
    }, []);
    useEffect(() => {
        if (replyTo) inputRef.current?.focus();
    }, [replyTo]);
    useEffect(() => {
        const el = inputRef.current;
        if (!editing?.messageId || !el) return;
        el.focus();
        el.setSelectionRange(el.value.length, el.value.length);
    }, [editing?.messageId]);
    const isEditing = Boolean(editing);
    const submitDisabled = isEditing
        ? (disabled || isSavingEdit || (!text.trim() && !editing?.hasMedia))
        : (disabled || (!text.trim() && !hasAttachment));
    return (
        <>
            <div className="min-w-0 flex-1">
                <TextArea
                    ref={inputRef}
                    fullWidth
                    variant="secondary"
                    placeholder={isEditing ? (editing?.hasMedia ? "Edit caption..." : "Edit message...") : "iMessage"}
                    aria-label={isEditing ? "Edit message" : "Message"}
                    rows={1}
                    maxLength={5000}
                    value={text}
                    disabled={disabled}
                    onChange={(event) => onTextChange(event.currentTarget.value)}
                    onPaste={(event) => {
                        if (isEditing) return;
                        const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/") || item.type.startsWith("video/"));
                        if (file) {
                            event.preventDefault();
                            onFilePaste(file);
                        }
                    }}
                    onKeyDown={(event) => {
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
                    }}
                    className="max-h-32 w-full resize-none overflow-y-auto rounded-2xl [field-sizing:content]"
                />
                {text.length >= 4000 && <p aria-live={text.length >= 4800 ? "polite" : undefined}
                    className={`mt-1 text-right text-xs tabular-nums ${text.length >= 5000 ? "text-danger" : text.length >= 4800 ? "text-warning" : "text-muted"}`}>
                    {text.length.toLocaleString()} / 5,000
                </p>}
            </div>
            <Button
                variant="primary"
                isIconOnly
                isDisabled={submitDisabled}
                aria-label={isEditing ? "Save edit" : "Send message"}
                onPress={onSend}
            >
                {isEditing ? <CheckIcon className="size-5" /> : <SendHorizontalIcon className="size-5" />}
            </Button>
        </>
    );
}
