import { useCallback, useState, type FocusEvent, type KeyboardEvent, type RefObject } from "react";
import { reactionKey, useReactionStore } from "../store/useReactionStore";
import type { AllowedReaction, MessageReaction } from "../types";
import { useSetReactionMutation } from "./useSetReactionMutation";

export function useReactionControls({
    triggerRef,
    messageId,
    viewerId,
    reactions,
}: {
    triggerRef: RefObject<HTMLButtonElement | null>;
    messageId: string;
    viewerId?: string;
    reactions: MessageReaction[];
}) {
    const [open, setOpen] = useState(false);
    const close = useCallback(() => setOpen(false), []);
    const toggle = () => setOpen((current) => !current);
    const overlay = useReactionStore((state) => (viewerId ? state.overlays[reactionKey(viewerId, messageId)] : undefined));
    const { setReaction } = useSetReactionMutation(viewerId);

    const effectiveReactions = !viewerId || overlay === undefined ? reactions : [
        ...reactions.filter((reaction) => reaction.userId !== viewerId),
        ...(overlay ? [{ userId: viewerId, emoji: overlay }] : []),
    ];
    const selectedEmoji = viewerId
        ? effectiveReactions.find((reaction) => reaction.userId === viewerId)?.emoji
        : undefined;

    const selectEmoji = (emoji: AllowedReaction) => {
        if (!viewerId) return;
        setReaction(messageId, selectedEmoji === emoji ? null : emoji);
        if (open) {
            setOpen(false);
            triggerRef.current?.focus();
        }
    };

    const handleKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Escape" && open) {
            event.stopPropagation();
            setOpen(false);
            triggerRef.current?.focus();
        }
    };

    const handleBlur = (event: FocusEvent<HTMLDivElement>) => {
        if (!event.currentTarget.contains(event.relatedTarget) && !event.relatedTarget?.closest("[data-reaction-picker]")) {
            setOpen(false);
        }
    };

    return {
        open,
        close,
        toggle,
        effectiveReactions,
        selectedEmoji,
        selectEmoji,
        handleKeyDown,
        handleBlur,
    };
}
