import { Button, TextArea } from "@heroui/react";
import { SendHorizontalIcon } from "lucide-react";
import { useEffect, useRef } from "react";
import type { ReplyPreview } from "../types";

interface ComposerInputProps {
    text: string;
    onTextChange: (text: string) => void;
    onSend: () => void;
    disabled?: boolean;
    hasAttachment?: boolean;
    replyTo?: ReplyPreview;
    onCancelReply: () => void;
    onFilePaste: (file: File) => void;
}

export function ComposerInput({ text, onTextChange, onSend, disabled = false, hasAttachment = false, replyTo, onCancelReply, onFilePaste }: ComposerInputProps) {
    const inputRef = useRef<HTMLTextAreaElement>(null);
    useEffect(() => {
        if (window.matchMedia("(pointer: fine) and (min-width: 1024px)").matches) inputRef.current?.focus();
    }, []);
    useEffect(() => {
        if (replyTo) inputRef.current?.focus();
    }, [replyTo]);
    return (
        <>
            <div className="min-w-0 flex-1">
                <TextArea
                    ref={inputRef}
                    fullWidth
                    variant="secondary"
                    placeholder="iMessage"
                    aria-label="Message"
                    rows={1}
                    maxLength={5000}
                    value={text}
                    disabled={disabled}
                    onChange={(event) => onTextChange(event.currentTarget.value)}
                    onPaste={(event) => {
                        const file = Array.from(event.clipboardData.files).find((item) => item.type.startsWith("image/") || item.type.startsWith("video/"));
                        if (file) {
                            event.preventDefault();
                            onFilePaste(file);
                        }
                    }}
                    onKeyDown={(event) => {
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
                isDisabled={disabled || (!text.trim() && !hasAttachment)}
                aria-label="Send message"
                onPress={onSend}
            >
                <SendHorizontalIcon className="size-5" />
            </Button>
        </>
    );
}
