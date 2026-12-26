import { Fragment, lazy, Suspense, useEffect, useImperativeHandle, useLayoutEffect, useRef, useState, type Ref, type UIEvent } from "react";
import { toast } from "react-hot-toast";
import { getDateGroupKey } from "@/shared/lib/date";
import type { Peer, UIMessage } from "../types";
import { useScrollToBottom } from "../hooks/useScrollToBottom";
import { useHistoryScrollAnchor } from "../hooks/useHistoryScrollAnchor";
import { useMarkAsRead } from "../hooks/useMarkAsRead";
import { useChatViewerId } from "../hooks/useChatViewerId";
import { useIsUserTyping } from "../store/useTypingStore";
import { useChatUIStore } from "../store/useChatUIStore";
import { MessageBubble } from "./MessageBubble";
import type { DeleteMessageTarget } from "./DeleteMessageModal";
import type { ForwardMessageTarget } from "./ForwardMessageModal";

const DeleteMessageModal = lazy(() => import("./DeleteMessageModal"));
const ForwardMessageModal = lazy(() => import("./ForwardMessageModal"));
const ImageLightboxModal = lazy(() => import("./ImageLightboxModal"));
import { NoConversationPlaceholder } from "./NoConversationPlaceholder";
import { MessageListSkeleton } from "./MessageListSkeleton";
import { MessageDateSeparator } from "./MessageDateSeparator";
import { TypingIndicatorBubble } from "./TypingIndicatorBubble";
import { JumpToBottomButton } from "./JumpToBottomButton";
import { EmptyConversationGreeting } from "./EmptyConversationGreeting";
import { computeMessageGroups } from "../lib/messageGrouping";
import { NewMessagesDivider } from "./NewMessagesDivider";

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

export default function MessageList({ ref, peerUserId, peerName, peer, sendRevision, messages, isLoading, error, onRetry, hasOlder, isLoadingOlder, olderError, onLoadOlder, onLoadUntilMessage, pinnedMessageId = null, onPinToggle }: MessageListProps) {
    const { scrollRef, contentRef, onScroll, isNearBottom, unseenCount, scrollToBottom } = useScrollToBottom(peerUserId, messages, !isLoading && !error);
    const isTyping = useIsUserTyping(peerUserId);
    const viewerId = useChatViewerId();
    const navigation = useRef<AbortController | null>(null);
    const [target, setTarget] = useState<{ id: string } | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DeleteMessageTarget | null>(null);
    const [forwardTarget, setForwardTarget] = useState<ForwardMessageTarget | null>(null);
    const [lightboxTarget, setLightboxTarget] = useState<{ messageId: string; src: string } | null>(null);
    const lightboxTriggerRef = useRef<HTMLButtonElement | null>(null);
    const closeLightbox = () => {
        setLightboxTarget(null);
        requestAnimationFrame(() => {
            const trigger = lightboxTriggerRef.current;
            if (trigger?.isConnected) trigger.focus();
        });
    };
    const [unread, setUnread] = useState<{ locked: boolean; id: string | null; sendRevision: number }>(
        () => ({ locked: false, id: null, sendRevision }),
    );
    if (unread.sendRevision !== sendRevision) {
        setUnread({ locked: true, id: null, sendRevision });
    } else if (!unread.locked && peerUserId && !isLoading && !error) {
        const first = messages.find((message) => message.kind === "confirmed" && message.role === "them" && !message.readAt);
        setUnread({ locked: true, id: first?.id ?? null, sendRevision });
    }
    const scrolledTarget = useRef<typeof target>(null);
    useEffect(() => () => navigation.current?.abort(), []);
    useLayoutEffect(() => {
        if (!target || scrolledTarget.current === target || !scrollRef.current) return;
        const container = scrollRef.current;
        const item = container.querySelector<HTMLElement>(`[data-history-message="${CSS.escape(target.id)}"]`);
        if (!item) return;
        const bounds = item.getBoundingClientRect();
        const viewport = container.getBoundingClientRect();
        container.scrollTop += bounds.top - viewport.top - (viewport.height - bounds.height) / 2;
        scrolledTarget.current = target;
    }, [target, messages, scrollRef]);
    useEffect(() => {
        if (!target) return;
        const timer = setTimeout(() => setTarget(null), 1800);
        return () => clearTimeout(timer);
    }, [target]);
    const navigateToMessage = async (id: string, unavailableMessage = "Original message is unavailable") => {
        navigation.current?.abort();
        const controller = new AbortController();
        navigation.current = controller;
        try {
            const found = await onLoadUntilMessage(id, controller.signal);
            if (controller.signal.aborted) return;
            if (found) setTarget({ id });
            else toast.error(unavailableMessage);
        } catch {
            if (!controller.signal.aborted) toast.error("Could not load the message");
        }
    };
    useImperativeHandle(ref, () => ({
        navigateToMessage: (id: string, unavailableMessage?: string) => {
            void navigateToMessage(id, unavailableMessage);
        },
    }));
    const confirmedById = new Map(messages.filter((message) => message.kind === "confirmed").map((message) => [message.id, message]));
    const liveDeleteMessage = deleteTarget ? confirmedById.get(deleteTarget.messageId) : undefined;
    const activeDeleteTarget: DeleteMessageTarget | null = !deleteTarget || !liveDeleteMessage
        ? null
        : liveDeleteMessage.unsentAt
            ? { ...deleteTarget, canUnsend: false, unsent: true }
            : deleteTarget;
    const liveForwardMessage = forwardTarget ? confirmedById.get(forwardTarget.messageId) : undefined;
    const activeForwardTarget: ForwardMessageTarget | null = !forwardTarget || !liveForwardMessage || liveForwardMessage.unsentAt
        ? null
        : { ...forwardTarget, text: liveForwardMessage.text };
    const activeLightboxSrc = lightboxTarget && confirmedById.get(lightboxTarget.messageId)?.imageUrl
        ? lightboxTarget.src
        : null;
    const groups = computeMessageGroups(messages, unread.id);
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
                    <div ref={contentRef} className="flex min-w-0 flex-1 flex-col">
                    {messages.length === 0 && !hasOlder && peer && !isTyping && <EmptyConversationGreeting peer={peer} />}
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
                        const original = message.replyTo && !message.replyTo.deleted ? confirmedById.get(message.replyTo.messageId) : undefined;
                        const resolved = original ? { ...message, replyTo: {
                            messageId: original.id, senderId: original.senderId, text: original.text,
                            mediaKind: original.imageUrl ? "image" as const : original.videoUrl ? "video" as const : undefined,
                        } } : message;
                        const group = getDateGroupKey(message.createdAt);
                        const previousGroup = index > 0 ? getDateGroupKey(messages[index - 1].createdAt) : null;
                        return (
                            <Fragment key={message.id}>
                                {group !== previousGroup && <MessageDateSeparator date={message.createdAt} />}
                                {message.id === unread.id && <NewMessagesDivider />}
                                <div data-history-message={message.id} className={`${groups[index].isFirstInGroup ? (group !== previousGroup || message.id === unread.id ? "" : "mt-3") : "mt-0.5"} ${target?.id === message.id ? "rounded-xl ring-2 ring-accent" : ""}`}>
                                    <MessageBubble message={resolved} group={groups[index]} peerUserId={peerUserId} peerName={peerName} viewerId={viewerId}
                                        isPinned={message.kind === "confirmed" && !message.unsentAt && pinnedMessageId === message.id}
                                        onPinToggle={onPinToggle ? () => onPinToggle(message.id, pinnedMessageId === message.id) : undefined}
                                        onReply={(reply) => useChatUIStore.getState().setReplyTarget(peerUserId, reply)}
                                        onEdit={(target) => useChatUIStore.getState().setEditingTarget(peerUserId, target)}
                                        onDelete={(item) => setDeleteTarget(item)}
                                        onForward={() => setForwardTarget({
                                            messageId: message.id,
                                            text: message.text,
                                            mediaKind: message.imageUrl ? "image" : message.videoUrl ? "video" : undefined,
                                        })}
                                        onOpenImage={(src, trigger) => {
                                            lightboxTriggerRef.current = trigger;
                                            setLightboxTarget({ messageId: message.id, src });
                                        }}
                                        onNavigate={(id) => { void navigateToMessage(id); }} />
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
            {activeDeleteTarget && (
                <Suspense fallback={null}>
                    <DeleteMessageModal
                        target={activeDeleteTarget}
                        onClose={() => setDeleteTarget(null)}
                        onExpireUnsend={() => setDeleteTarget((current) => current ? { ...current, canUnsend: false } : null)}
                    />
                </Suspense>
            )}
            {activeForwardTarget && (
                <Suspense fallback={null}>
                    <ForwardMessageModal
                        target={activeForwardTarget}
                        onClose={() => setForwardTarget(null)}
                    />
                </Suspense>
            )}
            {activeLightboxSrc && (
                <Suspense fallback={null}>
                    <ImageLightboxModal src={activeLightboxSrc} onClose={closeLightbox} />
                </Suspense>
            )}
        </div>
    );
}
