import type { UIMessage } from "../types";
import { useScrollToBottom } from "../hooks/useScrollToBottom";
import { MessageBubble } from "./MessageBubble";
import { NoConversationPlaceholder } from "./NoConversationPlaceholder";

interface MessageListProps {
    peerUserId: string | null;
    messages: UIMessage[];
    isLoading: boolean;
    error: unknown;
    onRetry: () => void;
}

export default function MessageList({ peerUserId, messages, isLoading, error, onRetry }: MessageListProps) {
    const { scrollRef } = useScrollToBottom(`${peerUserId ?? ""}:${messages.at(-1)?.id ?? ""}`);
    return (
        <div className="relative flex flex-1 flex-col overflow-hidden">
            {!peerUserId ? <NoConversationPlaceholder /> : isLoading ? (
                <p role="status" className="p-4 text-center text-sm text-muted">Loading messages...</p>
            ) : error ? (
                <div role="alert" className="space-y-2 p-4 text-center text-sm text-muted">
                    <p>Unable to load messages.</p>
                    <button type="button" className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={onRetry}>Retry</button>
                </div>
            ) : (
                <div ref={scrollRef} className="flex flex-1 flex-col gap-1 overflow-y-auto overscroll-contain px-2 py-3 sm:px-3 sm:py-4">
                    <p className="mb-3 text-center text-[11px] font-medium uppercase tracking-wide text-muted">Today</p>
                    {messages.map((message) => <MessageBubble key={message.id} message={message} peerUserId={peerUserId} />)}
                </div>
            )}
        </div>
    );
}
