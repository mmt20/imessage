import { Button, TextArea } from "@heroui/react";
import { SendHorizontalIcon } from "lucide-react";

interface ComposerInputProps {
    text: string;
    onTextChange: (text: string) => void;
    onSend: () => void;
    disabled?: boolean;
    hasAttachment?: boolean;
}

export function ComposerInput({ text, onTextChange, onSend, disabled = false, hasAttachment = false }: ComposerInputProps) {
    return (
        <>
            <TextArea
                fullWidth
                variant="secondary"
                placeholder="iMessage"
                aria-label="Message"
                rows={1}
                maxLength={5000}
                value={text}
                disabled={disabled}
                onChange={(event) => onTextChange(event.currentTarget.value)}
                onKeyDown={(event) => {
                    if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
                        event.preventDefault();
                        onSend();
                    }
                }}
                className="flex-1 rounded-full"
            />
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
