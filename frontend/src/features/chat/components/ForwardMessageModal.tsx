import { useMemo, useRef, useState } from "react";
import { Button, Modal } from "@heroui/react";
import { CheckIcon, ForwardIcon, ImageIcon, SearchIcon, VideoIcon } from "lucide-react";
import { useChatViewerId } from "../hooks/useChatViewerId";
import { useForwardMessageMutation } from "../hooks/useForwardMessageMutation";
import { useUsersQuery } from "../hooks/useUsersQuery";
import { getInitials } from "../lib/chatViewModels";
import { getMessageApiError } from "../lib/messageApiError";

const MAX_FORWARD_RECIPIENTS = 10;

export interface ForwardMessageTarget {
    messageId: string;
    text: string;
    mediaKind?: "image" | "video";
}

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
    const usersQuery = useUsersQuery();
    const [search, setSearch] = useState("");
    const [selectedIds, setSelectedIds] = useState<string[]>([]);
    const [failedForSelection, setFailedForSelection] = useState(false);
    const requestIdRef = useRef<string | null>(null);

    const filteredUsers = useMemo(() => {
        const query = search.trim().toLowerCase();
        const users = (usersQuery.data ?? []).filter((user) => user._id !== viewerId);
        if (!query) return users;
        return users.filter((user) =>
            user.fullName.toLowerCase().includes(query) || user.email.toLowerCase().includes(query));
    }, [usersQuery.data, viewerId, search]);

    const toggleRecipient = (id: string) => {
        if (isPending) return;
        requestIdRef.current = null;
        setFailedForSelection(false);
        setSelectedIds((prev) => {
            if (prev.includes(id)) return prev.filter((item) => item !== id);
            if (prev.length >= MAX_FORWARD_RECIPIENTS) return prev;
            return [...prev, id];
        });
    };

    const handleSend = () => {
        if (!viewerId || selectedIds.length === 0 || isPending) return;
        const forwardRequestId = (requestIdRef.current ??= crypto.randomUUID());
        onSubmit(
            selectedIds,
            forwardRequestId,
            () => {
                requestIdRef.current = null;
                setFailedForSelection(false);
                onClose();
            },
            (shouldClose) => {
                if (shouldClose) {
                    requestIdRef.current = null;
                    setFailedForSelection(false);
                    onClose();
                } else {
                    setFailedForSelection(true);
                }
            },
        );
    };

    const atLimit = selectedIds.length >= MAX_FORWARD_RECIPIENTS;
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
                        value={search}
                        onChange={(event) => setSearch(event.target.value)}
                        placeholder="Search users"
                        aria-label="Search recipients"
                        disabled={isPending}
                        className="w-full rounded-xl border border-border bg-surface py-2 pl-9 pr-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    />
                </div>
                <div className="flex items-center justify-between text-xs text-muted">
                    <span>{selectedIds.length} / {MAX_FORWARD_RECIPIENTS} selected</span>
                    {atLimit && <span>Maximum 10 recipients</span>}
                </div>
                <div className="max-h-64 overflow-y-auto overscroll-contain rounded-xl border border-border">
                    {usersQuery.isPending ? (
                        <p className="p-4 text-center text-sm text-muted">Loading users...</p>
                    ) : usersQuery.isError ? (
                        <div className="space-y-1 p-4 text-center text-sm text-muted">
                            <p>Could not load users.</p>
                            <button
                                type="button"
                                onClick={() => { void usersQuery.refetch(); }}
                                className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-accent"
                            >
                                Retry
                            </button>
                        </div>
                    ) : filteredUsers.length === 0 ? (
                        <p className="p-4 text-center text-sm text-muted">No matching users</p>
                    ) : (
                        <ul className="divide-y divide-border">
                            {filteredUsers.map((user) => {
                                const isSelected = selectedIds.includes(user._id);
                                const isDisabled = isPending || (!isSelected && atLimit);
                                return (
                                    <li key={user._id}>
                                        <button
                                            type="button"
                                            role="checkbox"
                                            aria-checked={isSelected}
                                            disabled={isDisabled}
                                            onClick={() => toggleRecipient(user._id)}
                                            className="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 focus-visible:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
                                        >
                                            {user.profilePic ? (
                                                <img
                                                    src={user.profilePic}
                                                    alt=""
                                                    className="size-8 shrink-0 rounded-full object-cover"
                                                />
                                            ) : (
                                                <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent">
                                                    {getInitials(user.fullName)}
                                                </span>
                                            )}
                                            <span className="min-w-0 flex-1">
                                                <span className="block truncate font-medium text-foreground">{user.fullName}</span>
                                                <span className="block truncate text-xs text-muted">{user.email}</span>
                                            </span>
                                            <span
                                                aria-hidden
                                                className={`flex size-5 shrink-0 items-center justify-center rounded-md border ${
                                                    isSelected
                                                        ? "border-accent bg-accent text-accent-foreground"
                                                        : "border-border bg-background"
                                                }`}
                                            >
                                                {isSelected && <CheckIcon className="size-3.5" />}
                                            </span>
                                        </button>
                                    </li>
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
                    isDisabled={isPending || !viewerId || selectedIds.length === 0}
                    onPress={handleSend}
                >
                    {isPending
                        ? "Forwarding..."
                        : failedForSelection
                            ? "Retry"
                            : selectedIds.length > 0
                                ? `Forward (${selectedIds.length})`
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
