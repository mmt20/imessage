import { XIcon } from "lucide-react";
import type { ReplyPreview } from "../types";
import { ReplyQuote } from "./ReplyQuote";

export function ReplyComposerPreview({ reply, viewerId, peerName, onCancel }: {
    reply: ReplyPreview;
    viewerId?: string;
    peerName: string;
    onCancel: () => void;
}) {
    return (
        <div className="mb-2 flex items-center gap-2">
            <div className="min-w-0 flex-1">
                <span className="mb-1 block text-xs text-muted">Replying to</span>
                <ReplyQuote reply={reply} viewerId={viewerId} peerName={peerName} />
            </div>
            <button type="button" aria-label="Cancel reply" onClick={onCancel}
                className="cursor-pointer rounded-full p-2 text-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent">
                <XIcon className="size-4" aria-hidden="true" />
            </button>
        </div>
    );
}
