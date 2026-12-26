import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { ReplyPreview, SidebarTab } from "../types";

export interface EditingTarget { messageId: string; text: string; originalText: string; hasMedia: boolean }

interface ChatUIStore {
    isSoundEnabled: boolean;
    sidebarTab: SidebarTab;
    searchQuery: string;
    drafts: Record<string, string>;
    replyTargets: Record<string, ReplyPreview>;
    editingTargets: Record<string, EditingTarget>;
    setEditingTarget: (peerUserId: string, target: EditingTarget) => void;
    clearEditingTarget: (peerUserId: string) => void;
    setEditingText: (peerUserId: string, text: string) => void;
    setReplyTarget: (peerUserId: string, reply: ReplyPreview | null) => void;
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
        replyTargets: {},
        editingTargets: {},
        setEditingTarget: (id, target) => set((state) => {
            const replyTargets = { ...state.replyTargets };
            delete replyTargets[id];
            return { editingTargets: { ...state.editingTargets, [id]: target }, replyTargets };
        }),
        clearEditingTarget: (id) => set((state) => {
            const editingTargets = { ...state.editingTargets };
            delete editingTargets[id];
            return { editingTargets };
        }),
        setEditingText: (id, text) => set((state) => {
            const target = state.editingTargets[id];
            return target ? { editingTargets: { ...state.editingTargets, [id]: { ...target, text } } } : state;
        }),
        setReplyTarget: (id, reply) => set((state) => {
            const replyTargets = { ...state.replyTargets };
            if (reply) replyTargets[id] = reply;
            else delete replyTargets[id];
            const editingTargets = { ...state.editingTargets };
            if (reply) delete editingTargets[id];
            return { replyTargets, editingTargets };
        }),
        setSoundEnabled: (isSoundEnabled) => set({ isSoundEnabled }),
        setSidebarTab: (sidebarTab) => set({ sidebarTab }),
        setSearchQuery: (searchQuery) => set({ searchQuery }),
        setDraft: (id, text) => set((state) => ({ drafts: { ...state.drafts, [id]: text } })),
        clearDraft: (id) => set((state) => {
            const drafts = { ...state.drafts };
            delete drafts[id];
            return { drafts };
        }),
        resetTransientState: () => set({ searchQuery: "", drafts: {}, replyTargets: {}, editingTargets: {} }),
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
