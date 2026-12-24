import { ComposerAttachmentButton } from "./ComposerAttachmentButton";
import { ComposerInput } from "./ComposerInput";
import { useChatComposer } from "../hooks/useChatComposer";

export function ChatComposer({ peerUserId }: { peerUserId: string }) {
    const { text, updateText, sendText, sendMedia, canSend } = useChatComposer(peerUserId);
    return (
        <footer className="shrink-0 border-t border-border px-1.5 pb-2 pt-2">
            <div className="mx-auto flex w-full items-end gap-1.5 px-0.5 sm:gap-2 sm:px-1">
                <ComposerAttachmentButton disabled={!canSend} onFileSelect={sendMedia} />
                <ComposerInput text={text} onTextChange={updateText} onSend={sendText} disabled={!canSend} />
            </div>
        </footer>
    );
}
