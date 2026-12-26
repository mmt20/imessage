import { ForwardIcon } from "lucide-react";
import { withTransform } from "@/shared/lib/imagekit";
import { getBubbleCornerClass, getEditDeadline } from "../lib/messageBubbleMeta";
import type { MessageGroupMeta } from "../lib/messageGrouping";
import { getPreviewUrl } from "../lib/objectUrlRegistry";
import type { EditingTarget } from "../store/useChatUIStore";
import type { ReplyPreview, UIMessage } from "../types";
import type { DeleteMessageTarget } from "./DeleteMessageModal";
import { FailedMessageActions } from "./FailedMessageActions";
import { MessageActionsMenu } from "./MessageActionsMenu";
import { MessageBubbleTimestamp } from "./MessageBubbleTimestamp";
import { MessageImageThumbnail } from "./MessageImageThumbnail";
import { MessageVideo } from "./MessageVideo";
import { ReactionControls } from "./ReactionControls";
import { ReplyQuote } from "./ReplyQuote";

const IMAGE_TRANSFORM = "q-80,w-640,f-auto";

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
    const corners = getBubbleCornerClass(isOwnMessage, group);
    const unsent = Boolean(message.unsentAt);
    const isEdited = Boolean(message.editedAt && !unsent);
    const showPinned = Boolean(isPinned && !unsent);
    const showTime = group.isLastInGroup || Boolean(message.status) || isEdited || showPinned;
    const editDeadline = getEditDeadline(message, isOwnMessage);

    const bubble = (
        <div
            title={!showTime ? message.time : undefined}
            className={`min-w-0 rounded-2xl ${corners} px-3 py-2 text-[15px] leading-snug sm:px-3.5 ${message.status === "sending" ? "opacity-70" : ""} ${
                unsent ? "border border-border bg-surface/60 text-muted" :
                    isOwnMessage ? "bg-accent text-accent-foreground" : "bg-surface"
            }`}
        >
            {unsent ? (
                <p className="italic text-muted">{isOwnMessage ? "You unsent a message" : "This message was unsent"}</p>
            ) : (
                <>
                    {message.isForwarded && (
                        <p className={`mb-1 flex items-center gap-1 text-[11px] italic ${isOwnMessage ? "text-accent-foreground/80" : "text-muted"}`}>
                            <ForwardIcon className="size-3 shrink-0" aria-hidden />
                            Forwarded
                        </p>
                    )}
                    {message.replyTo && (
                        <div className="mb-2">
                            <ReplyQuote reply={message.replyTo} viewerId={viewerId} peerName={peerName} onNavigate={onNavigate} />
                        </div>
                    )}
                    {message.imageUrl && message.kind === "confirmed" ? (
                        <MessageImageThumbnail
                            src={message.imageUrl}
                            thumbnail={withTransform(message.imageUrl, IMAGE_TRANSFORM)}
                            clientId={message.clientId}
                            previewUrl={message.clientId ? getPreviewUrl(message.clientId) : undefined}
                            onOpen={onOpenImage}
                        />
                    ) : message.imageUrl ? (
                        <img
                            src={withTransform(message.imageUrl, IMAGE_TRANSFORM)}
                            alt=""
                            className="mb-1.5 max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl"
                        />
                    ) : null}
                    {message.videoUrl ? <MessageVideo src={message.videoUrl} /> : null}
                    {message.text ? <p className="whitespace-pre-wrap wrap-break-word">{message.text}</p> : null}
                </>
            )}
            <MessageBubbleTimestamp
                showTime={showTime}
                isOwnMessage={isOwnMessage}
                unsent={unsent}
                status={message.status}
                showPinned={showPinned}
                editedAt={message.editedAt}
                time={message.time}
            />
            {message.kind === "pending" && message.status === "failed" && (
                <FailedMessageActions message={message} peerUserId={peerUserId} />
            )}
        </div>
    );

    return (
        <div className={`group flex w-full ${isOwnMessage ? "justify-end" : "justify-start"}`}>
            {message.kind === "confirmed" && !unsent ? (
                <div className={`flex max-w-full items-center gap-1 ${isOwnMessage ? "flex-row" : "flex-row-reverse"}`}>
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
                                messageId: message.id,
                                senderId: message.senderId,
                                text: message.text,
                                mediaKind: message.imageUrl ? "image" : message.videoUrl ? "video" : undefined,
                            });
                        }}
                    />
                    <ReactionControls
                        messageId={message.id}
                        viewerId={viewerId}
                        reactions={message.reactions ?? []}
                        own={isOwnMessage}
                        hasMedia={Boolean(message.imageUrl || message.videoUrl)}
                    >
                        {bubble}
                    </ReactionControls>
                </div>
            ) : message.kind === "confirmed" && unsent ? (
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
            ) : (
                <div className="max-w-[min(90%,28rem)] sm:max-w-[min(75%,28rem)]">{bubble}</div>
            )}
        </div>
    );
}
