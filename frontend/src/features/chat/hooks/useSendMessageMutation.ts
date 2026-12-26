import { useAuth, useClerk } from "@clerk/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { getMessageApiError } from "../lib/messageApiError";
import { toast } from "react-hot-toast";
import { authKeys, type AuthUser } from "@/features/auth";
import { sendMessage } from "../api/chatApi";
import {
    bumpConversationToTop, confirmPendingMessage, markPendingFailed, removePendingMessage, upsertPendingMessage,
} from "../lib/messageCache";
import { getPreviewUrl, registerPreviewUrl, revokePreviewUrl } from "../lib/objectUrlRegistry";
import { useChatUIStore } from "../store/useChatUIStore";
import type { ChatMessage, Message, PendingChatMessage, ReplyPreview } from "../types";
import { chatKeys } from "./queryKeys";
import { reconcileReactionUpdates } from "../lib/reactionCache";
import { reconcileMessageMutations } from "../lib/messageMutationCache";

export interface SendMessageVariables {
    viewerId: string;
    peerUserId: string;
    text?: string;
    file?: File;
    replyTo?: ReplyPreview;
    replyToMessageId?: string;
    clientId: string;
    isRetry?: boolean;
}

interface SendContext {
    clientId: string;
    clerkUserId: string;
}

export function useSendMessageMutation() {
    const queryClient = useQueryClient();
    const { userId: clerkUserId } = useAuth();
    const clerk = useClerk();
    const isCurrentViewer = (context: SendContext, viewerId: string) =>
        clerk.user?.id === context.clerkUserId &&
        queryClient.getQueryData<AuthUser>(authKeys.me(context.clerkUserId))?._id === viewerId;

    const mutation = useMutation<Message, Error, SendMessageVariables, SendContext>({
        mutationFn: ({ viewerId, peerUserId, text, file, clientId, replyTo, replyToMessageId }) => {
            const replyId = replyTo?.messageId ?? replyToMessageId;
            const confirmed = queryClient.getQueryData<ChatMessage[]>(chatKeys.messages(viewerId, peerUserId))
                ?.find((item) => item.kind === "confirmed" && item.message.clientMessageId === clientId &&
                    item.message.senderId === viewerId);
            if (confirmed?.kind === "confirmed") return Promise.resolve(confirmed.message);
            if (file) {
                const body = new FormData();
                body.append("media", file);
                body.append("clientMessageId", clientId);
                if (text) body.append("text", text);
                if (replyId) body.append("replyToMessageId", replyId);
                return sendMessage(peerUserId, body);
            }
            return sendMessage(peerUserId, { text, clientMessageId: clientId, replyToMessageId: replyId });
        },
        onMutate: (variables) => {
            if (!clerkUserId || !isCurrentViewer({ clientId: "", clerkUserId }, variables.viewerId)) {
                throw new Error("Your session has changed.");
            }
            const clientId = variables.clientId;
            const key = chatKeys.messages(variables.viewerId, variables.peerUserId);
            const confirmed = queryClient.getQueryData<ChatMessage[]>(key)?.find((item) =>
                item.kind === "confirmed" && item.message.clientMessageId === clientId &&
                item.message.senderId === variables.viewerId);
            if (confirmed) {
                queryClient.setQueryData<ChatMessage[]>(key, (list = []) => removePendingMessage(list, clientId));
                if (confirmed.kind === "confirmed" && !confirmed.message.image) {
                    requestAnimationFrame(() => revokePreviewUrl(clientId));
                }
                return { clientId, clerkUserId };
            }
            let previewUrl = getPreviewUrl(clientId);
            if (variables.file && !previewUrl) {
                previewUrl = URL.createObjectURL(variables.file);
                registerPreviewUrl(clientId, previewUrl);
            }
            const pending: PendingChatMessage = {
                kind: "pending", clientId, status: "sending",
                senderId: variables.viewerId, receiverId: variables.peerUserId,
                text: variables.text, previewUrl,
                replyTo: variables.replyTo,
                mediaKind: variables.file ? (variables.file.type.startsWith("video/") ? "video" : "image") : undefined,
                createdAt: new Date().toISOString(),
                retryPayload: { text: variables.text, file: variables.file, replyToMessageId: variables.replyTo?.messageId ?? variables.replyToMessageId },
            };
            queryClient.setQueryData<ChatMessage[]>(key, (list = []) => upsertPendingMessage(list, pending));
            const ui = useChatUIStore.getState();
            if (!variables.isRetry && variables.text && ui.drafts[variables.peerUserId]?.trim() === variables.text) {
                ui.clearDraft(variables.peerUserId);
            }
            return { clientId, clerkUserId };
        },
        onSuccess: (message, variables, context) => {
            if (!context) return;
            if (isCurrentViewer(context, variables.viewerId)) {
                const key = chatKeys.messages(variables.viewerId, variables.peerUserId);
                if (queryClient.getQueryState(key)) {
                    queryClient.setQueryData<ChatMessage[]>(key, (list = []) =>
                        reconcileMessageMutations(queryClient, variables.viewerId,
                            reconcileReactionUpdates(queryClient, variables.viewerId,
                                confirmPendingMessage(list, context.clientId, message, Date.now()))));
                }
                bumpConversationToTop(queryClient, variables.viewerId, variables.peerUserId, message);
            }
            if (!message.image) requestAnimationFrame(() => revokePreviewUrl(context.clientId));
        },
        onError: (error, variables, context) => {
            if (!context) {
                revokePreviewUrl(variables.clientId);
                return;
            }
            if (!isCurrentViewer(context, variables.viewerId)) {
                revokePreviewUrl(context.clientId);
                return;
            }
            const key = chatKeys.messages(variables.viewerId, variables.peerUserId);
            const alreadyConfirmed = queryClient.getQueryData<ChatMessage[]>(key)?.find((item) =>
                item.kind === "confirmed" && item.message.clientMessageId === context.clientId);
            if (alreadyConfirmed) {
                queryClient.setQueryData<ChatMessage[]>(key, (list = []) => removePendingMessage(list, context.clientId));
                if (alreadyConfirmed.kind === "confirmed" && !alreadyConfirmed.message.image) {
                    requestAnimationFrame(() => revokePreviewUrl(context.clientId));
                }
                return;
            }
            if (queryClient.getQueryState(key)) {
                queryClient.setQueryData<ChatMessage[]>(key, (list = []) => markPendingFailed(list, context.clientId));
            }
            toast.error(getMessageApiError(error, "Failed to send message").message);
        },
    });

    const dismiss = (viewerId: string, peerUserId: string, clientId: string) => {
        const key = chatKeys.messages(viewerId, peerUserId);
        queryClient.setQueryData<ChatMessage[]>(key, (list) => list ? removePendingMessage(list, clientId) : list);
        revokePreviewUrl(clientId);
    };
    return { ...mutation, dismiss };
}
