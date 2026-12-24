import { Tabs } from "@heroui/react";
import { ConversationRow, type ConversationRowUser } from "./ConversationRow";
import type { SidebarTab } from "../types";
import { ConversationListSkeleton } from "./ConversationListSkeleton";

interface SidebarPeoplePanelProps {
    tab: SidebarTab;
    users: ConversationRowUser[];
    selectedId: string | null;
    onSelect: (id: string) => void;
    isLoading: boolean;
    error: unknown;
    onRetry: () => void;
    hasSearch: boolean;
}

export function SidebarPeoplePanel({ tab, users, selectedId, onSelect, isLoading, error, onRetry, hasSearch }: SidebarPeoplePanelProps) {
    return (
        <Tabs.Panel id={tab} className="flex-1 overflow-x-hidden overflow-y-auto outline-none">
            {isLoading ? (
                <ConversationListSkeleton />
            ) : error ? (
                <div role="alert" className="space-y-2 px-4 py-6 text-center text-sm text-muted">
                    <p>Unable to load {tab === "chats" ? "conversations" : "users"}.</p>
                    <button type="button" className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent" onClick={onRetry}>Retry</button>
                </div>
            ) : users.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted">
                    {hasSearch
                        ? tab === "chats" ? "No conversations match your search." : "No people match your search."
                        : tab === "chats" ? "No conversations yet." : "No users available."}
                </p>
            ) : (
                users.map((user) => (
                    <ConversationRow
                        key={user.id}
                        user={user}
                        selected={user.id === selectedId}
                        onSelect={() => onSelect(user.id)}
                    />
                ))
            )}
        </Tabs.Panel>
    );
}
