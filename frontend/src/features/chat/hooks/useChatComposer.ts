import { toast } from "react-hot-toast";
import { useChatUIStore } from "../store/useChatUIStore";
import { useChatViewerId } from "./useChatViewerId";
import { useKeyboardSound } from "./useKeyboardSound";
import { useSendMessageMutation } from "./useSendMessageMutation";
import { useTypingEmitter } from "./useTypingEmitter";

export function useChatComposer(peerUserId: string) {
    const viewerId = useChatViewerId();
    const text = useChatUIStore((state) => state.drafts[peerUserId] ?? "");
    const setDraft = useChatUIStore((state) => state.setDraft);
    const isSoundEnabled = useChatUIStore((state) => state.isSoundEnabled);
    const { playRandomKeyStrokeSound } = useKeyboardSound();
    const { mutate } = useSendMessageMutation();
    const typing = useTypingEmitter(peerUserId);

    const updateText = (value: string) => {
        setDraft(peerUserId, value);
        typing.edit(value);
        if (isSoundEnabled) playRandomKeyStrokeSound();
    };
    const sendText = () => {
        typing.stop();
        if (!viewerId || !text.trim()) return;
        mutate({ viewerId, peerUserId, text: text.trim(), clientId: crypto.randomUUID() });
        if (isSoundEnabled) playRandomKeyStrokeSound();
    };
    const sendMedia = (file: File) => {
        typing.stop();
        if (!viewerId) return;
        if (!file.type.startsWith("image/") && !file.type.startsWith("video/")) {
            toast.error("Choose an image or video.");
            return;
        }
        mutate({ viewerId, peerUserId, file, clientId: crypto.randomUUID() });
        if (isSoundEnabled) playRandomKeyStrokeSound();
    };
    return { text, updateText, sendText, sendMedia, canSend: Boolean(viewerId) };
}
