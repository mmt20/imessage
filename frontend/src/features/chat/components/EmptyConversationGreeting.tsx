import { Avatar } from "@heroui/react";
import type { Peer } from "../types";

export function EmptyConversationGreeting({ peer }: { peer: Peer }) {
    return (
        <div className="flex flex-1 flex-col items-center justify-center gap-3 px-4 py-12 text-center">
            <Avatar className="size-16">
                <Avatar.Image alt="" src={peer.avatarUrl} />
                <Avatar.Fallback className="text-lg font-semibold">{peer.initials}</Avatar.Fallback>
            </Avatar>
            <div className="space-y-1">
                <h2 className="text-lg font-semibold">Say hello to {peer.name}</h2>
                <p className="text-sm text-muted">Send a message, photo, or video to start the conversation.</p>
            </div>
        </div>
    );
}
