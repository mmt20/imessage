import { ForwardIcon, PinIcon } from "lucide-react";
import { formatMessageTime } from "@/shared/lib/date";
import { withTransform } from "@/shared/lib/imagekit";
import { MessageVideo } from "./MessageVideo";
import type { ReplyPreview, UIMessage } from "../types";
import { FailedMessageActions } from "./FailedMessageActions";
import { ReactionControls } from "./ReactionControls";
import { MessageImageThumbnail } from "./MessageImageThumbnail";
import { getPreviewUrl } from "../lib/objectUrlRegistry";
import { MessageActionsMenu } from "./MessageActionsMenu";
import { ReplyQuote } from "./ReplyQuote";
import type { DeleteMessageTarget } from "./DeleteMessageModal";
import type { MessageGroupMeta } from "../lib/messageGrouping";
import type { EditingTarget } from "../store/useChatUIStore";

const IMAGE_TRANSFORM = "q-80,w-640,f-auto";
const EDIT_WINDOW_MS = 15 * 60 * 1000;

export function MessageBubble({ message, group, peerUserId, peerName, viewerId, isPinned = false, onReply, onEdit, onDelete, onPinToggle, onForward, onOpenImage, onNavigate }: {
    message: UIMessage; group: MessageGroupMeta; peerUserId: string; peerName: string; viewerId?: string;
    isPinned?: boolean;
    onReply: (reply: ReplyPreview) => void;
    onEdit: (target: EditingTarget) => void;
    onDelete: (target: DeleteMessageTarget) => void;
    onPinToggle?: () => void;
    onForward?: () => void;
    onOpenImage: (src: string, trigger: HTMLButtonElement | null) => void;
    onNavigate: (id: string) => void;
}) {
    const isOwnMessage = message.role === "me";
    const corners = isOwnMessage
        ? group.isFirstInGroup && group.isLastInGroup ? "rounded-br-md"
            : group.isFirstInGroup ? "rounded-br-sm"
            : group.isLastInGroup ? "rounded-tr-sm rounded-br-md" : "rounded-r-sm"
        : group.isFirstInGroup && group.isLastInGroup ? "rounded-bl-md"
            : group.isFirstInGroup ? "rounded-bl-sm"
            : group.isLastInGroup ? "rounded-tl-sm rounded-bl-md" : "rounded-l-sm";
    const isEdited = Boolean(message.editedAt && !message.unsentAt);
    const showPinned = Boolean(isPinned && !message.unsentAt);
    const showTime = group.isLastInGroup || Boolean(message.status) || isEdited || showPinned;
    const createdMs = message.createdAt ? Date.parse(message.createdAt) : Number.NaN;
    const editDeadline = isOwnMessage && !message.unsentAt && Number.isFinite(createdMs)
        ? createdMs + EDIT_WINDOW_MS
        : undefined;

    const bubble = (
            <div
                title={!showTime ? message.time : undefined}
                className={`min-w-0 rounded-2xl ${corners} px-3 py-2 text-[15px] leading-snug sm:px-3.5 ${message.status === "sending" ? "opacity-70" : ""} ${
                    message.unsentAt ? "border border-border bg-surface/60 text-muted" :
                        isOwnMessage ? "bg-accent text-accent-foreground" : "bg-surface"
                }`}
            >
                {message.unsentAt ? <p className="italic text-muted">{isOwnMessage ? "You unsent a message" : "This message was unsent"}</p> : <>
                {message.isForwarded && (
                    <p className={`mb-1 flex items-center gap-1 text-[11px] italic ${isOwnMessage ? "text-accent-foreground/80" : "text-muted"}`}>
                        <ForwardIcon className="size-3 shrink-0" aria-hidden />
                        Forwarded
                    </p>
                )}
                {message.replyTo && <div className="mb-2">
                    <ReplyQuote reply={message.replyTo} viewerId={viewerId} peerName={peerName} onNavigate={onNavigate} />
                </div>}
                {message.imageUrl && message.kind === "confirmed" ? (
                    <MessageImageThumbnail src={message.imageUrl} thumbnail={withTransform(message.imageUrl, IMAGE_TRANSFORM)}
                        clientId={message.clientId} previewUrl={message.clientId ? getPreviewUrl(message.clientId) : undefined}
                        onOpen={onOpenImage} />
                ) : message.imageUrl ? (
                    <img
                        src={withTransform(message.imageUrl, IMAGE_TRANSFORM)}
                        alt=""
                        className="mb-1.5 max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl"
                    />
                ) : null}
                {message.videoUrl ? <MessageVideo src={message.videoUrl} /> : null}
                {message.text ? <p className="whitespace-pre-wrap wrap-break-word">{message.text}</p> : null}
                </>}
                {showTime ? <p
                    className={`mt-1 text-[11px] tabular-nums ${
                        isOwnMessage && !message.unsentAt ? "text-accent-foreground/75" : "text-muted"
                    }`}
                >
                    {message.status === "sending" ? "Sending..." : message.status === "failed" ? "Not sent" : (
                        <>
                            {showPinned && (
                                <span title="Pinned message" className="mr-1 inline-flex items-center align-text-bottom">
                                    <PinIcon className="size-3" aria-hidden />
                                    <span className="sr-only">Pinned · </span>
                                </span>
                            )}
                            {isEdited && <span title={`Edited ${formatMessageTime(message.editedAt ?? undefined)}`}>Edited · </span>}
                            {message.time}
                        </>
                    )}
                </p> : <span className="sr-only">{message.time}</span>}
                {message.kind === "pending" && message.status === "failed" && (
                    <FailedMessageActions message={message} peerUserId={peerUserId} />
                )}
            </div>
    );
    return (
        <div className={`group flex w-full ${isOwnMessage ? "justify-end" : "justify-start"}`}>
            {message.kind === "confirmed" && !message.unsentAt ? <div className={`flex max-w-full items-center gap-1 ${isOwnMessage ? "flex-row" : "flex-row-reverse"}`}>
                <MessageActionsMenu
                    text={message.text}
                    own={isOwnMessage}
                    editDeadline={editDeadline}
                    isPinned={showPinned}
                    onPinToggle={onPinToggle}
                    onForward={onForward}
                    onEdit={() => onEdit({
                        messageId: message.id,
                        text: message.text,
                        originalText: message.text,
                        hasMedia: Boolean(message.imageUrl || message.videoUrl),
                    })}
                    onDelete={() => onDelete({
                        messageId: message.id,
                        canUnsend: Boolean(editDeadline && Date.now() < editDeadline),
                        unsent: false,
                    })}
                    onReply={() => {
                        if (message.senderId) onReply({
                            messageId: message.id, senderId: message.senderId, text: message.text,
                            mediaKind: message.imageUrl ? "image" : message.videoUrl ? "video" : undefined,
                        });
                    }}
                />
                <ReactionControls messageId={message.id} viewerId={viewerId} reactions={message.reactions ?? []} own={isOwnMessage} hasMedia={Boolean(message.imageUrl || message.videoUrl)}>
                    {bubble}
                </ReactionControls>
            </div> : message.kind === "confirmed" && message.unsentAt ? (
                <div className={`flex max-w-full items-center gap-1 ${isOwnMessage ? "flex-row" : "flex-row-reverse"}`}>
                    <MessageActionsMenu
                        text=""
                        own={isOwnMessage}
                        unsent
                        onReply={() => {}}
                        onDelete={() => onDelete({ messageId: message.id, canUnsend: false, unsent: true })}
                    />
                    <div className="max-w-[min(90%,28rem)] sm:max-w-[min(75%,28rem)]">{bubble}</div>
                </div>
            ) : <div className="max-w-[min(90%,28rem)] sm:max-w-[min(75%,28rem)]">{bubble}</div>}
        </div>
    );
}
