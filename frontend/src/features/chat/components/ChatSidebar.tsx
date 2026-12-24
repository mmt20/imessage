import { UserButton } from "@clerk/react";
import { Tabs } from "@heroui/react";
import { APP_NAME, AppLogo } from "@/shared/components/AppLogo";
import { useChatSidebar } from "../hooks/useChatSidebar";
import type { SidebarTab } from "../types";
import { SidebarSearch } from "./SidebarSearch";
import { SidebarTabList } from "./SidebarTabList";
import { SidebarPeoplePanel } from "./SidebarPeoplePanel";

export default function ChatSidebar() {
    const sidebar = useChatSidebar();
    return (
        <aside
            className={`w-full shrink-0 flex-col overflow-hidden border-r border-border lg:w-72 ${
                sidebar.activeUserId ? "hidden lg:flex" : "flex"
            }`}
        >
            <div className="shrink-0 border-b border-border px-2 pb-2 pt-2.5 sm:px-3 sm:pt-3">
                <div className="flex items-center gap-2 px-0.5 sm:gap-2.5 sm:px-1">
                    <AppLogo size={32} className="size-8 shrink-0 rounded-[9px] sm:size-8.5" alt="" />
                    <h1 className="min-w-0 flex-1 truncate text-lg font-bold tracking-tight sm:text-[22px]">{APP_NAME}</h1>
                    <UserButton appearance={{ elements: { avatarBox: "size-8" } }} />
                </div>
            </div>
            <Tabs
                selectedKey={sidebar.sidebarTab}
                onSelectionChange={(key) => sidebar.setSidebarTab(String(key) as SidebarTab)}
                variant="secondary"
                className="flex flex-1 flex-col overflow-y-auto"
            >
                <SidebarSearch value={sidebar.searchQuery} onChange={sidebar.setSearchQuery} />
                <SidebarTabList />
                <SidebarPeoplePanel
                    tab="chats" users={sidebar.conversations} selectedId={sidebar.activeUserId}
                    onSelect={sidebar.selectUser} isLoading={sidebar.conversationsQuery.isPending}
                    error={sidebar.conversationsQuery.error} onRetry={() => { void sidebar.conversationsQuery.refetch(); }}
                    hasSearch={Boolean(sidebar.searchQuery.trim())}
                />
                <SidebarPeoplePanel
                    tab="users" users={sidebar.users} selectedId={sidebar.activeUserId}
                    onSelect={sidebar.selectUser} isLoading={sidebar.usersQuery.isPending}
                    error={sidebar.usersQuery.error} onRetry={() => { void sidebar.usersQuery.refetch(); }}
                    hasSearch={Boolean(sidebar.searchQuery.trim())}
                />
            </Tabs>
        </aside>
    );
}
