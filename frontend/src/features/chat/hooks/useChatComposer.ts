import { toast } from "react-hot-toast";
import { useEffect, useRef, useState } from "react";
import { registerPreviewUrl } from "../lib/objectUrlRegistry";
import { useChatUIStore } from "../store/useChatUIStore";
import { useChatViewerId } from "./useChatViewerId";
import { useKeyboardSound } from "./useKeyboardSound";
import { useSendMessageMutation } from "./useSendMessageMutation";
import { useEditMessageMutation } from "./useEditMessageMutation";
import { useTypingEmitter } from "./useTypingEmitter";

export interface StagedAttachment {
    file: File;
    previewUrl: string;
    mediaKind: "image" | "video";
}

export function validateAttachmentFile(file: File): string | null {
    if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) return "Choose an image or video.";
    if (file.size > 25 * 1024 * 1024) return "Attachment must be 25 MB or smaller.";
    return null;
}

export function useChatComposer(peerUserId: string) {
    const viewerId = useChatViewerId();
    const draft = useChatUIStore((state) => state.drafts[peerUserId] ?? "");
    const editing = useChatUIStore((state) => state.editingTargets[peerUserId]);
    const setEditingText = useChatUIStore((state) => state.setEditingText);
    const clearEditingTarget = useChatUIStore((state) => state.clearEditingTarget);
    const text = editing?.text ?? draft;
    const setDraft = useChatUIStore((state) => state.setDraft);
    const replyTo = useChatUIStore((state) => state.replyTargets[peerUserId]);
    const setReplyTarget = useChatUIStore((state) => state.setReplyTarget);
    const isSoundEnabled = useChatUIStore((state) => state.isSoundEnabled);
    const { playRandomKeyStrokeSound } = useKeyboardSound();
    const { mutate } = useSendMessageMutation();
    const edit = useEditMessageMutation();
    const { edit: editTyping, stop: stopTyping } = useTypingEmitter(peerUserId);
    const isEditing = Boolean(editing);
    const [staged, setStaged] = useState<StagedAttachment | null>(null);
    const stagedRef = useRef<StagedAttachment | null>(null);

    useEffect(() => {
        if (isEditing) stopTyping();
    }, [isEditing, stopTyping]);

    useEffect(() => () => {
        if (stagedRef.current) URL.revokeObjectURL(stagedRef.current.previewUrl);
        stagedRef.current = null;
    }, []);

    const removeAttachment = () => {
        if (stagedRef.current) URL.revokeObjectURL(stagedRef.current.previewUrl);
        stagedRef.current = null;
        setStaged(null);
    };
    const stageAttachment = (file: File) => {
        if (editing) return;
        const error = validateAttachmentFile(file);
        if (error) {
            toast.error(error);
            return;
        }
        if (stagedRef.current) URL.revokeObjectURL(stagedRef.current.previewUrl);
        const attachment: StagedAttachment = {
            file, previewUrl: URL.createObjectURL(file),
            mediaKind: file.type.startsWith("video/") ? "video" : "image",
        };
        stagedRef.current = attachment;
        setStaged(attachment);
    };

    const updateText = (value: string) => {
        if (editing) setEditingText(peerUserId, value);
        else {
            setDraft(peerUserId, value);
            editTyping(value);
        }
        if (isSoundEnabled) playRandomKeyStrokeSound();
    };
    const send = () => {
        stopTyping();
        if (editing) {
            const trimmed = text.trim();
            if (trimmed === editing.originalText.trim()) {
                clearEditingTarget(peerUserId);
                return false;
            }
            if (viewerId && !edit.isPending && (trimmed || editing.hasMedia)) {
                edit.mutate({ viewerId, peerUserId, messageId: editing.messageId, text: trimmed });
            }
            return false;
        }
        const attachment = stagedRef.current;
        if (!viewerId || (!text.trim() && !attachment)) return false;
        const clientId = crypto.randomUUID();
        if (attachment) {
            registerPreviewUrl(clientId, attachment.previewUrl);
            stagedRef.current = null;
            setStaged(null);
        }
        mutate({ viewerId, peerUserId, text: text.trim() || undefined, file: attachment?.file, clientId, replyTo });
        setReplyTarget(peerUserId, null);
        if (isSoundEnabled) playRandomKeyStrokeSound();
        return true;
    };
    return { text, updateText, send, staged, stageAttachment, removeAttachment, replyTo, editing,
        isSavingEdit: edit.isPending, cancelEdit: () => clearEditingTarget(peerUserId),
        cancelReply: () => setReplyTarget(peerUserId, null), canSend: Boolean(viewerId) };
}
