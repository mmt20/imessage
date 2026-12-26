import { toast } from "react-hot-toast";
import { useEffect, useRef, useState } from "react";
import { registerPreviewUrl } from "../lib/objectUrlRegistry";
import { useChatUIStore } from "../store/useChatUIStore";
import { useChatViewerId } from "./useChatViewerId";
import { useKeyboardSound } from "./useKeyboardSound";
import { useSendMessageMutation } from "./useSendMessageMutation";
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
    const text = useChatUIStore((state) => state.drafts[peerUserId] ?? "");
    const setDraft = useChatUIStore((state) => state.setDraft);
    const replyTo = useChatUIStore((state) => state.replyTargets[peerUserId]);
    const setReplyTarget = useChatUIStore((state) => state.setReplyTarget);
    const isSoundEnabled = useChatUIStore((state) => state.isSoundEnabled);
    const { playRandomKeyStrokeSound } = useKeyboardSound();
    const { mutate } = useSendMessageMutation();
    const typing = useTypingEmitter(peerUserId);
    const [staged, setStaged] = useState<StagedAttachment | null>(null);
    const stagedRef = useRef<StagedAttachment | null>(null);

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
        setDraft(peerUserId, value);
        typing.edit(value);
        if (isSoundEnabled) playRandomKeyStrokeSound();
    };
    const send = () => {
        typing.stop();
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
    return { text, updateText, send, staged, stageAttachment, removeAttachment, replyTo,
        cancelReply: () => setReplyTarget(peerUserId, null), canSend: Boolean(viewerId) };
}
