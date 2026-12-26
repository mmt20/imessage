import { Button, Modal } from "@heroui/react";
import { useChatViewerId } from "../hooks/useChatViewerId";
import { useDeleteMessageForMeMutation, useUnsendMessageMutation } from "../hooks/useMessageDeleteMutations";
import { getMessageApiError } from "../lib/messageApiError";

export interface DeleteMessageTarget {
    messageId: string;
    canUnsend: boolean;
    unsent: boolean;
}

export function DeleteMessageModal({ target, onClose, onExpireUnsend }: {
    target: DeleteMessageTarget | null;
    onClose: () => void;
    onExpireUnsend?: () => void;
}) {
    const viewerId = useChatViewerId();
    const unsend = useUnsendMessageMutation();
    const deleteForMe = useDeleteMessageForMeMutation();
    const isPending = unsend.isPending || deleteForMe.isPending;

    const handleDeleteForMe = () => {
        if (!target || !viewerId || isPending) return;
        deleteForMe.mutate({ viewerId, messageId: target.messageId }, { onSuccess: onClose });
    };

    const handleUnsend = () => {
        if (!target || !viewerId || isPending) return;
        unsend.mutate({ viewerId, messageId: target.messageId }, {
            onSuccess: onClose,
            onError: (error) => {
                if (getMessageApiError(error, "").code === "WINDOW_EXPIRED") {
                    if (onExpireUnsend) onExpireUnsend();
                    else onClose();
                }
            },
        });
    };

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
                    <Modal.Header>
                        <Modal.Heading className="text-base font-semibold">Delete message?</Modal.Heading>
                    </Modal.Header>
                    <Modal.Body className="text-sm text-muted">
                        {target?.canUnsend
                            ? "You can unsend this message for everyone, or delete it only from your view."
                            : target?.unsent
                                ? "Remove this unsent notice from your view?"
                                : "This message will be removed from your view. The other person will still be able to see it."}
                    </Modal.Body>
                    <Modal.Footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                        <Button variant="ghost" isDisabled={isPending} onPress={onClose}>
                            Cancel
                        </Button>
                        <Button
                            variant={target?.canUnsend ? "secondary" : "danger"}
                            isDisabled={isPending || !viewerId}
                            onPress={handleDeleteForMe}
                        >
                            {deleteForMe.isPending ? "Deleting..." : "Delete for me"}
                        </Button>
                        {target?.canUnsend && (
                            <Button
                                variant="danger"
                                isDisabled={isPending || !viewerId}
                                onPress={handleUnsend}
                            >
                                {unsend.isPending ? "Unsending..." : "Unsend for everyone"}
                            </Button>
                        )}
                    </Modal.Footer>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
}

export default DeleteMessageModal;
