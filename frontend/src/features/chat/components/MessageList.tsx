import { Fragment, type UIEvent } from "react";
import { getDateGroupKey } from "@/shared/lib/date";
import type { UIMessage } from "../types";
import { useScrollToBottom } from "../hooks/useScrollToBottom";
import { useHistoryScrollAnchor } from "../hooks/useHistoryScrollAnchor";
import { MessageBubble } from "./MessageBubble";
import { NoConversationPlaceholder } from "./NoConversationPlaceholder";
import { MessageListSkeleton } from "./MessageListSkeleton";
import { MessageDateSeparator } from "./MessageDateSeparator";

interface MessageListProps {
    peerUserId: string | null;
    messages: UIMessage[];
    isLoading: boolean;
    error: unknown;
    onRetry: () => void;
    hasOlder: boolean;
    isLoadingOlder: boolean;
    olderError: unknown;
    onLoadOlder: () => void;
}

export default function MessageList({ peerUserId, messages, isLoading, error, onRetry, hasOlder, isLoadingOlder, olderError, onLoadOlder }: MessageListProps) {
    const { scrollRef, onScroll } = useScrollToBottom(peerUserId, messages, !isLoading && !error);
    const { captureAnchor, updateAnchorOnScroll } = useHistoryScrollAnchor(scrollRef, peerUserId, messages, isLoadingOlder);
    const handleScroll = (event: UIEvent<HTMLDivElement>) => {
        onScroll(event);
        updateAnchorOnScroll();
    };
    return (
        <div className="relative flex flex-1 flex-col overflow-hidden">
            {!peerUserId ? <NoConversationPlaceholder /> : isLoading ? (
                <MessageListSkeleton />
            ) : error ? (
                <div role="alert" className="space-y-2 p-4 text-center text-sm text-muted">
                    <p>Unable to load messages.</p>
                    <button type="button" className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={onRetry}>Retry</button>
                </div>
            ) : (
                <div ref={scrollRef} onScroll={handleScroll} className="flex flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-2 py-3 sm:px-3 sm:py-4">
                    {hasOlder && (
                        <div className="py-2 text-center">
                            <button type="button" disabled={isLoadingOlder} className="cursor-pointer text-sm text-accent underline disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-accent"
                                onClick={() => { captureAnchor(); onLoadOlder(); }}>
                                {isLoadingOlder ? "Loading older messages..." : olderError ? "Retry older messages" : "Load older messages"}
                            </button>
                            {Boolean(olderError) && <p role="alert" className="text-sm text-muted">Unable to load older messages.</p>}
                        </div>
                    )}
                    {messages.map((message, index) => {
                        const group = getDateGroupKey(message.createdAt);
                        const previousGroup = index > 0 ? getDateGroupKey(messages[index - 1].createdAt) : null;
                        return (
                            <Fragment key={message.id}>
                                {group !== previousGroup && <MessageDateSeparator date={message.createdAt} />}
                                <div data-history-message={message.id}>
                                    <MessageBubble message={message} peerUserId={peerUserId} />
                                </div>
                            </Fragment>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
