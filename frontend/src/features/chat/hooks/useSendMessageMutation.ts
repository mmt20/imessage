import { useAuth, useClerk } from "@clerk/react";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import { isAxiosError } from "axios";
import { toast } from "react-hot-toast";
import { authKeys, type AuthUser } from "@/features/auth";
import { sendMessage } from "../api/chatApi";
import {
    bumpConversationToTop, confirmPendingMessage, markPendingFailed, removePendingMessage, upsertPendingMessage,
} from "../lib/messageCache";
import { getPreviewUrl, registerPreviewUrl, revokePreviewUrl } from "../lib/objectUrlRegistry";
import { useChatUIStore } from "../store/useChatUIStore";
import type { ChatMessage, Message, PendingChatMessage } from "../types";
import { chatKeys } from "./queryKeys";

export interface SendMessageVariables {
    viewerId: string;
    peerUserId: string;
    text?: string;
    file?: File;
    clientId?: string;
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
        mutationFn: ({ peerUserId, text, file }) => {
            if (file) {
                const body = new FormData();
                body.append("media", file);
                if (text) body.append("text", text);
                return sendMessage(peerUserId, body);
            }
            return sendMessage(peerUserId, { text });
        },
        onMutate: (variables) => {
            if (!clerkUserId || !isCurrentViewer({ clientId: "", clerkUserId }, variables.viewerId)) {
                throw new Error("Your session has changed.");
            }
            const clientId = variables.clientId ?? crypto.randomUUID();
            let previewUrl = getPreviewUrl(clientId);
            if (variables.file && !previewUrl) {
                previewUrl = URL.createObjectURL(variables.file);
                registerPreviewUrl(clientId, previewUrl);
            }
            const pending: PendingChatMessage = {
                kind: "pending", clientId, status: "sending",
                senderId: variables.viewerId, receiverId: variables.peerUserId,
                text: variables.text, previewUrl,
                mediaKind: variables.file ? (variables.file.type.startsWith("video/") ? "video" : "image") : undefined,
                createdAt: new Date().toISOString(),
                retryPayload: { text: variables.text, file: variables.file },
            };
            const key = chatKeys.messages(variables.viewerId, variables.peerUserId);
            queryClient.setQueryData<ChatMessage[]>(key, (list = []) => upsertPendingMessage(list, pending));
            const ui = useChatUIStore.getState();
            if (!variables.clientId && variables.text && ui.drafts[variables.peerUserId]?.trim() === variables.text) {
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
                        confirmPendingMessage(list, context.clientId, message, Date.now()));
                }
                bumpConversationToTop(queryClient, variables.viewerId, variables.peerUserId);
            }
            requestAnimationFrame(() => revokePreviewUrl(context.clientId));
        },
        onError: (error, variables, context) => {
            if (!context) return;
            if (!isCurrentViewer(context, variables.viewerId)) {
                revokePreviewUrl(context.clientId);
                return;
            }
            const key = chatKeys.messages(variables.viewerId, variables.peerUserId);
            if (queryClient.getQueryState(key)) {
                queryClient.setQueryData<ChatMessage[]>(key, (list = []) => markPendingFailed(list, context.clientId));
            }
            const serverMessage = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
            toast.error(typeof serverMessage === "string" && serverMessage ? serverMessage : "Failed to send message");
        },
    });

    const dismiss = (viewerId: string, peerUserId: string, clientId: string) => {
        const key = chatKeys.messages(viewerId, peerUserId);
        queryClient.setQueryData<ChatMessage[]>(key, (list) => list ? removePendingMessage(list, clientId) : list);
        revokePreviewUrl(clientId);
    };
    return { ...mutation, dismiss };
}
