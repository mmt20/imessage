import { LoaderIcon } from "lucide-react";
import { useChatComposer } from "../../hooks/useChatComposer";
import { ComposerAttachmentButton } from "./ComposerAttachmentButton";
import { ComposerInput } from "./ComposerInput";

export function ChatComposer() {
    const { composerText, isSendingMedia, updateText, sendText, sendMedia } = useChatComposer();

    return (
        <footer className="shrink-0 border-t border-border px-1.5 pb-2 pt-2 sm:px-2">
            {isSendingMedia && (
                <div className="mx-auto mb-2 flex max-w-full items-center gap-2 rounded-xl border border-border bg-surface px-3 py-2 text-sm text-muted">
                    <LoaderIcon className="size-4 shrink-0 animate-spin text-accent" strokeWidth={2} aria-hidden />
                    <span className="truncate">Uploading media...</span>
                </div>
            )}
            <div className="mx-auto flex w-full max-w-full items-end gap-1.5 px-0.5 sm:gap-2 sm:px-1">
                <ComposerAttachmentButton disabled={isSendingMedia} onFileSelect={sendMedia} />
                <ComposerInput text={composerText} onTextChange={updateText} onSend={sendText} />
            </div>
        </footer>
    );
}
