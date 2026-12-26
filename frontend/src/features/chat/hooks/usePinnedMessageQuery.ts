import { useAuth, useClerk } from "@clerk/react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { authKeys, type AuthUser } from "@/features/auth";
import { fetchPinnedMessage, pinMessage, unpinConversation } from "../api/chatApi";
import { getMessageApiError } from "../lib/messageApiError";
import { applyPinState } from "../lib/messageCache";
import { reconcilePinState } from "../lib/messageMutationCache";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";

interface PinVariables {
    viewerId: string;
    peerUserId: string;
    messageId: string;
}

interface UnpinVariables {
    viewerId: string;
    peerUserId: string;
    expectedMessageId?: string;
}

function useIsCurrentViewer() {
    const client = useQueryClient();
    const { userId } = useAuth();
    const clerk = useClerk();
    return (viewerId: string) => Boolean(userId && clerk.user?.id === userId &&
        client.getQueryData<AuthUser>(authKeys.me(userId))?._id === viewerId);
}

export function usePinnedMessageQuery(peerUserId: string | null) {
    const viewerId = useChatViewerId();
    const client = useQueryClient();
    return useQuery({
        queryKey: chatKeys.pin(viewerId ?? "", peerUserId ?? ""),
        enabled: Boolean(viewerId && peerUserId),
        staleTime: 60_000,
        queryFn: async ({ signal }) => {
            const data = await fetchPinnedMessage(peerUserId!, signal);
            return reconcilePinState(client, viewerId!, data);
        },
    });
}

export function usePinMessageMutation() {
    const client = useQueryClient();
    const isCurrentViewer = useIsCurrentViewer();
    return useMutation({
        mutationFn: ({ peerUserId, messageId }: PinVariables) => pinMessage(peerUserId, messageId),
        onSuccess: (data, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            applyPinState(client, variables.viewerId, data);
            toast.success("Message pinned");
        },
        onError: (error, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            toast.error(getMessageApiError(error, "Could not pin message").message);
        },
    });
}

export function useUnpinMessageMutation() {
    const client = useQueryClient();
    const isCurrentViewer = useIsCurrentViewer();
    return useMutation({
        mutationFn: ({ peerUserId, expectedMessageId }: UnpinVariables) => unpinConversation(peerUserId, expectedMessageId),
        onSuccess: (data, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            applyPinState(client, variables.viewerId, data);
            toast.success("Message unpinned");
        },
        onError: (error, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            const apiError = getMessageApiError(error, "Could not unpin message");
            if (apiError.code === "PIN_CONFLICT") {
                void client.invalidateQueries({ queryKey: chatKeys.pin(variables.viewerId, variables.peerUserId) });
            }
            toast.error(apiError.message);
        },
    });
}
