import { useAuth } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { type PropsWithChildren, useEffect, useRef, useState, useSyncExternalStore } from "react";
import { authKeys, useAuthUser, usePresenceStore } from "@/features/auth";
import { createSocket } from "@/shared/lib/socket";
import { SocketConnectionContext, SocketStatusContext, type SocketConnection, type SocketStatus } from "@/shared/lib/socketConnection";
import {
    clearSocketMessageBuffers, discardBufferedMessages, revokeAllPreviewUrls, revokePreviewUrlsForMessages,
    resetReactionState, clearMessageMutations, useChatSocketSync, useChatUIStore, type ChatMessage,
} from "@/features/chat";

function subscribeNetwork(callback: () => void) {
    window.addEventListener("online", callback);
    window.addEventListener("offline", callback);
    return () => {
        window.removeEventListener("online", callback);
        window.removeEventListener("offline", callback);
    };
}

export function SocketBridge({ children }: PropsWithChildren) {
    const { isLoaded, isSignedIn, userId: clerkUserId, getToken } = useAuth();
    const { data: authUser } = useAuthUser();
    const viewerId = isSignedIn ? authUser?._id : undefined;
    const queryClient = useQueryClient();
    const setOnlineUsers = usePresenceStore((state) => state.setOnlineUsers);
    const resetPresence = usePresenceStore((state) => state.resetPresence);
    const [connection, setConnection] = useState<SocketConnection | null>(null);
    const [socketStatus, setSocketStatus] = useState<{ viewerId: string; status: SocketStatus } | null>(null);
    const online = useSyncExternalStore(subscribeNetwork, () => navigator.onLine, () => true);
    const previousClerkId = useRef<string | null>(null);
    const getTokenRef = useRef(getToken);

    useEffect(() => {
        getTokenRef.current = getToken;
    }, [getToken]);

    useEffect(() => {
        if (!isLoaded) return;
        if (!isSignedIn) {
            queryClient.clear();
            resetPresence();
            useChatUIStore.getState().resetTransientState();
            revokeAllPreviewUrls();
            clearSocketMessageBuffers();
            resetReactionState(queryClient);
            clearMessageMutations(queryClient);
        } else if (clerkUserId && previousClerkId.current && clerkUserId !== previousClerkId.current) {
            queryClient.removeQueries({ queryKey: authKeys.me(previousClerkId.current), exact: true });
            queryClient.removeQueries({ queryKey: ["chat"] });
            resetPresence();
            useChatUIStore.getState().resetTransientState();
            revokeAllPreviewUrls();
            clearSocketMessageBuffers();
            resetReactionState(queryClient);
            clearMessageMutations(queryClient);
        }
        previousClerkId.current = isSignedIn ? clerkUserId ?? null : null;
    }, [isLoaded, isSignedIn, clerkUserId, queryClient, resetPresence]);

    useEffect(() => {
        if (!viewerId) return;
        const socket = createSocket(() => getTokenRef.current());
        let hasConnected = false;
        const onConnect = () => {
            hasConnected = true;
            setConnection({ socket, viewerId });
            setSocketStatus({ viewerId, status: "connected" });
        };
        const onDisconnect = () => {
            resetPresence();
            if (hasConnected) setSocketStatus({ viewerId, status: "reconnecting" });
        };
        const onConnectError = (error: Error) => {
            if (hasConnected) setSocketStatus({ viewerId, status: "reconnecting" });
            if (import.meta.env.DEV) console.warn("Socket connection failed:", error.message);
        };
        socket.on("connect", onConnect);
        socket.on("disconnect", onDisconnect);
        socket.on("connect_error", onConnectError);
        socket.on("getOnlineUsers", setOnlineUsers);
        return () => {
            setConnection(null);
            socket.off("connect_error", onConnectError);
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
    const status: SocketStatus = !online ? "offline" : socketStatus && socketStatus.viewerId === viewerId ? socketStatus.status : "connecting";
    useChatSocketSync(currentConnection?.socket ?? null, currentConnection?.viewerId ?? null);
    return <SocketStatusContext.Provider value={status}>
        <SocketConnectionContext.Provider value={currentConnection}>{children}</SocketConnectionContext.Provider>
    </SocketStatusContext.Provider>;
}
