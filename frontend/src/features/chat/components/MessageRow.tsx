import { getDateGroupKey } from "@/shared/lib/date";
import type { MessageGroupMeta } from "../lib/messageGrouping";
import { useChatUIStore } from "../store/useChatUIStore";
import type { UIMessage } from "../types";
import type { DeleteMessageTarget } from "./DeleteMessageModal";
import type { ForwardMessageTarget } from "./ForwardMessageModal";
import { MessageBubble } from "./MessageBubble";
import { MessageDateSeparator } from "./MessageDateSeparator";
import { NewMessagesDivider } from "./NewMessagesDivider";

export function MessageRow({
    message,
    previousMessage,
    group,
    peerUserId,
    peerName,
    viewerId,
    unreadId,
    isHighlighted,
    isPinned,
    isLastRead,
    onPinToggle,
    onDelete,
    onForward,
    onOpenImage,
    onNavigate,
}: {
    message: UIMessage;
    previousMessage?: UIMessage;
    group: MessageGroupMeta;
    peerUserId: string;
    peerName: string;
    viewerId?: string;
    unreadId: string | null;
    isHighlighted: boolean;
    isPinned: boolean;
    isLastRead: boolean;
    onPinToggle?: (messageId: string, isPinned: boolean) => void;
    onDelete: (target: DeleteMessageTarget) => void;
    onForward: (target: ForwardMessageTarget) => void;
    onOpenImage: (messageId: string, src: string, trigger: HTMLButtonElement | null) => void;
    onNavigate: (id: string) => void;
}) {
    const dateGroup = getDateGroupKey(message.createdAt);
    const previousGroup = previousMessage ? getDateGroupKey(previousMessage.createdAt) : null;
    const showDateSeparator = dateGroup !== previousGroup;
    const showUnreadDivider = message.id === unreadId;
    const spacingClass = group.isFirstInGroup ? (showDateSeparator || showUnreadDivider ? "" : "mt-3") : "mt-0.5";

    return (
        <>
            {showDateSeparator && <MessageDateSeparator date={message.createdAt} />}
            {showUnreadDivider && <NewMessagesDivider />}
            <div
                data-history-message={message.id}
                className={`${spacingClass} ${isHighlighted ? "rounded-xl ring-2 ring-accent" : "chat-message-row"}`}
            >
                <MessageBubble
                    message={message}
                    group={group}
                    peerUserId={peerUserId}
                    peerName={peerName}
                    viewerId={viewerId}
                    isPinned={isPinned}
                    onPinToggle={onPinToggle ? () => onPinToggle(message.id, isPinned) : undefined}
                    onReply={(reply) => useChatUIStore.getState().setReplyTarget(peerUserId, reply)}
                    onEdit={(target) => useChatUIStore.getState().setEditingTarget(peerUserId, target)}
                    onDelete={onDelete}
                    onForward={() => onForward({
                        messageId: message.id,
                        text: message.text,
                        mediaKind: message.imageUrl ? "image" : message.videoUrl ? "video" : undefined,
                    })}
                    onOpenImage={(src, trigger) => onOpenImage(message.id, src, trigger)}
                    onNavigate={onNavigate}
                />
                {isLastRead && <p className="pr-2 text-right text-xs text-muted" title={message.readAt ?? undefined}>Read</p>}
            </div>
        </>
    );
}
