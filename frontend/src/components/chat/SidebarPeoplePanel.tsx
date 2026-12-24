import { Tabs } from "@heroui/react";
import { ConversationRow, type ConversationRowUser } from "./ConversationRow";
import type { SidebarTab } from "../../store/useChatStore";

interface SidebarPeoplePanelProps {
    tab: SidebarTab;
    users: ConversationRowUser[];
    selectedId: string | null;
    onSelect: (id: string) => void;
}

export function SidebarPeoplePanel({ tab, users, selectedId, onSelect }: SidebarPeoplePanelProps) {
    return (
        <Tabs.Panel id={tab} className="flex-1 overflow-x-hidden overflow-y-auto outline-none">
            {users.length === 0 ? (
                <p className="px-4 py-6 text-center text-sm text-muted">
                    {tab === "chats" ? "No conversations match your search." : "No people match your search."}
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
