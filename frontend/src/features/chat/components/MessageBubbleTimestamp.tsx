import { PinIcon } from "lucide-react";
import { formatMessageTime } from "@/shared/lib/date";
import type { UIMessage } from "../types";

export function MessageBubbleTimestamp({
    showTime,
    isOwnMessage,
    unsent,
    status,
    showPinned,
    editedAt,
    time,
}: {
    showTime: boolean;
    isOwnMessage: boolean;
    unsent: boolean;
    status?: UIMessage["status"];
    showPinned: boolean;
    editedAt?: string | null;
    time: string;
}) {
    if (!showTime) return <span className="sr-only">{time}</span>;
    const isEdited = Boolean(editedAt && !unsent);
    return (
        <p className={`mt-1 text-[11px] tabular-nums ${isOwnMessage && !unsent ? "text-accent-foreground/75" : "text-muted"}`}>
            {status === "sending" ? "Sending..." : status === "failed" ? "Not sent" : (
                <>
                    {showPinned && (
                        <span title="Pinned message" className="mr-1 inline-flex items-center align-text-bottom">
                            <PinIcon className="size-3" aria-hidden />
                            <span className="sr-only">Pinned · </span>
                        </span>
                    )}
                    {isEdited && <span title={`Edited ${formatMessageTime(editedAt ?? undefined)}`}>Edited · </span>}
                    {time}
                </>
            )}
        </p>
    );
}
