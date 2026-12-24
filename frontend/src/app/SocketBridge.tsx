import { useAuth } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { type PropsWithChildren, useEffect, useRef, useState } from "react";
import { authKeys, useAuthUser, usePresenceStore } from "@/features/auth";
import { createSocket } from "@/shared/lib/socket";
import { SocketConnectionContext, type SocketConnection } from "@/shared/lib/socketConnection";
import {
    clearSocketMessageBuffers, discardBufferedMessages, revokeAllPreviewUrls, revokePreviewUrlsForMessages,
    resetReactionState, useChatSocketSync, useChatUIStore, type ChatMessage,
} from "@/features/chat";

export function SocketBridge({ children }: PropsWithChildren) {
    const { isLoaded, isSignedIn, userId: clerkUserId } = useAuth();
    const { data: authUser } = useAuthUser();
    const viewerId = isSignedIn ? authUser?._id : undefined;
    const queryClient = useQueryClient();
    const setOnlineUsers = usePresenceStore((state) => state.setOnlineUsers);
    const resetPresence = usePresenceStore((state) => state.resetPresence);
    const [connection, setConnection] = useState<SocketConnection | null>(null);
    const previousClerkId = useRef<string | null>(null);

    useEffect(() => {
        if (!isLoaded) return;
        if (!isSignedIn) {
            queryClient.clear();
            resetPresence();
            useChatUIStore.getState().resetTransientState();
            revokeAllPreviewUrls();
            clearSocketMessageBuffers();
            resetReactionState(queryClient);
        } else if (clerkUserId && previousClerkId.current && clerkUserId !== previousClerkId.current) {
            queryClient.removeQueries({ queryKey: authKeys.me(previousClerkId.current), exact: true });
            queryClient.removeQueries({ queryKey: ["chat"] });
            resetPresence();
            useChatUIStore.getState().resetTransientState();
            revokeAllPreviewUrls();
            clearSocketMessageBuffers();
            resetReactionState(queryClient);
        }
        previousClerkId.current = isSignedIn ? clerkUserId ?? null : null;
    }, [isLoaded, isSignedIn, clerkUserId, queryClient, resetPresence]);

    useEffect(() => {
        if (!viewerId) return;
        const socket = createSocket(viewerId);
        const onConnect = () => setConnection({ socket, viewerId });
        const onDisconnect = () => resetPresence();
        socket.on("connect", onConnect);
        socket.on("disconnect", onDisconnect);
        socket.on("getOnlineUsers", setOnlineUsers);
        return () => {
            setConnection(null);
            socket.off("getOnlineUsers", setOnlineUsers);
            socket.removeAllListeners();
            socket.io.removeAllListeners();
            socket.disconnect();
            resetPresence();
        };
    }, [viewerId, setOnlineUsers, resetPresence]);

    useEffect(() => queryClient.getQueryCache().subscribe((event) => {
        const key = event.query.queryKey;
        if (event.type !== "removed" || key[0] !== "chat" || key[2] !== "messages") return;
        if (Array.isArray(event.query.state.data)) {
            revokePreviewUrlsForMessages(event.query.state.data as ChatMessage[]);
        }
        if (typeof key[1] === "string" && typeof key[3] === "string") {
            discardBufferedMessages(key[1], key[3]);
        }
    }), [queryClient]);

    const currentConnection = connection?.viewerId === viewerId ? connection : null;
    useChatSocketSync(currentConnection?.socket ?? null, currentConnection?.viewerId ?? null);
    return <SocketConnectionContext.Provider value={currentConnection}>{children}</SocketConnectionContext.Provider>;
}
