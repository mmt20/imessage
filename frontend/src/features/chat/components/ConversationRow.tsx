import { Avatar } from "@heroui/react";
import { useIsUserOnline } from "@/features/auth";
import { AvatarWithOnlineIndicator } from "./AvatarWithOnlineIndicator";

export interface ConversationRowUser {
    id: string;
    name: string;
    avatarUrl: string;
    initials: string;
    preview?: string;
    timestamp?: string;
    unreadCount?: number;
}

interface ConversationRowProps {
    user: ConversationRowUser;
    selected: boolean;
    onSelect: () => void;
}
export function ConversationRow({ user, selected, onSelect }: ConversationRowProps) {
    const isOnline = useIsUserOnline(user.id);
    return (
        <button
            type="button"
            onClick={onSelect}
            className={`flex w-full items-center gap-3 border-b border-border px-3 py-2.5 text-left ${
                selected ? "bg-accent-soft" : ""
            }`}
        >
            <AvatarWithOnlineIndicator isOnline={isOnline}>
                <Avatar className="size-12 shrink-0">
                    <Avatar.Image alt={user.name} src={user.avatarUrl} />
                    <Avatar.Fallback className="text-sm font-medium">{user.initials}</Avatar.Fallback>
                </Avatar>
            </AvatarWithOnlineIndicator>

            <div className="min-w-0 flex-1">
                <div className="flex min-w-0 items-baseline gap-2">
                    <p className="min-w-0 flex-1 truncate text-[15px] font-semibold">{user.name}</p>
                    {user.timestamp && <span className="shrink-0 text-xs text-muted">{user.timestamp}</span>}
                </div>
                {user.preview && <div className="flex min-w-0 items-center gap-2">
                    <p className="min-w-0 flex-1 truncate text-sm text-muted">{user.preview}</p>
                    {Boolean(user.unreadCount) && <span className="rounded-full bg-accent px-2 py-0.5 text-xs text-accent-foreground"
                        aria-label={`${user.unreadCount} unread messages`}>{user.unreadCount}</span>}
                </div>}
            </div>
        </button>
    );
}
