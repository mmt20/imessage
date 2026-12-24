import { useChatStore } from "../store/useChatStore";
import { useKeyboardSound } from "./useKeyboardSound";

export function useChatComposer() {
    const composerText = useChatStore((state) => state.composerText);
    const setComposerText = useChatStore((state) => state.setComposerText);
    const isSoundEnabled = useChatStore((state) => state.isSoundEnabled);
    const isSendingMedia = useChatStore((state) => state.isSendingMedia);
    const activeConversationId = useChatStore((state) => state.activeConversationId);
    const sendTextMessage = useChatStore((state) => state.sendTextMessage);
    const sendMediaMessages = useChatStore((state) => state.sendMediaMessages);
    const { playRandomKeyStrokeSound } = useKeyboardSound();

    const playSound = () => {
        if (isSoundEnabled) playRandomKeyStrokeSound();
    };

    const updateText = (text: string) => {
        setComposerText(text);
        playSound();
    };

    const sendText = async () => {
        if (!activeConversationId) return;
        if (await sendTextMessage(activeConversationId)) playSound();
    };

    const sendMedia = async (file: File) => {
        if (!activeConversationId) return;
        if (await sendMediaMessages({ conversationId: activeConversationId, file })) playSound();
    };

    return { composerText, isSendingMedia, updateText, sendText, sendMedia };
}
