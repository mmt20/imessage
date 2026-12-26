import { useState } from "react";
import { useChatUIStore } from "../store/useChatUIStore";
import { useActiveConversation } from "./useActiveConversation";
import { useChatViewerId } from "./useChatViewerId";
import { useDocumentTitle } from "./useDocumentTitle";
import { usePinnedMessageQuery, usePinMessageMutation, useUnpinMessageMutation } from "./usePinnedMessageQuery";

export function useChatPageController() {
    useDocumentTitle();
    const [sendRevision, setSendRevision] = useState(0);
    const [searchOpenForPeerId, setSearchOpenForPeerId] = useState<string | null>(null);
    const viewerId = useChatViewerId();
    const conversation = useActiveConversation();
    const activeConversation = conversation.activeConversation;
    const pinnedQuery = usePinnedMessageQuery(activeConversation?.id ?? null);
    const pinMutation = usePinMessageMutation();
    const unpinMutation = useUnpinMessageMutation();
    const isEditing = useChatUIStore((state) => Boolean(activeConversation && state.editingTargets[activeConversation.id]));

    const pinnedMessage = pinnedQuery.data?.pinnedMessage ?? null;
    const isSearchOpen = Boolean(activeConversation && searchOpenForPeerId === activeConversation.id);
    const isUnpinning = Boolean(
        activeConversation &&
        unpinMutation.isPending &&
        unpinMutation.variables?.peerUserId === activeConversation.id,
    );

    const toggleSearch = () => {
        if (!activeConversation) return;
        setSearchOpenForPeerId((current) => (current === activeConversation.id ? null : activeConversation.id));
    };

    const closeSearchState = () => setSearchOpenForPeerId(null);

    const incrementSendRevision = () => setSendRevision((revision) => revision + 1);

    const handleUnpinBanner = (expectedMessageId: string) => {
        if (!viewerId || !activeConversation) return;
        unpinMutation.mutate({ viewerId, peerUserId: activeConversation.id, expectedMessageId });
    };

    const handlePinToggle = (messageId: string, isPinned: boolean) => {
        if (!viewerId || !activeConversation) return;
        if (isPinned) {
            unpinMutation.mutate({ viewerId, peerUserId: activeConversation.id, expectedMessageId: messageId });
        } else {
            pinMutation.mutate({ viewerId, peerUserId: activeConversation.id, messageId });
        }
    };

    return {
        ...conversation,
        viewerId,
        sendRevision,
        incrementSendRevision,
        isEditing,
        pinnedMessage,
        isUnpinning,
        isSearchOpen,
        toggleSearch,
        closeSearchState,
        handleUnpinBanner,
        handlePinToggle,
    };
}
