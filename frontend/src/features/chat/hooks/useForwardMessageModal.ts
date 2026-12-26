import { useMemo, useRef, useState } from "react";
import { useUsersQuery } from "./useUsersQuery";

export const MAX_FORWARD_RECIPIENTS = 10;

export interface ForwardMessageTarget {
    messageId: string;
    text: string;
    mediaKind?: "image" | "video";
}

export interface UseForwardMessageModalOptions {
    viewerId?: string;
    isPending: boolean;
    onSubmit: (
        recipientIds: string[],
        forwardRequestId: string,
        onReset: () => void,
        onFailure: (shouldClose: boolean) => void,
    ) => void;
    onClose: () => void;
}

export function useForwardMessageModal({
    viewerId,
    isPending,
    onSubmit,
    onClose,
}: UseForwardMessageModalOptions) {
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

    return {
        usersQuery,
        search,
        setSearch,
        selectedIds,
        filteredUsers,
        atLimit: selectedIds.length >= MAX_FORWARD_RECIPIENTS,
        failedForSelection,
        toggleRecipient,
        handleSend,
    };
}
