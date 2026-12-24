import { create } from "zustand";

interface PresenceStore {
    onlineUserIds: Record<string, true>;
    setOnlineUsers: (userIds: string[]) => void;
    resetPresence: () => void;
}

export const usePresenceStore = create<PresenceStore>((set) => ({
    onlineUserIds: {},
    setOnlineUsers: (userIds) => {
        const onlineUserIds: Record<string, true> = {};
        for (const id of userIds) onlineUserIds[String(id)] = true;
        set({ onlineUserIds });
    },
    resetPresence: () => set({ onlineUserIds: {} }),
}));

export function useIsUserOnline(userId?: string | null): boolean {
    return usePresenceStore((state) => (userId ? Boolean(state.onlineUserIds[userId]) : false));
}
