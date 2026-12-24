import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { SidebarTab } from "../types";

interface ChatUIStore {
    isSoundEnabled: boolean;
    sidebarTab: SidebarTab;
    searchQuery: string;
    drafts: Record<string, string>;
    setSoundEnabled: (enabled: boolean) => void;
    setSidebarTab: (tab: SidebarTab) => void;
    setSearchQuery: (query: string) => void;
    setDraft: (peerUserId: string, text: string) => void;
    clearDraft: (peerUserId: string) => void;
    resetTransientState: () => void;
}

export const useChatUIStore = create<ChatUIStore>()(persist(
    (set) => ({
        isSoundEnabled: true,
        sidebarTab: "chats",
        searchQuery: "",
        drafts: {},
        setSoundEnabled: (isSoundEnabled) => set({ isSoundEnabled }),
        setSidebarTab: (sidebarTab) => set({ sidebarTab }),
        setSearchQuery: (searchQuery) => set({ searchQuery }),
        setDraft: (id, text) => set((state) => ({ drafts: { ...state.drafts, [id]: text } })),
        clearDraft: (id) => set((state) => {
            const drafts = { ...state.drafts };
            delete drafts[id];
            return { drafts };
        }),
        resetTransientState: () => set({ searchQuery: "", drafts: {} }),
    }),
    {
        name: "chat-ui-store",
        storage: createJSONStorage(() => ({
            getItem: (name) => localStorage.getItem(name) ?? localStorage.getItem("imessage-storage"),
            setItem: (name, value) => localStorage.setItem(name, value),
            removeItem: (name) => localStorage.removeItem(name),
        })),
        partialize: (state) => ({ isSoundEnabled: state.isSoundEnabled, sidebarTab: state.sidebarTab }),
        merge: (persisted, current) => {
            const saved = persisted as Partial<Pick<ChatUIStore, "isSoundEnabled" | "sidebarTab">> | undefined;
            return {
                ...current,
                isSoundEnabled: saved?.isSoundEnabled ?? current.isSoundEnabled,
                sidebarTab: saved?.sidebarTab ?? current.sidebarTab,
            };
        },
    },
));
