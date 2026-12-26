import type { Ref } from "react";
import { useIsUserOnline } from "@/features/auth";
import { useNavigate } from "react-router";
import { useChatUIStore } from "../store/useChatUIStore";
import type { ActiveConversation } from "../types";
import { ChatHeaderActions } from "./ChatHeaderActions";
import { ChatHeaderSummary } from "./ChatHeaderSummary";

interface ChatHeaderProps {
    activeConversation: ActiveConversation | null;
    peerUserId: string | null;
    isLargeScreen: boolean;
    searchButtonRef?: Ref<HTMLButtonElement>;
    isSearchOpen?: boolean;
    onToggleSearch?: () => void;
}

export function ChatHeader({
    activeConversation,
    peerUserId,
    isLargeScreen,
    searchButtonRef,
    isSearchOpen = false,
    onToggleSearch,
}: ChatHeaderProps) {
    const navigate = useNavigate();
    const isOnline = useIsUserOnline(activeConversation?.id);
    const isSoundEnabled = useChatUIStore((state) => state.isSoundEnabled);
    const setSoundEnabled = useChatUIStore((state) => state.setSoundEnabled);
    const closeChat = () => navigate("/chat");

    return (
        <header className="sticky top-0 z-10 flex shrink-0 flex-wrap items-center gap-1 border-b border-border px-1.5 py-1.5 sm:gap-2 sm:px-2 sm:py-2">
            <ChatHeaderSummary
                peer={activeConversation?.peer}
                peerUserId={peerUserId}
                isOnline={isOnline}
                showBack={Boolean(peerUserId && !isLargeScreen)}
                onBack={closeChat}
            />
            <ChatHeaderActions
                isSoundEnabled={isSoundEnabled}
                onToggleSound={() => setSoundEnabled(!isSoundEnabled)}
                onClose={activeConversation ? closeChat : undefined}
                searchButtonRef={searchButtonRef}
                isSearchOpen={isSearchOpen}
                onToggleSearch={activeConversation ? onToggleSearch : undefined}
            />
        </header>
    );
}
