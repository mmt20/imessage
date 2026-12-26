import { Button, TextArea } from "@heroui/react";
import { CheckIcon, SendHorizontalIcon } from "lucide-react";
import { useRef } from "react";
import { useComposerInput } from "../hooks/useComposerInput";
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
    const { isEditing, submitDisabled, handlePaste, handleKeyDown } = useComposerInput({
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
    });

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
                    onPaste={handlePaste}
                    onKeyDown={handleKeyDown}
                    className="max-h-32 w-full resize-none overflow-y-auto rounded-2xl [field-sizing:content]"
                />
                {text.length >= 4000 && (
                    <p
                        aria-live={text.length >= 4800 ? "polite" : undefined}
                        className={`mt-1 text-right text-xs tabular-nums ${text.length >= 5000 ? "text-danger" : text.length >= 4800 ? "text-warning" : "text-muted"}`}
                    >
                        {text.length.toLocaleString()} / 5,000
                    </p>
                )}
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
