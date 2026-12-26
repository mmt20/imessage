import { useWallpaper } from "@/features/appearance";
import { lazy, Suspense, useRef } from "react";
import { ChatComposer, type ChatComposerHandle } from "../components/ChatComposer";
import { ChatDropZone } from "../components/ChatDropZone";
import { ChatHeader } from "../components/ChatHeader";
import ChatSidebar from "../components/ChatSidebar";
import { ConnectionBanner } from "../components/ConnectionBanner";
import MessageList, { type MessageListHandle } from "../components/MessageList";
import { MessageListLoadingStatus } from "../components/MessageListLoadingStatus";
import { PinnedMessageBanner } from "../components/PinnedMessageBanner";
import { useChatPageController } from "../hooks/useChatPageController";

const ConversationSearchBar = lazy(() => import("../components/ConversationSearchBar"));

export default function ChatPage() {
    const { frameStyle } = useWallpaper();
    const composerRef = useRef<ChatComposerHandle>(null);
    const messageListRef = useRef<MessageListHandle>(null);
    const searchButtonRef = useRef<HTMLButtonElement>(null);
    const page = useChatPageController();
    const { activeConversation, messagesQuery } = page;

    const closeSearch = () => {
        page.closeSearchState();
        requestAnimationFrame(() => searchButtonRef.current?.focus());
    };

    return (
        <div className="flex h-dvh flex-col overflow-hidden p-2 sm:p-3 md:p-8" style={frameStyle}>
            <div className="mx-auto flex w-full max-w-6xl flex-1 overflow-hidden rounded-2xl border border-border bg-background text-foreground">
                <ChatSidebar />
                <ChatDropZone
                    conversationId={activeConversation?.id ?? null}
                    enabled={Boolean(activeConversation) && !page.isEditing}
                    visible={page.isLargeScreen || Boolean(page.peerUserId)}
                    onFile={(file) => composerRef.current?.stageAttachment(file)}
                >
                    <ChatHeader
                        activeConversation={activeConversation}
                        peerUserId={page.peerUserId}
                        isLargeScreen={page.isLargeScreen}
                        searchButtonRef={searchButtonRef}
                        isSearchOpen={page.isSearchOpen}
                        onToggleSearch={page.toggleSearch}
                    />
                    <ConnectionBanner />
                    {activeConversation && page.isSearchOpen && (
                        <Suspense fallback={null}>
                            <ConversationSearchBar
                                key={`search:${activeConversation.id}`}
                                peerUserId={activeConversation.id}
                                peerName={activeConversation.peer.name}
                                viewerId={page.viewerId}
                                onJump={(id) => messageListRef.current?.navigateToMessage(
                                    id,
                                    "Message is too old to jump to (beyond 500 recent messages)",
                                )}
                                onClose={closeSearch}
                            />
                        </Suspense>
                    )}
                    {activeConversation && page.pinnedMessage && (
                        <PinnedMessageBanner
                            pinnedMessage={page.pinnedMessage}
                            peerName={activeConversation.peer.name}
                            viewerId={page.viewerId}
                            isUnpinning={page.isUnpinning}
                            onJump={(id) => messageListRef.current?.navigateToMessage(id, "Pinned message is unavailable")}
                            onUnpin={page.handleUnpinBanner}
                        />
                    )}
                    <MessageListLoadingStatus isLoading={Boolean(activeConversation && messagesQuery.isPending)} />
                    {page.isResolvingPeer ? (
                        <p role="status" className="p-4 text-center text-sm text-muted">Loading conversation...</p>
                    ) : page.peerLookupError ? (
                        <div role="alert" className="space-y-2 p-4 text-center text-sm text-muted">
                            <p>Unable to load this conversation.</p>
                            <button
                                type="button"
                                className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                onClick={page.retryPeerLookup}
                            >
                                Retry
                            </button>
                        </div>
                    ) : (
                        <MessageList
                            ref={messageListRef}
                            key={`messages:${activeConversation?.id ?? "empty"}`}
                            peerUserId={activeConversation?.id ?? null}
                            peerName={activeConversation?.peer.name ?? ""}
                            peer={activeConversation?.peer}
                            sendRevision={page.sendRevision}
                            messages={activeConversation?.messages ?? []}
                            isLoading={messagesQuery.isPending}
                            error={messagesQuery.error}
                            onRetry={() => { void messagesQuery.refetch(); }}
                            hasOlder={messagesQuery.hasOlder}
                            isLoadingOlder={messagesQuery.isLoadingOlder}
                            olderError={messagesQuery.olderError}
                            onLoadOlder={() => { void messagesQuery.loadOlder(); }}
                            onLoadUntilMessage={messagesQuery.loadUntilMessage}
                            pinnedMessageId={page.pinnedMessage?._id ?? null}
                            onPinToggle={page.handlePinToggle}
                        />
                    )}
                    {activeConversation && (
                        <ChatComposer
                            ref={composerRef}
                            key={`composer:${activeConversation.id}`}
                            peerUserId={activeConversation.id}
                            peerName={activeConversation.peer.name}
                            onSent={page.incrementSendRevision}
                        />
                    )}
                </ChatDropZone>
            </div>
        </div>
    );
}
