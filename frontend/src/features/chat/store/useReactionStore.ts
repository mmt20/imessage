import { create } from "zustand";
import type { AllowedReaction } from "../types";

interface ReactionState {
    overlays: Record<string, AllowedReaction | null>;
    setOverlay: (key: string, emoji: AllowedReaction | null) => void;
    clearOverlay: (key: string) => void;
    reset: () => void;
}

export const reactionKey = (viewerId: string, messageId: string) => JSON.stringify([viewerId, messageId]);

export const useReactionStore = create<ReactionState>((set) => ({
    overlays: {},
    setOverlay: (key, emoji) => set((state) => ({ overlays: { ...state.overlays, [key]: emoji } })),
    clearOverlay: (key) => set((state) => {
        const overlays = { ...state.overlays };
        delete overlays[key];
        return { overlays };
    }),
    reset: () => set({ overlays: {} }),
}));
