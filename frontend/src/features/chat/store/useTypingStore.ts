import { create } from "zustand";

interface TypingState {
    users: Record<string, true>;
    setTyping: (userId: string, typing: boolean) => void;
    resetTyping: () => void;
}

export const useTypingStore = create<TypingState>((set) => ({
    users: {},
    setTyping: (userId, typing) => set((state) => {
        if (Boolean(state.users[userId]) === typing) return state;
        const users = { ...state.users };
        if (typing) users[userId] = true;
        else delete users[userId];
        return { users };
    }),
    resetTyping: () => set({ users: {} }),
}));

export function useIsUserTyping(userId?: string | null) {
    return useTypingStore((state) => Boolean(userId && state.users[userId]));
}
