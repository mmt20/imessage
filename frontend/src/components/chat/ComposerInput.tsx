import { Button, TextArea } from "@heroui/react";
import { SendHorizontalIcon } from "lucide-react";

interface ComposerInputProps {
    text: string;
    onTextChange: (text: string) => void;
    onSend: () => void;
}

export function ComposerInput({ text, onTextChange, onSend }: ComposerInputProps) {
    return (
        <>
            <TextArea
                fullWidth
                variant="secondary"
                placeholder="iMessage"
                aria-label="Message"
                rows={1}
                value={text}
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
                isDisabled={!text.trim()}
                aria-label="Send message"
                onPress={onSend}
            >
                <SendHorizontalIcon className="size-5" />
            </Button>
        </>
    );
}
