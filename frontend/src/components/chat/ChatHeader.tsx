import { useSelectedConversation } from "../../hooks/useSelectedConversation";
import { useChatStore } from "../../store/useChatStore";
import { ChatHeaderActions } from "./ChatHeaderActions";
import { ChatHeaderSummary } from "./ChatHeaderSummary";

export function ChatHeader() {
    const { activeConversation, isLargeScreen } = useSelectedConversation();
    const setActiveConversationId = useChatStore((state) => state.setActiveConversationId);
    const isSoundEnabled = useChatStore((state) => state.isSoundEnabled);
    const setSoundEnabled = useChatStore((state) => state.setSoundEnabled);
    const closeChat = () => setActiveConversationId(null);

    return (
        <header className="sticky top-0 z-10 flex shrink-0 flex-wrap items-center gap-1 border-b border-border px-1.5 py-1.5 sm:gap-2 sm:px-2 sm:py-2">
            <ChatHeaderSummary
                peer={activeConversation?.peer}
                showBack={Boolean(activeConversation && !isLargeScreen)}
                onBack={closeChat}
            />
            <ChatHeaderActions
                isSoundEnabled={isSoundEnabled}
                onToggleSound={() => setSoundEnabled(!isSoundEnabled)}
                onClose={activeConversation ? closeChat : undefined}
            />
        </header>
    );
}
