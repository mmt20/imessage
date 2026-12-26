import { PinIcon, XIcon } from "lucide-react";
import type { PinnedMessageSummary } from "../types";

function formatPinnedPreview(message: PinnedMessageSummary): string {
    const text = message.text.trim();
    if (message.mediaKind === "image") return text ? `Photo · ${text}` : "Photo";
    if (message.mediaKind === "video") return text ? `Video · ${text}` : "Video";
    return text;
}

export function PinnedMessageBanner({
    pinnedMessage,
    peerName,
    viewerId,
    isUnpinning,
    onJump,
    onUnpin,
}: {
    pinnedMessage: PinnedMessageSummary;
    peerName: string;
    viewerId?: string;
    isUnpinning: boolean;
    onJump: (messageId: string) => void;
    onUnpin: (expectedMessageId: string) => void;
}) {
    const author = pinnedMessage.senderId === viewerId ? "You" : peerName;
    const preview = formatPinnedPreview(pinnedMessage);
    return (
        <div
            role="region"
            aria-label="Pinned message"
            className="flex shrink-0 items-center gap-2 border-b border-border bg-surface/60 px-3 py-1.5 sm:px-4"
        >
            <button
                type="button"
                onClick={() => onJump(pinnedMessage._id)}
                className="flex min-w-0 flex-1 cursor-pointer items-center gap-2.5 rounded-md py-0.5 text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
                <PinIcon className="size-4 shrink-0 text-accent" aria-hidden />
                <span className="min-w-0 flex-1">
                    <span className="block truncate text-xs font-semibold text-accent">
                        Pinned message · {author}
                    </span>
                    {preview && <span className="block truncate text-xs text-muted">{preview}</span>}
                </span>
            </button>
            <button
                type="button"
                aria-label="Unpin message"
                disabled={isUnpinning}
                onClick={() => onUnpin(pinnedMessage._id)}
                className="shrink-0 cursor-pointer rounded-full p-1.5 text-muted hover:bg-surface hover:text-foreground disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
                <XIcon className="size-4" aria-hidden />
            </button>
        </div>
    );
}
