import type { ReplyPreview } from "../types";

export function ReplyQuote({ reply, viewerId, peerName, onNavigate }: {
    reply: ReplyPreview;
    viewerId?: string;
    peerName: string;
    onNavigate?: (id: string) => void;
}) {
    const sender = reply.senderId === viewerId ? "You" : peerName;
    const content = reply.deleted ? "Message deleted"
        : reply.mediaKind === "image" ? "Photo"
        : reply.mediaKind === "video" ? "Video"
        : reply.text || "Message unavailable";
    const body = <>
        {!reply.deleted && <span className="block truncate text-xs font-semibold text-accent">{sender}</span>}
        <span className="block truncate text-xs">{content}</span>
    </>;
    const className = "min-w-0 rounded-md border-l-2 border-accent bg-background/90 px-2 py-1 text-left text-foreground";
    return onNavigate && !reply.deleted
        ? <button type="button" className={`${className} w-full cursor-pointer focus-visible:outline-2 focus-visible:outline-accent`}
            aria-label={`Jump to message from ${sender}: ${content}`} onClick={() => onNavigate(reply.messageId)}>{body}</button>
        : <div className={className}>{body}</div>;
}
