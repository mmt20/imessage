import { useAuth, useClerk } from "@clerk/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { authKeys, type AuthUser } from "@/features/auth";
import { deleteMessageForMe, unsendMessage } from "../api/chatApi";
import { getMessageApiError } from "../lib/messageApiError";
import { applyMessageDeletedForMe, applyMessageUnsent } from "../lib/messageCache";

interface DeleteVariables { viewerId: string; messageId: string }

function useIsCurrentViewer() {
    const client = useQueryClient();
    const { userId } = useAuth();
    const clerk = useClerk();
    return (viewerId: string) => Boolean(userId && clerk.user?.id === userId &&
        client.getQueryData<AuthUser>(authKeys.me(userId))?._id === viewerId);
}

export function useUnsendMessageMutation() {
    const client = useQueryClient();
    const isCurrentViewer = useIsCurrentViewer();
    return useMutation({
        mutationFn: ({ messageId }: DeleteVariables) => unsendMessage(messageId),
        onSuccess: (event, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            applyMessageUnsent(client, variables.viewerId, event);
        },
        onError: (error, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            toast.error(getMessageApiError(error, "Could not unsend message").message);
        },
    });
}

export function useDeleteMessageForMeMutation() {
    const client = useQueryClient();
    const isCurrentViewer = useIsCurrentViewer();
    return useMutation({
        mutationFn: ({ messageId }: DeleteVariables) => deleteMessageForMe(messageId),
        onSuccess: (event, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            applyMessageDeletedForMe(client, variables.viewerId, event);
        },
        onError: (error, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            toast.error(getMessageApiError(error, "Could not delete message").message);
        },
    });
}
