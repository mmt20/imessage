import { useInfiniteQuery, useQueryClient, type QueryClient } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { searchMessages, type SearchMessagesPage } from "../api/chatApi";
import { filterSearchMatches } from "../lib/messageMutationCache";
import type { SearchMatch } from "../types";
import { chatKeys } from "./queryKeys";
import { useChatViewerId } from "./useChatViewerId";

const SEARCH_DEBOUNCE_MS = 250;

export function flattenSearchPages(
    client: QueryClient,
    viewerId: string,
    pages: SearchMessagesPage[],
    query?: string,
): SearchMatch[] {
    const seen = new Set<string>();
    const deduped: SearchMatch[] = [];
    for (const page of pages) {
        for (const match of page.matches) {
            if (seen.has(match._id)) continue;
            seen.add(match._id);
            deduped.push(match);
        }
    }
    return filterSearchMatches(client, viewerId, deduped, query);
}

export function useMessageSearchQuery(peerUserId: string | null, rawQuery: string) {
    const viewerId = useChatViewerId();
    const client = useQueryClient();
    const trimmed = rawQuery.trim();
    const [settledQuery, setSettledQuery] = useState("");

    useEffect(() => {
        const timer = setTimeout(() => setSettledQuery(trimmed), trimmed ? SEARCH_DEBOUNCE_MS : 0);
        return () => clearTimeout(timer);
    }, [trimmed]);

    const debouncedQuery = trimmed ? settledQuery : "";
    const enabled = Boolean(viewerId && peerUserId && debouncedQuery.length >= 1 && debouncedQuery.length <= 100);

    const query = useInfiniteQuery({
        queryKey: chatKeys.search(viewerId ?? "", peerUserId ?? "", debouncedQuery),
        enabled,
        initialPageParam: undefined as string | undefined,
        getNextPageParam: (lastPage: SearchMessagesPage) => lastPage.nextCursor ?? undefined,
        staleTime: 30_000,
        queryFn: ({ pageParam, signal }) =>
            searchMessages(peerUserId!, debouncedQuery, { limit: 20, cursor: pageParam, signal }),
    });

    const matches = useMemo<SearchMatch[]>(() => {
        if (!enabled || !viewerId || !query.data) return [];
        return flattenSearchPages(client, viewerId, query.data.pages, debouncedQuery);
    }, [enabled, viewerId, client, query.data, debouncedQuery]);

    return { ...query, debouncedQuery, matches };
}
