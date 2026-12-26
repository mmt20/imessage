import { useAuth, useClerk } from "@clerk/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "react-hot-toast";
import { authKeys, type AuthUser } from "@/features/auth";
import { forwardMessage } from "../api/chatApi";
import { getMessageApiError } from "../lib/messageApiError";
import { appendSocketMessage, bumpConversationToTop } from "../lib/messageCache";
import { reconcileMessageMutations } from "../lib/messageMutationCache";
import { reconcileReactionUpdates } from "../lib/reactionCache";
import { bufferSocketMessage } from "../lib/socketMessageBuffer";
import type { ChatMessage } from "../types";
import { chatKeys } from "./queryKeys";

interface ForwardVariables {
    viewerId: string;
    messageId: string;
    recipientIds: string[];
    forwardRequestId: string;
}

function useIsCurrentViewer() {
    const client = useQueryClient();
    const { userId } = useAuth();
    const clerk = useClerk();
    return (viewerId: string) => Boolean(userId && clerk.user?.id === userId &&
        client.getQueryData<AuthUser>(authKeys.me(userId))?._id === viewerId);
}

export function useForwardMessageMutation() {
    const client = useQueryClient();
    const isCurrentViewer = useIsCurrentViewer();
    return useMutation({
        mutationFn: ({ messageId, recipientIds, forwardRequestId }: ForwardVariables) =>
            forwardMessage(messageId, recipientIds, forwardRequestId),
        onSuccess: (data, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            const now = Date.now();
            for (const msg of data.messages) {
                const peerId = String(msg.receiverId);
                const key = chatKeys.messages(variables.viewerId, peerId);
                if (client.getQueryData<ChatMessage[]>(key)) {
                    client.setQueryData<ChatMessage[]>(key, (list = []) =>
                        reconcileMessageMutations(client, variables.viewerId,
                            reconcileReactionUpdates(client, variables.viewerId, appendSocketMessage(list, msg, now))));
                } else if (client.getQueryState(key)?.fetchStatus === "fetching") {
                    bufferSocketMessage(variables.viewerId, peerId, msg);
                }
                bumpConversationToTop(client, variables.viewerId, peerId, msg);
            }
            const count = data.messages.length;
            toast.success(count === 1 ? "Message forwarded" : `Message forwarded to ${count} chats`);
        },
        onError: (error, variables) => {
            if (!isCurrentViewer(variables.viewerId)) return;
            toast.error(getMessageApiError(error, "Could not forward message").message);
        },
    });
}
