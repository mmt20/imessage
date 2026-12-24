import { Avatar, Button } from "@heroui/react";
import { ChevronLeftIcon } from "lucide-react";
import type { Peer } from "../types";
import { AppLogo } from "@/shared/components/AppLogo";
import { AvatarWithOnlineIndicator } from "./AvatarWithOnlineIndicator";
import { useIsUserTyping } from "../store/useTypingStore";

interface ChatHeaderSummaryProps {
    peer?: Peer;
    peerUserId: string | null;
    isOnline: boolean;
    showBack: boolean;
    onBack: () => void;
}

export function ChatHeaderSummary({ peer, peerUserId, isOnline, showBack, onBack }: ChatHeaderSummaryProps) {
    const isTyping = useIsUserTyping(peerUserId);
    return (
        <>
            {showBack && (
                <Button variant="ghost" size="sm" isIconOnly className="shrink-0" aria-label="Back to chats" onPress={onBack}>
                    <ChevronLeftIcon className="size-6" strokeWidth={2.25} />
                </Button>
            )}
            {peer ? (
                <>
                    <AvatarWithOnlineIndicator isOnline={isOnline}>
                        <Avatar className="size-9 shrink-0">
                            <Avatar.Image alt={peer.name} src={peer.avatarUrl} />
                            <Avatar.Fallback className="text-sm font-medium">{peer.initials}</Avatar.Fallback>
                        </Avatar>
                    </AvatarWithOnlineIndicator>
                    <div className="min-w-0 flex-1 text-center sm:text-left">
                        <p className="truncate text-[15px] font-semibold leading-tight">{peer.name}</p>
                        <p className="truncate text-xs text-muted">
                            {isTyping ? <span className="font-medium text-accent">Typing...</span> :
                                isOnline ? <span className="font-medium text-success">Online</span> : "Offline"}
                        </p>
                    </div>
                </>
            ) : (
                <div className="flex flex-1 items-center gap-2.5 sm:text-left">
                    <AppLogo size={36} className="rounded-[9px]" alt="" />
                    <div className="min-w-0 flex-1 text-center sm:text-left">
                        <p className="truncate text-[13px] font-medium text-muted">Select a conversation</p>
                    </div>
                </div>
            )}
        </>
    );
}
