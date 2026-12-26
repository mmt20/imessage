import { useEffect, useLayoutEffect, useMemo, useRef, useState, type RefObject } from "react";
import { toast } from "react-hot-toast";
import type { DeleteMessageTarget } from "../components/DeleteMessageModal";
import type { ForwardMessageTarget } from "../components/ForwardMessageModal";
import { computeMessageGroups } from "../lib/messageGrouping";
import type { UIMessage } from "../types";
import { useHistoryScrollAnchor } from "./useHistoryScrollAnchor";
import { useMarkAsRead } from "./useMarkAsRead";

export interface UseMessageListControllerOptions {
    peerUserId: string | null;
    sendRevision: number;
    messages: UIMessage[];
    isLoading: boolean;
    error: unknown;
    isLoadingOlder: boolean;
    isNearBottom: boolean;
    scrollRef: RefObject<HTMLDivElement | null>;
    onLoadUntilMessage: (id: string, signal: AbortSignal) => Promise<boolean>;
}

export function useMessageListController({
    peerUserId,
    sendRevision,
    messages,
    isLoading,
    error,
    isLoadingOlder,
    isNearBottom,
    scrollRef,
    onLoadUntilMessage,
}: UseMessageListControllerOptions) {
    const navigation = useRef<AbortController | null>(null);
    const [target, setTarget] = useState<{ id: string } | null>(null);
    const [deleteTarget, setDeleteTarget] = useState<DeleteMessageTarget | null>(null);
    const [forwardTarget, setForwardTarget] = useState<ForwardMessageTarget | null>(null);
    const [lightboxTarget, setLightboxTarget] = useState<{ messageId: string; src: string } | null>(null);
    const [unread, setUnread] = useState<{ locked: boolean; id: string | null; sendRevision: number }>(
        () => ({ locked: false, id: null, sendRevision }),
    );

    if (unread.sendRevision !== sendRevision) {
        setUnread({ locked: true, id: null, sendRevision });
    } else if (!unread.locked && peerUserId && !isLoading && !error) {
        const first = messages.find((message) => message.kind === "confirmed" && message.role === "them" && !message.readAt);
        setUnread({ locked: true, id: first?.id ?? null, sendRevision });
    }

    const scrolledTarget = useRef<typeof target>(null);
    useEffect(() => () => navigation.current?.abort(), []);
    useLayoutEffect(() => {
        if (!target || scrolledTarget.current === target || !scrollRef.current) return;
        const container = scrollRef.current;
        const item = container.querySelector<HTMLElement>(`[data-history-message="${CSS.escape(target.id)}"]`);
        if (!item) return;
        const bounds = item.getBoundingClientRect();
        const viewport = container.getBoundingClientRect();
        container.scrollTop += bounds.top - viewport.top - (viewport.height - bounds.height) / 2;
        scrolledTarget.current = target;
    }, [target, messages, scrollRef]);

    useEffect(() => {
        if (!target) return;
        const timer = setTimeout(() => setTarget(null), 1800);
        return () => clearTimeout(timer);
    }, [target]);

    const navigateToMessage = async (id: string, unavailableMessage = "Original message is unavailable") => {
        navigation.current?.abort();
        const controller = new AbortController();
        navigation.current = controller;
        try {
            const found = await onLoadUntilMessage(id, controller.signal);
            if (controller.signal.aborted) return;
            if (found) setTarget({ id });
            else toast.error(unavailableMessage);
        } catch {
            if (!controller.signal.aborted) toast.error("Could not load the message");
        }
    };

    const confirmedById = useMemo(
        () => new Map(messages.filter((message) => message.kind === "confirmed").map((message) => [message.id, message])),
        [messages],
    );

    const groups = useMemo(() => computeMessageGroups(messages, unread.id), [messages, unread.id]);

    const lastReadId = useMemo(() => {
        for (let i = messages.length - 1; i >= 0; i -= 1) {
            const message = messages[i];
            if (message.kind === "confirmed" && message.role === "me" && message.readAt) return message.id;
        }
        return undefined;
    }, [messages]);

    const liveDeleteMessage = deleteTarget ? confirmedById.get(deleteTarget.messageId) : undefined;
    const activeDeleteTarget: DeleteMessageTarget | null = !deleteTarget || !liveDeleteMessage
        ? null
        : liveDeleteMessage.unsentAt
            ? { ...deleteTarget, canUnsend: false, unsent: true }
            : deleteTarget;

    const liveForwardMessage = forwardTarget ? confirmedById.get(forwardTarget.messageId) : undefined;
    const activeForwardTarget: ForwardMessageTarget | null = !forwardTarget || !liveForwardMessage || liveForwardMessage.unsentAt
        ? null
        : { ...forwardTarget, text: liveForwardMessage.text };

    const activeLightboxSrc = lightboxTarget && confirmedById.get(lightboxTarget.messageId)?.imageUrl
        ? lightboxTarget.src
        : null;

    useMarkAsRead(peerUserId, isNearBottom, messages);
    const { captureAnchor, updateAnchorOnScroll } = useHistoryScrollAnchor(scrollRef, peerUserId, messages, isLoadingOlder);

    return {
        unreadId: unread.id,
        highlightedId: target?.id ?? null,
        confirmedById,
        groups,
        lastReadId,
        activeDeleteTarget,
        setDeleteTarget,
        clearDeleteTarget: () => setDeleteTarget(null),
        expireUnsendOption: () => setDeleteTarget((current) => (current ? { ...current, canUnsend: false } : null)),
        activeForwardTarget,
        setForwardTarget,
        clearForwardTarget: () => setForwardTarget(null),
        activeLightboxSrc,
        openLightbox: (messageId: string, src: string) => setLightboxTarget({ messageId, src }),
        closeLightboxTarget: () => setLightboxTarget(null),
        navigateToMessage,
        captureAnchor,
        updateAnchorOnScroll,
    };
}
