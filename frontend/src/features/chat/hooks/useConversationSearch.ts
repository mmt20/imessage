import { useEffect, useRef, useState, type KeyboardEvent } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { getMessageApiError } from "../lib/messageApiError";
import type { SearchMatch } from "../types";
import { flattenSearchPages, useMessageSearchQuery } from "./useMessageSearchQuery";

export interface UseConversationSearchOptions {
    peerUserId: string;
    viewerId?: string;
    onJump: (messageId: string) => void;
    onClose: () => void;
}

export function useConversationSearch({
    peerUserId,
    viewerId,
    onJump,
    onClose,
}: UseConversationSearchOptions) {
    const queryClient = useQueryClient();
    const mountedRef = useRef(true);
    const [rawQuery, setRawQuery] = useState("");
    const [selection, setSelection] = useState<{ query: string; index: number }>({ query: "", index: 0 });
    const search = useMessageSearchQuery(peerUserId, rawQuery);
    const { debouncedQuery, matches } = search;
    const latestQueryRef = useRef(debouncedQuery);

    useEffect(() => {
        latestQueryRef.current = debouncedQuery;
    }, [debouncedQuery]);

    useEffect(() => {
        mountedRef.current = true;
        return () => {
            mountedRef.current = false;
        };
    }, []);

    const activeIndex = selection.query === debouncedQuery
        ? Math.min(selection.index, Math.max(0, matches.length - 1))
        : 0;

    const trimmed = rawQuery.trim();
    const isTooLong = trimmed.length > 100;
    const isDebouncing = Boolean(trimmed) && !isTooLong && trimmed !== debouncedQuery;
    const hasQuery = Boolean(debouncedQuery) && !isTooLong;
    const counterLabel = !isDebouncing && hasQuery && matches.length > 0
        ? `${activeIndex + 1} of ${matches.length}${search.hasNextPage ? "+" : ""}`
        : null;

    const selectAndJump = (index: number, match: SearchMatch) => {
        setSelection({ query: debouncedQuery, index });
        onJump(match._id);
    };

    const handlePrev = () => {
        if (isDebouncing || matches.length === 0) return;
        const nextIndex = Math.max(0, activeIndex - 1);
        selectAndJump(nextIndex, matches[nextIndex]);
    };

    const handleNext = () => {
        if (isDebouncing || matches.length === 0) return;
        if (activeIndex + 1 < matches.length) {
            const nextIndex = activeIndex + 1;
            selectAndJump(nextIndex, matches[nextIndex]);
            return;
        }
        if (search.hasNextPage && !search.isFetchingNextPage) {
            const queryAtClick = debouncedQuery;
            const seenIds = new Set(matches.map((match) => match._id));
            void search.fetchNextPage().then((result) => {
                if (!mountedRef.current || latestQueryRef.current !== queryAtClick || !viewerId) return;
                const allMatches = flattenSearchPages(queryClient, viewerId, result.data?.pages ?? [], queryAtClick);
                const firstNewIndex = allMatches.findIndex((match) => !seenIds.has(match._id));
                if (firstNewIndex !== -1) {
                    setSelection({ query: queryAtClick, index: firstNewIndex });
                    onJump(allMatches[firstNewIndex]._id);
                }
            });
        }
    };

    const handleInputKeyDown = (event: KeyboardEvent<HTMLInputElement>) => {
        if (event.key === "Enter" && !isDebouncing && matches.length > 0) {
            event.preventDefault();
            if (event.shiftKey) handlePrev();
            else if (selection.query !== debouncedQuery) selectAndJump(0, matches[0]);
            else handleNext();
        }
    };

    const handleContainerKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
        if (event.key === "Escape") {
            event.preventDefault();
            event.stopPropagation();
            onClose();
        }
    };

    const errorMessage = search.isError
        ? getMessageApiError(search.error, "Unable to search messages").message
        : null;

    return {
        rawQuery,
        setRawQuery,
        trimmed,
        debouncedQuery,
        matches,
        activeIndex,
        isTooLong,
        isDebouncing,
        counterLabel,
        errorMessage,
        isPending: search.isPending,
        hasNextPage: search.hasNextPage,
        isFetchingNextPage: search.isFetchingNextPage,
        isFetchNextPageError: search.isFetchNextPageError,
        refetch: search.refetch,
        fetchNextPage: search.fetchNextPage,
        selectAndJump,
        handlePrev,
        handleNext,
        handleInputKeyDown,
        handleContainerKeyDown,
    };
}
