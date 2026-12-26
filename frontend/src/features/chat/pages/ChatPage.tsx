import { useWallpaper } from "@/features/appearance";
import ChatSidebar from "../components/ChatSidebar";
import { ChatHeader } from "../components/ChatHeader";
import { ChatComposer } from "../components/ChatComposer";
import MessageList from "../components/MessageList";
import { useActiveConversation } from "../hooks/useActiveConversation";
import { useParams } from "react-router";

export default function ChatPage() {
    const { userId } = useParams<{ userId: string }>();
    return <ChatConversationPage key={userId ?? "empty"} />;
}

function ChatConversationPage() {
    const { frameStyle } = useWallpaper();
    const {
        activeConversation, peerUserId, isResolvingPeer, peerLookupError, retryPeerLookup, isLargeScreen, messagesQuery,
    } = useActiveConversation();

    return (
        <div className="flex h-dvh flex-col overflow-hidden p-2 sm:p-3 md:p-8" style={frameStyle}>
            <div className="mx-auto flex w-full max-w-6xl flex-1 overflow-hidden rounded-2xl border border-border bg-background text-foreground">
                <ChatSidebar />
                <div className={`flex-1 flex-col overflow-hidden ${!isLargeScreen && !peerUserId ? "hidden lg:flex" : "flex"}`}>
                    <ChatHeader activeConversation={activeConversation} peerUserId={peerUserId} isLargeScreen={isLargeScreen} />
                    {isResolvingPeer ? (
                        <p role="status" className="p-4 text-center text-sm text-muted">Loading conversation...</p>
                    ) : peerLookupError ? (
                        <div role="alert" className="space-y-2 p-4 text-center text-sm text-muted">
                            <p>Unable to load this conversation.</p>
                            <button type="button" className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={retryPeerLookup}>Retry</button>
                        </div>
                    ) : (
                        <MessageList
                            key={activeConversation?.id ?? "empty"}
                            peerUserId={activeConversation?.id ?? null}
                            peerName={activeConversation?.peer.name ?? ""}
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
                    {activeConversation && <ChatComposer key={activeConversation.id} peerUserId={activeConversation.id} peerName={activeConversation.peer.name} />}
                </div>
            </div>
        </div>
    );
}
