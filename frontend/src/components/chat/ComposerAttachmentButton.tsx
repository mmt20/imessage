import { Button } from "@heroui/react";
import { ImageIcon } from "lucide-react";
import { useRef } from "react";

interface ComposerAttachmentButtonProps {
    disabled: boolean;
    onFileSelect: (file: File) => void;
}

export function ComposerAttachmentButton({ disabled, onFileSelect }: ComposerAttachmentButtonProps) {
    const inputRef = useRef<HTMLInputElement>(null);
    return (
        <>
            <input
                ref={inputRef}
                type="file"
                accept="image/*,video/*"
                className="sr-only"
                disabled={disabled}
                tabIndex={-1}
                aria-hidden
                onChange={(event) => {
                    const file = event.currentTarget.files?.[0];
                    event.currentTarget.value = "";
                    if (file) onFileSelect(file);
                }}
            />
            <Button
                variant="ghost"
                isIconOnly
                isDisabled={disabled}
                aria-label="Attach image or video"
                className="size-9 shrink-0 touch-manipulation self-end text-accent"
                onPress={() => inputRef.current?.click()}
            >
                <ImageIcon className="size-5 sm:size-6" strokeWidth={2} />
            </Button>
        </>
    );
}
