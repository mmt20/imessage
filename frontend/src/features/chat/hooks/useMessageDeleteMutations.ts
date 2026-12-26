import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { deleteMessageForMe, unsendMessage } from "../api/chatApi";
import { getMessageApiError } from "../lib/messageApiError";
import { applyMessageDeletedForMe, applyMessageUnsent } from "../lib/messageCache";
import { useIsCurrentViewer } from "./useIsCurrentViewer";

interface DeleteVariables { viewerId: string; messageId: string }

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
