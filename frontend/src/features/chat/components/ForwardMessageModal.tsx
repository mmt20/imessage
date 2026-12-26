import { Modal } from "@heroui/react";
import { useChatViewerId } from "../hooks/useChatViewerId";
import type { ForwardMessageTarget } from "../hooks/useForwardMessageModal";
import { useForwardMessageMutation } from "../hooks/useForwardMessageMutation";
import { getMessageApiError } from "../lib/messageApiError";
import { ForwardMessageDialogContent } from "./ForwardMessageDialogContent";

export type { ForwardMessageTarget };

export function ForwardMessageModal({ target, onClose }: {
    target: ForwardMessageTarget | null;
    onClose: () => void;
}) {
    const viewerId = useChatViewerId();
    const forward = useForwardMessageMutation();
    const isPending = forward.isPending;

    return (
        <Modal.Backdrop
            isOpen={Boolean(target)}
            onOpenChange={(open) => { if (!open && !isPending) onClose(); }}
            isDismissable={!isPending}
            isKeyboardDismissDisabled={isPending}
            variant="opaque"
            className="overscroll-contain"
        >
            <Modal.Container size="sm" placement="center">
                <Modal.Dialog className="bg-background text-foreground">
                    {target && (
                        <ForwardMessageDialogContent
                            key={target.messageId}
                            target={target}
                            viewerId={viewerId}
                            isPending={isPending}
                            onClose={onClose}
                            onSubmit={(recipientIds, forwardRequestId, onReset, onFailure) => {
                                if (!viewerId) return;
                                forward.mutate(
                                    { viewerId, messageId: target.messageId, recipientIds, forwardRequestId },
                                    {
                                        onSuccess: onReset,
                                        onError: (error) => {
                                            const code = getMessageApiError(error, "").code;
                                            onFailure(code === "MESSAGE_UNSENT" || code === "NOT_FOUND" || code === "FORBIDDEN");
                                        },
                                    },
                                );
                            }}
                        />
                    )}
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
}

export default ForwardMessageModal;
