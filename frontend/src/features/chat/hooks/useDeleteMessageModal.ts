import { getMessageApiError } from "../lib/messageApiError";
import { useChatViewerId } from "./useChatViewerId";
import { useDeleteMessageForMeMutation, useUnsendMessageMutation } from "./useMessageDeleteMutations";

export interface DeleteMessageTarget {
    messageId: string;
    canUnsend: boolean;
    unsent: boolean;
}

export function useDeleteMessageModal({
    target,
    onClose,
    onExpireUnsend,
}: {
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

    return {
        isPending,
        isDeleting: deleteForMe.isPending,
        isUnsending: unsend.isPending,
        canAct: Boolean(viewerId) && !isPending,
        handleDeleteForMe,
        handleUnsend,
    };
}
