import { useEffect } from "react";
import { useNavigate, useParams } from "react-router";
import { useMediaQuery } from "@/shared/hooks/useMediaQuery";
import { toPeer, toUIMessage } from "../lib/chatViewModels";
import { isConversationEntry } from "../lib/messageCache";
import { useChatViewerId } from "./useChatViewerId";
import { useConversationsQuery } from "./useConversationsQuery";
import { useMessagesQuery } from "./useMessagesQuery";
import { useUsersQuery } from "./useUsersQuery";
import type { ActiveConversation } from "../types";

export function useActiveConversation() {
    const { userId: peerUserId } = useParams<{ userId: string }>();
    const navigate = useNavigate();
    const viewerId = useChatViewerId();
    const usersQuery = useUsersQuery();
    const conversationsQuery = useConversationsQuery();
    const isLargeScreen = useMediaQuery("(min-width: 1024px)");
    const user = peerUserId
        ? usersQuery.data?.find((item) => item._id === peerUserId)
          ?? conversationsQuery.data?.find((item) => item.user._id === peerUserId)?.user
        : undefined;
    const messagesQuery = useMessagesQuery(user ? peerUserId : undefined);
    const unknownUser = Boolean(peerUserId && !user && usersQuery.isSuccess && conversationsQuery.isSuccess);

    useEffect(() => {
        if (unknownUser) navigate("/chat", { replace: true });
    }, [unknownUser, navigate]);

    const activeConversation: ActiveConversation | null = user ? {
        id: user._id,
        peer: toPeer(user),
        messages: (messagesQuery.data ?? [])
            .filter((message) => Boolean(viewerId && isConversationEntry(message, viewerId, user._id)))
            .map((message) => toUIMessage(message, viewerId)),
    } : null;
    const isResolvingPeer = Boolean(peerUserId && !user && (usersQuery.isPending || conversationsQuery.isPending));
    const peerLookupError = peerUserId && !user ? usersQuery.error ?? conversationsQuery.error : null;
    const retryPeerLookup = () => {
        void usersQuery.refetch();
        void conversationsQuery.refetch();
    };

    return {
        activeConversation, peerUserId: peerUserId ?? null, isResolvingPeer, peerLookupError,
        retryPeerLookup, isLargeScreen, messagesQuery, usersQuery, conversationsQuery,
    };
}
