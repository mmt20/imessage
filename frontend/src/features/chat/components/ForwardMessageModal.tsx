import { Button, Modal } from "@heroui/react";
import { ForwardIcon, ImageIcon, SearchIcon, VideoIcon } from "lucide-react";
import { useChatViewerId } from "../hooks/useChatViewerId";
import {
    MAX_FORWARD_RECIPIENTS,
    useForwardMessageModal,
    type ForwardMessageTarget,
} from "../hooks/useForwardMessageModal";
import { useForwardMessageMutation } from "../hooks/useForwardMessageMutation";
import { getMessageApiError } from "../lib/messageApiError";
import { ForwardRecipientRow } from "./ForwardRecipientRow";

export type { ForwardMessageTarget };

function ForwardMessageDialogContent({
    target,
    viewerId,
    isPending,
    onSubmit,
    onClose,
}: {
    target: ForwardMessageTarget;
    viewerId?: string;
    isPending: boolean;
    onSubmit: (recipientIds: string[], forwardRequestId: string, onReset: () => void, onFailure: (shouldClose: boolean) => void) => void;
    onClose: () => void;
}) {
    const modal = useForwardMessageModal({ viewerId, isPending, onSubmit, onClose });
    const trimmedText = target.text.trim();

    return (
        <>
            <Modal.Header>
                <Modal.Heading className="flex items-center gap-2 text-base font-semibold">
                    <ForwardIcon className="size-4 text-accent" aria-hidden />
                    Forward message
                </Modal.Heading>
            </Modal.Header>
            <Modal.Body className="flex flex-col gap-3">
                <div className="flex items-center gap-2 rounded-xl border border-border bg-surface/60 px-3 py-2 text-sm">
                    {target.mediaKind === "image" && <ImageIcon className="size-4 shrink-0 text-muted" aria-hidden />}
                    {target.mediaKind === "video" && <VideoIcon className="size-4 shrink-0 text-muted" aria-hidden />}
                    <span className="min-w-0 truncate text-muted">
                        {trimmedText || (target.mediaKind === "image" ? "Photo" : target.mediaKind === "video" ? "Video" : "Message")}
                    </span>
                </div>
                <div className="relative">
                    <SearchIcon className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                    <input
                        type="search"
                        value={modal.search}
                        onChange={(event) => modal.setSearch(event.target.value)}
                        placeholder="Search users"
                        aria-label="Search recipients"
                        disabled={isPending}
                        className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    />
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                    <span>{modal.selectedIds.length} / {MAX_FORWARD_RECIPIENTS} selected</span>
                    {modal.atLimit && <span>Maximum 10 recipients</span>}
                </div>
                <div className="max-h-64 overflow-y-auto overscroll-contain rounded-xl border border-border">
                    {modal.usersQuery.isPending ? (
                        <p className="p-4 text-center text-sm text-muted">Loading users...</p>
                    ) : modal.usersQuery.isError ? (
                        <div className="space-y-1 p-4 text-center text-sm text-muted">
                            <p>Could not load users.</p>
                            <button
                                type="button"
                                onClick={() => { void modal.usersQuery.refetch(); }}
                                className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-accent"
                            >
                                Retry
                            </button>
                        </div>
                    ) : modal.filteredUsers.length === 0 ? (
                        <p className="p-4 text-center text-sm text-muted">No matching users</p>
                    ) : (
                        <ul className="divide-y divide-border">
                            {modal.filteredUsers.map((user) => {
                                const isSelected = modal.selectedIds.includes(user._id);
                                return (
                                    <ForwardRecipientRow
                                        key={user._id}
                                        user={user}
                                        isSelected={isSelected}
                                        isDisabled={isPending || (!isSelected && modal.atLimit)}
                                        onToggle={modal.toggleRecipient}
                                    />
                                );
                            })}
                        </ul>
                    )}
                </div>
            </Modal.Body>
            <Modal.Footer className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <Button variant="ghost" isDisabled={isPending} onPress={onClose}>
                    Cancel
                </Button>
                <Button
                    variant="primary"
                    isDisabled={isPending || !viewerId || modal.selectedIds.length === 0}
                    onPress={modal.handleSend}
                >
                    {isPending
                        ? "Forwarding..."
                        : modal.failedForSelection
                            ? "Retry"
                            : modal.selectedIds.length > 0
                                ? `Forward (${modal.selectedIds.length})`
                                : "Forward"}
                </Button>
            </Modal.Footer>
        </>
    );
}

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
