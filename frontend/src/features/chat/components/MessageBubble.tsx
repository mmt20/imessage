import { withTransform } from "@/shared/lib/imagekit";
import { MessageVideo } from "./MessageVideo";
import type { UIMessage } from "../types";
import { FailedMessageActions } from "./FailedMessageActions";
import { ReactionControls } from "./ReactionControls";
import { ImageLightbox } from "./ImageLightbox";
import { getPreviewUrl } from "../lib/objectUrlRegistry";
import { ReplyIcon } from "lucide-react";
import { ReplyQuote } from "./ReplyQuote";
import type { ReplyPreview } from "../types";
import type { MessageGroupMeta } from "../lib/messageGrouping";

const IMAGE_TRANSFORM = "q-80,w-640,f-auto";

export function MessageBubble({ message, group, peerUserId, peerName, viewerId, onReply, onNavigate }: {
    message: UIMessage; group: MessageGroupMeta; peerUserId: string; peerName: string; viewerId?: string;
    onReply: (reply: ReplyPreview) => void; onNavigate: (id: string) => void;
}) {
    const isOwnMessage = message.role === "me";
    const corners = isOwnMessage
        ? group.isFirstInGroup && group.isLastInGroup ? "rounded-br-md"
            : group.isFirstInGroup ? "rounded-br-sm"
            : group.isLastInGroup ? "rounded-tr-sm rounded-br-md" : "rounded-r-sm"
        : group.isFirstInGroup && group.isLastInGroup ? "rounded-bl-md"
            : group.isFirstInGroup ? "rounded-bl-sm"
            : group.isLastInGroup ? "rounded-tl-sm rounded-bl-md" : "rounded-l-sm";
    const showTime = group.isLastInGroup || Boolean(message.status);

    const bubble = (
            <div
                title={!showTime ? message.time : undefined}
                className={`min-w-0 rounded-2xl ${corners} px-3 py-2 text-[15px] leading-snug sm:px-3.5 ${message.status === "sending" ? "opacity-70" : ""} ${
                    isOwnMessage ? "bg-accent text-accent-foreground" : "bg-surface"
                }`}
            >
                {message.replyTo && <div className="mb-2">
                    <ReplyQuote reply={message.replyTo} viewerId={viewerId} peerName={peerName} onNavigate={onNavigate} />
                </div>}
                {message.imageUrl && message.kind === "confirmed" ? (
                    <ImageLightbox src={message.imageUrl} thumbnail={withTransform(message.imageUrl, IMAGE_TRANSFORM)}
                        clientId={message.clientId} previewUrl={message.clientId ? getPreviewUrl(message.clientId) : undefined} />
                ) : message.imageUrl ? (
                    <img
                        src={withTransform(message.imageUrl, IMAGE_TRANSFORM)}
                        alt=""
                        className="mb-1.5 max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl"
                    />
                ) : null}
                {message.videoUrl ? <MessageVideo src={message.videoUrl} /> : null}
                {message.text ? <p className="whitespace-pre-wrap wrap-break-word">{message.text}</p> : null}
                {showTime ? <p
                    className={`mt-1 text-[11px] tabular-nums ${
                        isOwnMessage ? "text-accent-foreground/75" : "text-muted"
                    }`}
                >
                    {message.status === "sending" ? "Sending..." : message.status === "failed" ? "Not sent" : message.time}
                </p> : <span className="sr-only">{message.time}</span>}
                {message.kind === "pending" && message.status === "failed" && (
                    <FailedMessageActions message={message} peerUserId={peerUserId} />
                )}
            </div>
    );
    return (
        <div className={`group flex w-full ${isOwnMessage ? "justify-end" : "justify-start"}`}>
            {message.kind === "confirmed" ? <div className={`flex max-w-full items-center gap-1 ${isOwnMessage ? "flex-row" : "flex-row-reverse"}`}>
                <button type="button" aria-label="Reply to message" onClick={() => {
                    if (message.senderId) onReply({
                        messageId: message.id, senderId: message.senderId, text: message.text,
                        mediaKind: message.imageUrl ? "image" : message.videoUrl ? "video" : undefined,
                    });
                }} className="flex size-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-muted hover:bg-surface hover:text-accent focus-visible:outline-2 focus-visible:outline-accent [@media(hover:hover)]:opacity-0 [@media(hover:hover)]:group-hover:opacity-100 group-focus-within:opacity-100">
                    <ReplyIcon className="size-4" aria-hidden="true" />
                </button>
                <ReactionControls messageId={message.id} viewerId={viewerId} reactions={message.reactions ?? []} own={isOwnMessage} hasMedia={Boolean(message.imageUrl || message.videoUrl)}>
                    {bubble}
                </ReactionControls>
            </div> : <div className="max-w-[min(90%,28rem)] sm:max-w-[min(75%,28rem)]">{bubble}</div>}
        </div>
    );
}
