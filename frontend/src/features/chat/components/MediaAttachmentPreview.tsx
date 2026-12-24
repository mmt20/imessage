import { XIcon } from "lucide-react";
import type { StagedAttachment } from "../hooks/useChatComposer";
import { useState } from "react";

function formatFileSize(bytes: number) {
    return bytes < 1024 * 1024 ? `${Math.max(1, Math.round(bytes / 1024))} KB` : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function MediaAttachmentPreview({ attachment, onRemove }: { attachment: StagedAttachment; onRemove: () => void }) {
    const [failed, setFailed] = useState(false);
    return (
        <div className="mb-2 flex items-center gap-3 rounded-xl border border-border bg-surface p-2">
            {failed ? <span className="text-xs text-muted">Preview unavailable</span> : attachment.mediaKind === "video" ? (
                <video src={attachment.previewUrl} controls muted playsInline preload="metadata" onError={() => setFailed(true)}
                    className="max-h-24 max-w-32 rounded-lg" />
            ) : (
                <img src={attachment.previewUrl} alt="Attachment preview" onError={() => setFailed(true)}
                    className="size-16 rounded-lg object-cover" />
            )}
            <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">{attachment.file.name}</p>
                <p className="text-xs text-muted">{formatFileSize(attachment.file.size)}</p>
            </div>
            <button type="button" aria-label="Remove attachment" onClick={onRemove}
                className="cursor-pointer rounded-full p-2 text-muted hover:bg-background focus-visible:outline-2 focus-visible:outline-accent">
                <XIcon className="size-4" aria-hidden="true" />
            </button>
        </div>
    );
}
