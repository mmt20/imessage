import { useWallpaper } from "@/features/appearance";
import { useRef, useState } from "react";
import ChatSidebar from "../components/ChatSidebar";
import { ChatHeader } from "../components/ChatHeader";
import { ChatComposer, type ChatComposerHandle } from "../components/ChatComposer";
import { ChatDropZone } from "../components/ChatDropZone";
import { ConnectionBanner } from "../components/ConnectionBanner";
import { useDocumentTitle } from "../hooks/useDocumentTitle";
import MessageList from "../components/MessageList";
import { MessageListLoadingStatus } from "../components/MessageListSkeleton";
import { useActiveConversation } from "../hooks/useActiveConversation";
import { useChatUIStore } from "../store/useChatUIStore";

export default function ChatPage() {
    useDocumentTitle();
    const { frameStyle } = useWallpaper();
    const composerRef = useRef<ChatComposerHandle>(null);
    const [sendRevision, setSendRevision] = useState(0);
    const {
        activeConversation, peerUserId, isResolvingPeer, peerLookupError, retryPeerLookup, isLargeScreen, messagesQuery,
    } = useActiveConversation();
    const isEditing = useChatUIStore((state) => Boolean(activeConversation && state.editingTargets[activeConversation.id]));

    return (
        <div className="flex h-dvh flex-col overflow-hidden p-2 sm:p-3 md:p-8" style={frameStyle}>
            <div className="mx-auto flex w-full max-w-6xl flex-1 overflow-hidden rounded-2xl border border-border bg-background text-foreground">
                <ChatSidebar />
                <ChatDropZone conversationId={activeConversation?.id ?? null} enabled={Boolean(activeConversation) && !isEditing} visible={isLargeScreen || Boolean(peerUserId)}
                    onFile={(file) => composerRef.current?.stageAttachment(file)}>
                    <ChatHeader activeConversation={activeConversation} peerUserId={peerUserId} isLargeScreen={isLargeScreen} />
                    <ConnectionBanner />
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
                        />
                    )}
                    {activeConversation && <ChatComposer ref={composerRef} key={`composer:${activeConversation.id}`} peerUserId={activeConversation.id} peerName={activeConversation.peer.name}
                        onSent={() => setSendRevision((revision) => revision + 1)} />}
                </ChatDropZone>
            </div>
        </div>
    );
}
