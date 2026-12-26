import { useAuth, useClerk } from "@clerk/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { authKeys, type AuthUser } from "@/features/auth";
import { editMessage } from "../api/chatApi";
import { applyMessageEdited } from "../lib/messageCache";
import { getMessageApiError } from "../lib/messageApiError";
import { useChatUIStore } from "../store/useChatUIStore";

interface EditVariables { viewerId: string; peerUserId: string; messageId: string; text: string }

export function useEditMessageMutation() {
    const client = useQueryClient();
    const { userId } = useAuth();
    const clerk = useClerk();
    const currentViewer = (viewerId: string) => Boolean(userId && clerk.user?.id === userId &&
        client.getQueryData<AuthUser>(authKeys.me(userId))?._id === viewerId);
    return useMutation({
        mutationFn: ({ messageId, text }: EditVariables) => editMessage(messageId, text),
        onSuccess: (event, variables) => {
            if (!currentViewer(variables.viewerId)) return;
            applyMessageEdited(client, variables.viewerId, event);
            const ui = useChatUIStore.getState();
            const target = ui.editingTargets[variables.peerUserId];
            if (target?.messageId === variables.messageId && target.text.trim() === variables.text) {
                ui.clearEditingTarget(variables.peerUserId);
            }
        },
        onError: (error, variables) => {
            if (!currentViewer(variables.viewerId)) return;
            const problem = getMessageApiError(error, "Could not edit message");
            if (["FORBIDDEN", "WINDOW_EXPIRED", "MESSAGE_UNSENT", "NOT_FOUND"].includes(problem.code ?? "") &&
                useChatUIStore.getState().editingTargets[variables.peerUserId]?.messageId === variables.messageId) {
                useChatUIStore.getState().clearEditingTarget(variables.peerUserId);
            }
            toast.error(problem.message);
        },
    });
}
