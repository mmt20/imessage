import { ComposerAttachmentButton } from "./ComposerAttachmentButton";
import { ComposerInput } from "./ComposerInput";
import { MediaAttachmentPreview } from "./MediaAttachmentPreview";
import { useChatComposer } from "../hooks/useChatComposer";

export function ChatComposer({ peerUserId }: { peerUserId: string }) {
    const { text, updateText, send, staged, stageAttachment, removeAttachment, canSend } = useChatComposer(peerUserId);
    return (
        <footer className="shrink-0 border-t border-border px-1.5 pb-2 pt-2">
            {staged && <MediaAttachmentPreview key={staged.previewUrl} attachment={staged} onRemove={removeAttachment} />}
            <div className="mx-auto flex w-full items-end gap-1.5 px-0.5 sm:gap-2 sm:px-1">
                <ComposerAttachmentButton disabled={!canSend} onFileSelect={stageAttachment} />
                <ComposerInput text={text} onTextChange={updateText} onSend={send} hasAttachment={Boolean(staged)} disabled={!canSend} />
            </div>
        </footer>
    );
}
