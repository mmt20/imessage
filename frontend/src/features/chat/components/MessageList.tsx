import { lazy, Suspense, useImperativeHandle, useRef, type Ref, type UIEvent } from "react";
import { useChatViewerId } from "../hooks/useChatViewerId";
import { useMessageListController } from "../hooks/useMessageListController";
import { useScrollToBottom } from "../hooks/useScrollToBottom";
import { useIsUserTyping } from "../store/useTypingStore";
import type { Peer, UIMessage } from "../types";
import { EmptyConversationGreeting } from "./EmptyConversationGreeting";
import { JumpToBottomButton } from "./JumpToBottomButton";
import { MessageListSkeleton } from "./MessageListSkeleton";
import { MessageRow } from "./MessageRow";
import { NoConversationPlaceholder } from "./NoConversationPlaceholder";
import { TypingIndicatorBubble } from "./TypingIndicatorBubble";

const DeleteMessageModal = lazy(() => import("./DeleteMessageModal"));
const ForwardMessageModal = lazy(() => import("./ForwardMessageModal"));
const ImageLightboxModal = lazy(() => import("./ImageLightboxModal"));

export interface MessageListHandle {
    navigateToMessage: (id: string, unavailableMessage?: string) => void;
}

interface MessageListProps {
    ref?: Ref<MessageListHandle>;
    peerUserId: string | null;
    peerName: string;
    peer?: Peer;
    sendRevision: number;
    messages: UIMessage[];
    isLoading: boolean;
    error: unknown;
    onRetry: () => void;
    hasOlder: boolean;
    isLoadingOlder: boolean;
    olderError: unknown;
    onLoadOlder: () => void;
    onLoadUntilMessage: (id: string, signal: AbortSignal) => Promise<boolean>;
    pinnedMessageId?: string | null;
    onPinToggle?: (messageId: string, isPinned: boolean) => void;
}

export default function MessageList({
    ref,
    peerUserId,
    peerName,
    peer,
    sendRevision,
    messages,
    isLoading,
    error,
    onRetry,
    hasOlder,
    isLoadingOlder,
    olderError,
    onLoadOlder,
    onLoadUntilMessage,
    pinnedMessageId = null,
    onPinToggle,
}: MessageListProps) {
    const { scrollRef, contentRef, onScroll, isNearBottom, unseenCount, scrollToBottom } = useScrollToBottom(
        peerUserId,
        messages,
        !isLoading && !error,
    );
    const isTyping = useIsUserTyping(peerUserId);
    const viewerId = useChatViewerId();
    const lightboxTriggerRef = useRef<HTMLButtonElement | null>(null);
    const list = useMessageListController({
        peerUserId,
        sendRevision,
        messages,
        isLoading,
        error,
        isLoadingOlder,
        isNearBottom,
        scrollRef,
        onLoadUntilMessage,
    });

    useImperativeHandle(ref, () => ({
        navigateToMessage: (id: string, unavailableMessage?: string) => {
            void list.navigateToMessage(id, unavailableMessage);
        },
    }));

    const closeLightbox = () => {
        list.closeLightboxTarget();
        requestAnimationFrame(() => {
            const trigger = lightboxTriggerRef.current;
            if (trigger?.isConnected) trigger.focus();
        });
    };

    const handleScroll = (event: UIEvent<HTMLDivElement>) => {
        onScroll(event);
        list.updateAnchorOnScroll();
    };

    return (
        <div className="relative flex flex-1 flex-col overflow-hidden">
            {!peerUserId ? (
                <NoConversationPlaceholder />
            ) : isLoading ? (
                <MessageListSkeleton />
            ) : error ? (
                <div role="alert" className="space-y-2 p-4 text-center text-sm text-muted">
                    <p>Unable to load messages.</p>
                    <button
                        type="button"
                        className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onClick={onRetry}
                    >
                        Retry
                    </button>
                </div>
            ) : (
                <>
                    <div ref={scrollRef} data-chat-scroll onScroll={handleScroll} className="flex flex-1 flex-col overflow-y-auto overscroll-contain px-2 py-3 sm:px-3 sm:py-4">
                        <div ref={contentRef} className="flex min-w-0 flex-1 flex-col">
                            {messages.length === 0 && !hasOlder && peer && !isTyping && <EmptyConversationGreeting peer={peer} />}
                            {hasOlder && (
                                <div className="py-2 text-center">
                                    <button
                                        type="button"
                                        disabled={isLoadingOlder}
                                        className="cursor-pointer text-sm text-accent underline disabled:cursor-wait focus-visible:outline-2 focus-visible:outline-accent"
                                        onClick={() => {
                                            list.captureAnchor();
                                            onLoadOlder();
                                        }}
                                    >
                                        {isLoadingOlder ? "Loading older messages..." : olderError ? "Retry older messages" : "Load older messages"}
                                    </button>
                                    {Boolean(olderError) && <p role="alert" className="text-sm text-muted">Unable to load older messages.</p>}
                                </div>
                            )}
                            {messages.map((message, index) => {
                                const original = message.replyTo && !message.replyTo.deleted
                                    ? list.confirmedById.get(message.replyTo.messageId)
                                    : undefined;
                                const resolved = original
                                    ? {
                                        ...message,
                                        replyTo: {
                                            messageId: original.id,
                                            senderId: original.senderId,
                                            text: original.text,
                                            mediaKind: original.imageUrl ? "image" as const : original.videoUrl ? "video" as const : undefined,
                                        },
                                    }
                                    : message;
                                return (
                                    <MessageRow
                                        key={message.id}
                                        message={resolved}
                                        previousMessage={index > 0 ? messages[index - 1] : undefined}
                                        group={list.groups[index]}
                                        peerUserId={peerUserId}
                                        peerName={peerName}
                                        viewerId={viewerId}
                                        unreadId={list.unreadId}
                                        isHighlighted={list.highlightedId === message.id}
                                        isPinned={message.kind === "confirmed" && !message.unsentAt && pinnedMessageId === message.id}
                                        isLastRead={message.id === list.lastReadId}
                                        onPinToggle={onPinToggle}
                                        onDelete={list.setDeleteTarget}
                                        onForward={list.setForwardTarget}
                                        onOpenImage={(messageId, src, trigger) => {
                                            lightboxTriggerRef.current = trigger;
                                            list.openLightbox(messageId, src);
                                        }}
                                        onNavigate={(id) => { void list.navigateToMessage(id); }}
                                    />
                                );
                            })}
                            {isTyping && <TypingIndicatorBubble peerName={peerName || "This person"} />}
                        </div>
                    </div>
                    {!isNearBottom && <JumpToBottomButton count={unseenCount} onClick={scrollToBottom} />}
                </>
            )}
            {list.activeDeleteTarget && (
                <Suspense fallback={null}>
                    <DeleteMessageModal
                        target={list.activeDeleteTarget}
                        onClose={list.clearDeleteTarget}
                        onExpireUnsend={list.expireUnsendOption}
                    />
                </Suspense>
            )}
            {list.activeForwardTarget && (
                <Suspense fallback={null}>
                    <ForwardMessageModal
                        target={list.activeForwardTarget}
                        onClose={list.clearForwardTarget}
                    />
                </Suspense>
            )}
            {list.activeLightboxSrc && (
                <Suspense fallback={null}>
                    <ImageLightboxModal src={list.activeLightboxSrc} onClose={closeLightbox} />
                </Suspense>
            )}
        </div>
    );
}
