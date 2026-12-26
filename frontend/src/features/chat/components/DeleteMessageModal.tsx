import { Button, Modal } from "@heroui/react";
import { useDeleteMessageModal, type DeleteMessageTarget } from "../hooks/useDeleteMessageModal";

export type { DeleteMessageTarget };

export function DeleteMessageModal({ target, onClose, onExpireUnsend }: {
    target: DeleteMessageTarget | null;
    onClose: () => void;
    onExpireUnsend?: () => void;
}) {
    const modal = useDeleteMessageModal({ target, onClose, onExpireUnsend });

    return (
        <Modal.Backdrop
            isOpen={Boolean(target)}
            onOpenChange={(open) => { if (!open && !modal.isPending) onClose(); }}
            isDismissable={!modal.isPending}
            isKeyboardDismissDisabled={modal.isPending}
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
                        <Button variant="ghost" isDisabled={modal.isPending} onPress={onClose}>
                            Cancel
                        </Button>
                        <Button
                            variant={target?.canUnsend ? "secondary" : "danger"}
                            isDisabled={!modal.canAct}
                            onPress={modal.handleDeleteForMe}
                        >
                            {modal.isDeleting ? "Deleting..." : "Delete for me"}
                        </Button>
                        {target?.canUnsend && (
                            <Button
                                variant="danger"
                                isDisabled={!modal.canAct}
                                onPress={modal.handleUnsend}
                            >
                                {modal.isUnsending ? "Unsending..." : "Unsend for everyone"}
                            </Button>
                        )}
                    </Modal.Footer>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
}

export default DeleteMessageModal;
