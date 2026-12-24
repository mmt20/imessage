import { Fragment, type UIEvent } from "react";
import { getDateGroupKey } from "@/shared/lib/date";
import type { UIMessage } from "../types";
import { useScrollToBottom } from "../hooks/useScrollToBottom";
import { useHistoryScrollAnchor } from "../hooks/useHistoryScrollAnchor";
import { useMarkAsRead } from "../hooks/useMarkAsRead";
import { useChatViewerId } from "../hooks/useChatViewerId";
import { useIsUserTyping } from "../store/useTypingStore";
import { MessageBubble } from "./MessageBubble";
import { NoConversationPlaceholder } from "./NoConversationPlaceholder";
import { MessageListSkeleton } from "./MessageListSkeleton";
import { MessageDateSeparator } from "./MessageDateSeparator";
import { TypingIndicatorBubble } from "./TypingIndicatorBubble";
import { JumpToBottomButton } from "./JumpToBottomButton";

interface MessageListProps {
    peerUserId: string | null;
    peerName: string;
    messages: UIMessage[];
    isLoading: boolean;
    error: unknown;
    onRetry: () => void;
    hasOlder: boolean;
    isLoadingOlder: boolean;
    olderError: unknown;
    onLoadOlder: () => void;
}

export default function MessageList({ peerUserId, peerName, messages, isLoading, error, onRetry, hasOlder, isLoadingOlder, olderError, onLoadOlder }: MessageListProps) {
    const { scrollRef, contentRef, onScroll, isNearBottom, unseenCount, scrollToBottom } = useScrollToBottom(peerUserId, messages, !isLoading && !error);
    const isTyping = useIsUserTyping(peerUserId);
    const viewerId = useChatViewerId();
    useMarkAsRead(peerUserId, isNearBottom, messages);
    const lastReadId = [...messages].reverse().find((message) => message.kind === "confirmed" && message.role === "me" && message.readAt)?.id;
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
                <>
                <div ref={scrollRef} data-chat-scroll onScroll={handleScroll} className="flex flex-1 flex-col overflow-y-auto overscroll-contain px-2 py-3 sm:px-3 sm:py-4">
                    <div ref={contentRef} className="flex min-w-0 flex-col gap-1">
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
                                    <MessageBubble message={message} peerUserId={peerUserId} viewerId={viewerId} />
                                    {message.id === lastReadId && <p className="pr-2 text-right text-xs text-muted" title={message.readAt ?? undefined}>Read</p>}
                                </div>
                            </Fragment>
                        );
                    })}
                    {isTyping && <TypingIndicatorBubble peerName={peerName || "This person"} />}
                    </div>
                </div>
                {!isNearBottom && <JumpToBottomButton count={unseenCount} onClick={scrollToBottom} />}
                </>
            )}
        </div>
    );
}
