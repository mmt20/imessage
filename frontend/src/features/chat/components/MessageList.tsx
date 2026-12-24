import { Fragment } from "react";
import { getDateGroupKey } from "@/shared/lib/date";
import type { UIMessage } from "../types";
import { useScrollToBottom } from "../hooks/useScrollToBottom";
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
}

export default function MessageList({ peerUserId, messages, isLoading, error, onRetry }: MessageListProps) {
    const { scrollRef, onScroll } = useScrollToBottom(peerUserId, messages, !isLoading && !error);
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
                <div ref={scrollRef} onScroll={onScroll} className="flex flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-2 py-3 sm:px-3 sm:py-4">
                    {messages.map((message, index) => {
                        const group = getDateGroupKey(message.createdAt);
                        const previousGroup = index > 0 ? getDateGroupKey(messages[index - 1].createdAt) : null;
                        return (
                            <Fragment key={message.id}>
                                {group !== previousGroup && <MessageDateSeparator date={message.createdAt} />}
                                <MessageBubble message={message} peerUserId={peerUserId} />
                            </Fragment>
                        );
                    })}
                </div>
            )}
        </div>
    );
}
