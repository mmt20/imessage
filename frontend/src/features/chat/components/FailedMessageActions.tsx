import { useChatViewerId } from "../hooks/useChatViewerId";
import { useSendMessageMutation } from "../hooks/useSendMessageMutation";
import type { UIMessage } from "../types";

interface FailedMessageActionsProps {
    message: UIMessage;
    peerUserId: string;
}

export function FailedMessageActions({ message, peerUserId }: FailedMessageActionsProps) {
    const viewerId = useChatViewerId();
    const { mutate, dismiss } = useSendMessageMutation();
    if (!viewerId || !message.clientId || !message.retryPayload) return null;
    const clientId = message.clientId;
    return (
        <div className="mt-2 space-y-1 text-xs">
            <p role="status">Failed to send. It may already have been delivered if the connection dropped.</p>
            <div className="flex gap-3">
                <button
                    type="button"
                    className="cursor-pointer underline focus-visible:outline-2 focus-visible:outline-offset-2"
                    onClick={() => mutate({ viewerId, peerUserId, clientId, isRetry: true, ...message.retryPayload })}
                >
                    Retry
                </button>
                <button
                    type="button"
                    className="cursor-pointer underline focus-visible:outline-2 focus-visible:outline-offset-2"
                    onClick={() => dismiss(viewerId, peerUserId, clientId)}
                >
                    Dismiss
                </button>
            </div>
        </div>
    );
}
