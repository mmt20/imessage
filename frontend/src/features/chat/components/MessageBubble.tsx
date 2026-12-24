import { withTransform } from "@/shared/lib/imagekit";
import { MessageVideo } from "./MessageVideo";
import type { UIMessage } from "../types";
import { FailedMessageActions } from "./FailedMessageActions";

const IMAGE_TRANSFORM = "q-80,w-640,f-auto";

export function MessageBubble({ message, peerUserId }: { message: UIMessage; peerUserId: string }) {
    const isOwnMessage = message.role === "me";

    return (
        <div className={`flex w-full ${isOwnMessage ? "justify-end" : "justify-start"}`}>
            <div
                className={`max-w-[min(90%,28rem)] rounded-2xl px-3 py-2 text-[15px] leading-snug sm:max-w-[min(75%,28rem)] sm:px-3.5 ${message.status === "sending" ? "opacity-70" : ""} ${
                    isOwnMessage ? "rounded-br-md bg-accent text-accent-foreground" : "rounded-bl-md bg-surface"
                }`}
            >
                {message.imageUrl ? (
                    <img
                        src={withTransform(message.imageUrl, IMAGE_TRANSFORM)}
                        alt=""
                        className="mb-1.5 max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl"
                    />
                ) : null}
                {message.videoUrl ? <MessageVideo src={message.videoUrl} /> : null}
                {message.text ? <p className="whitespace-pre-wrap wrap-break-word">{message.text}</p> : null}
                <p
                    className={`mt-1 text-[11px] tabular-nums ${
                        isOwnMessage ? "text-accent-foreground/75" : "text-muted"
                    }`}
                >
                    {message.status === "sending" ? "Sending..." : message.status === "failed" ? "Not sent" : message.time}
                </p>
                {message.kind === "pending" && message.status === "failed" && (
                    <FailedMessageActions message={message} peerUserId={peerUserId} />
                )}
            </div>
        </div>
    );
}
