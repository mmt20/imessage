import { useImperativeHandle, type Ref } from "react";
import { ComposerAttachmentButton } from "./ComposerAttachmentButton";
import { ComposerInput } from "./ComposerInput";
import { EditComposerBanner } from "./EditComposerBanner";
import { MediaAttachmentPreview } from "./MediaAttachmentPreview";
import { ReplyComposerPreview } from "./ReplyComposerPreview";
import { useChatComposer } from "../hooks/useChatComposer";
import { useChatViewerId } from "../hooks/useChatViewerId";

export interface ChatComposerHandle {
    stageAttachment: (file: File) => void;
}

export function ChatComposer({ peerUserId, peerName, ref, onSent }: {
    peerUserId: string; peerName: string; ref?: Ref<ChatComposerHandle>; onSent: () => void;
}) {
    const {
        text, updateText, send, staged, stageAttachment, removeAttachment,
        replyTo, editing, isSavingEdit, cancelEdit, cancelReply, canSend,
    } = useChatComposer(peerUserId);
    const viewerId = useChatViewerId();
    useImperativeHandle(ref, () => ({ stageAttachment }));
    return (
        <footer className="shrink-0 border-t border-border px-1.5 pb-2 pt-2">
            {editing && <EditComposerBanner originalText={editing.originalText} hasMedia={editing.hasMedia} onCancel={cancelEdit} />}
            {!editing && replyTo && <ReplyComposerPreview reply={replyTo} viewerId={viewerId} peerName={peerName} onCancel={cancelReply} />}
            {!editing && staged && <MediaAttachmentPreview key={staged.previewUrl} attachment={staged} onRemove={removeAttachment} />}
            <div className="mx-auto flex w-full items-end gap-1.5 px-0.5 sm:gap-2 sm:px-1">
                <ComposerAttachmentButton disabled={!canSend || Boolean(editing)} onFileSelect={stageAttachment} />
                <ComposerInput
                    text={text}
                    onTextChange={updateText}
                    onSend={() => { if (send()) onSent(); }}
                    hasAttachment={Boolean(staged)}
                    disabled={!canSend}
                    replyTo={replyTo}
                    editing={editing}
                    isSavingEdit={isSavingEdit}
                    onCancelEdit={cancelEdit}
                    onCancelReply={cancelReply}
                    onFilePaste={stageAttachment}
                />
            </div>
        </footer>
    );
}
