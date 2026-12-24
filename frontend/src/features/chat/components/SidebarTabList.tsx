import { Tabs } from "@heroui/react";
import { MessageSquareIcon, UsersIcon } from "lucide-react";

export function SidebarTabList() {
    return (
        <Tabs.ListContainer className="shrink-0 border-b border-border px-2 pb-2 pt-1">
            <Tabs.List className="w-full gap-0.5">
                <Tabs.Tab id="chats" className="flex-1 justify-center gap-1.5">
                    <MessageSquareIcon className="size-3.5 opacity-80" aria-hidden />
                    Chats
                </Tabs.Tab>
                <Tabs.Tab id="users" className="flex-1 justify-center gap-1.5">
                    <UsersIcon className="size-3.5 opacity-80" aria-hidden />
                    Users
                </Tabs.Tab>
            </Tabs.List>
        </Tabs.ListContainer>
    );
}
