import { useWallpaper } from "@/features/appearance";
import { lazy, Suspense, useRef, useState } from "react";
import ChatSidebar from "../components/ChatSidebar";
import { ChatHeader } from "../components/ChatHeader";
import { ChatComposer, type ChatComposerHandle } from "../components/ChatComposer";
import { ChatDropZone } from "../components/ChatDropZone";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { PinnedMessageBanner } from "../components/PinnedMessageBanner";
import { useChatViewerId } from "../hooks/useChatViewerId";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import { usePinnedMessageQuery, usePinMessageMutation, useUnpinMessageMutation } from "../hooks/usePinnedMessageQuery";
import MessageList, { type MessageListHandle } from "../components/MessageList";
import { MessageListLoadingStatus } from "../components/MessageListSkeleton";
import { useActiveConversation } from "../hooks/useActiveConversation";
import { useChatUIStore } from "../store/useChatUIStore";

const ConversationSearchBar = lazy(() => import("../components/ConversationSearchBar"));

export default function ChatPage() {
    useDocumentTitle();
    const { frameStyle } = useWallpaper();
    const composerRef = useRef<ChatComposerHandle>(null);
    const messageListRef = useRef<MessageListHandle>(null);
    const searchButtonRef = useRef<HTMLButtonElement>(null);
    const [sendRevision, setSendRevision] = useState(0);
    const [searchOpenForPeerId, setSearchOpenForPeerId] = useState<string | null>(null);
    const viewerId = useChatViewerId();
    const {
        activeConversation, peerUserId, isResolvingPeer, peerLookupError, retryPeerLookup, isLargeScreen, messagesQuery,
    } = useActiveConversation();
    const pinnedQuery = usePinnedMessageQuery(activeConversation?.id ?? null);
    const pinMutation = usePinMessageMutation();
    const unpinMutation = useUnpinMessageMutation();
    const isEditing = useChatUIStore((state) => Boolean(activeConversation && state.editingTargets[activeConversation.id]));
    const pinnedMessage = pinnedQuery.data?.pinnedMessage ?? null;
    const isSearchOpen = Boolean(activeConversation && searchOpenForPeerId === activeConversation.id);
    const closeSearch = () => {
        setSearchOpenForPeerId(null);
        requestAnimationFrame(() => searchButtonRef.current?.focus());
    };

    return (
        <div className="flex h-dvh flex-col overflow-hidden p-2 sm:p-3 md:p-8" style={frameStyle}>
            <div className="mx-auto flex w-full max-w-6xl flex-1 overflow-hidden rounded-2xl border border-border bg-background text-foreground">
                <ChatSidebar />
                <ChatDropZone conversationId={activeConversation?.id ?? null} enabled={Boolean(activeConversation) && !isEditing} visible={isLargeScreen || Boolean(peerUserId)}
                    onFile={(file) => composerRef.current?.stageAttachment(file)}>
                    <ChatHeader
                        activeConversation={activeConversation}
                        peerUserId={peerUserId}
                        isLargeScreen={isLargeScreen}
                        searchButtonRef={searchButtonRef}
                        isSearchOpen={isSearchOpen}
                        onToggleSearch={() => {
                            if (!activeConversation) return;
                            setSearchOpenForPeerId((current) =>
                                current === activeConversation.id ? null : activeConversation.id);
                        }}
                    />
                    <ConnectionBanner />
                    {activeConversation && isSearchOpen && (
                        <Suspense fallback={null}>
                            <ConversationSearchBar
                                key={`search:${activeConversation.id}`}
                                peerUserId={activeConversation.id}
                                peerName={activeConversation.peer.name}
                                viewerId={viewerId}
                                onJump={(id) => messageListRef.current?.navigateToMessage(
                                    id,
                                    "Message is too old to jump to (beyond 500 recent messages)",
                                )}
                                onClose={closeSearch}
                            />
                        </Suspense>
                    )}
                    {activeConversation && pinnedMessage && (
                        <PinnedMessageBanner
                            pinnedMessage={pinnedMessage}
                            peerName={activeConversation.peer.name}
                            viewerId={viewerId}
                            isUnpinning={unpinMutation.isPending && unpinMutation.variables?.peerUserId === activeConversation.id}
                            onJump={(id) => messageListRef.current?.navigateToMessage(id, "Pinned message is unavailable")}
                            onUnpin={(expectedMessageId) => {
                                if (!viewerId) return;
                                unpinMutation.mutate({ viewerId, peerUserId: activeConversation.id, expectedMessageId });
                            }}
                        />
                    )}
                    <MessageListLoadingStatus isLoading={Boolean(activeConversation && messagesQuery.isPending)} />
                    {isResolvingPeer ? (
                        <p role="status" className="p-4 text-center text-sm text-muted">Loading conversation...</p>
                    ) : peerLookupError ? (
                        <div role="alert" className="space-y-2 p-4 text-center text-sm text-muted">
                            <p>Unable to load this conversation.</p>
                            <button type="button" className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={retryPeerLookup}>Retry</button>
                        </div>
                    ) : (
                        <MessageList
                            ref={messageListRef}
                            key={`messages:${activeConversation?.id ?? "empty"}`}
                            peerUserId={activeConversation?.id ?? null}
                            peerName={activeConversation?.peer.name ?? ""}
                            peer={activeConversation?.peer}
                            sendRevision={sendRevision}
                            messages={activeConversation?.messages ?? []}
                            isLoading={messagesQuery.isPending}
                            error={messagesQuery.error}
                            onRetry={() => { void messagesQuery.refetch(); }}
                            hasOlder={messagesQuery.hasOlder}
                            isLoadingOlder={messagesQuery.isLoadingOlder}
                            olderError={messagesQuery.olderError}
                            onLoadOlder={() => { void messagesQuery.loadOlder(); }}
                            onLoadUntilMessage={messagesQuery.loadUntilMessage}
                            pinnedMessageId={pinnedMessage?._id ?? null}
                            onPinToggle={(messageId, isPinned) => {
                                if (!viewerId || !activeConversation) return;
                                if (isPinned) {
                                    unpinMutation.mutate({ viewerId, peerUserId: activeConversation.id, expectedMessageId: messageId });
                                } else {
                                    pinMutation.mutate({ viewerId, peerUserId: activeConversation.id, messageId });
                                }
                            }}
                        />
                    )}
                    {activeConversation && <ChatComposer ref={composerRef} key={`composer:${activeConversation.id}`} peerUserId={activeConversation.id} peerName={activeConversation.peer.name}
                        onSent={() => setSendRevision((revision) => revision + 1)} />}
                </ChatDropZone>
            </div>
        </div>
    );
}
