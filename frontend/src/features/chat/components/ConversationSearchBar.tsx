import { Fragment, useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ChevronDownIcon, ChevronUpIcon, ImageIcon, SearchIcon, VideoIcon, XIcon } from "lucide-react";
import { formatConversationTime } from "@/shared/lib/date";
import { flattenSearchPages, useMessageSearchQuery } from "../hooks/useMessageSearchQuery";
import { getMessageApiError } from "../lib/messageApiError";
import type { SearchMatch } from "../types";

const MAX_SNIPPET_LENGTH = 140;

function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function renderHighlightedSnippet(text: string, query: string) {
    if (!query) return text;
    const lowerText = text.toLowerCase();
    const lowerQuery = query.toLowerCase();
    const firstIndex = lowerText.indexOf(lowerQuery);

    let snippet = text;
    if (text.length > MAX_SNIPPET_LENGTH && firstIndex !== -1) {
        const start = Math.max(0, firstIndex - 40);
        const end = Math.min(text.length, firstIndex + query.length + 100);
        snippet = `${start > 0 ? "…" : ""}${text.slice(start, end)}${end < text.length ? "…" : ""}`;
    } else if (text.length > MAX_SNIPPET_LENGTH) {
        snippet = `${text.slice(0, MAX_SNIPPET_LENGTH)}…`;
    }

    const pattern = new RegExp(`(${escapeRegex(query)})`, "gi");
    const parts = snippet.split(pattern);
    return parts.map((part, index) =>
        index % 2 === 1 ? (
            <mark key={index} className="rounded bg-accent/25 px-0.5 text-foreground">
                {part}
            </mark>
        ) : (
            <Fragment key={index}>{part}</Fragment>
        ),
    );
}

export function ConversationSearchBar({
    peerUserId,
    peerName,
    viewerId,
    onJump,
    onClose,
}: {
    peerUserId: string;
    peerName: string;
    viewerId?: string;
    onJump: (messageId: string) => void;
    onClose: () => void;
}) {
    const queryClient = useQueryClient();
    const inputRef = useRef<HTMLInputElement>(null);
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
        inputRef.current?.focus();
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

    const errorMessage = search.isError
        ? getMessageApiError(search.error, "Unable to search messages").message
        : null;

    return (
        <div
            role="search"
            aria-label="Search in conversation"
            onKeyDown={(event) => {
                if (event.key === "Escape") {
                    event.preventDefault();
                    event.stopPropagation();
                    onClose();
                }
            }}
            className="shrink-0 border-b border-border bg-surface/60 px-2.5 py-2 sm:px-4"
        >
            <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="relative min-w-0 flex-1">
                    <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                    <input
                        ref={inputRef}
                        type="search"
                        value={rawQuery}
                        onChange={(event) => setRawQuery(event.target.value)}
                        onKeyDown={(event) => {
                            if (event.key === "Enter" && !isDebouncing && matches.length > 0) {
                                event.preventDefault();
                                if (event.shiftKey) handlePrev();
                                else if (selection.query !== debouncedQuery) selectAndJump(0, matches[0]);
                                else handleNext();
                            }
                        }}
                        placeholder="Search messages"
                        aria-label="Search messages in conversation"
                        className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    />
                </div>
                {counterLabel && (
                    <span className="shrink-0 text-xs tabular-nums text-muted" aria-live="polite">
                        {counterLabel}
                    </span>
                )}
                <button
                    type="button"
                    aria-label="Previous match"
                    disabled={isDebouncing || matches.length === 0 || activeIndex <= 0}
                    onClick={handlePrev}
                    className="shrink-0 cursor-pointer rounded-full p-1.5 text-muted hover:bg-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                >
                    <ChevronUpIcon className="size-4" aria-hidden />
                </button>
                <button
                    type="button"
                    aria-label="Next match"
                    disabled={isDebouncing || matches.length === 0 || (activeIndex >= matches.length - 1 && !search.hasNextPage) || search.isFetchingNextPage}
                    onClick={handleNext}
                    className="shrink-0 cursor-pointer rounded-full p-1.5 text-muted hover:bg-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                >
                    <ChevronDownIcon className="size-4" aria-hidden />
                </button>
                <button
                    type="button"
                    aria-label="Close search"
                    onClick={onClose}
                    className="shrink-0 cursor-pointer rounded-full p-1.5 text-muted hover:bg-surface hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                >
                    <XIcon className="size-4" aria-hidden />
                </button>
            </div>

            {isTooLong ? (
                <p role="alert" className="mt-2 text-xs text-danger">
                    Search query must be 100 characters or fewer.
                </p>
            ) : trimmed ? (
                <div className="mt-2 max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-border bg-background">
                    {isDebouncing || search.isPending ? (
                        <p role="status" className="p-3 text-center text-xs text-muted">
                            Searching...
                        </p>
                    ) : matches.length === 0 && errorMessage ? (
                        <div role="alert" className="space-y-1 p-3 text-center text-xs text-muted">
                            <p>{errorMessage}</p>
                            <button
                                type="button"
                                onClick={() => { void search.refetch(); }}
                                className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-accent"
                            >
                                Retry
                            </button>
                        </div>
                    ) : matches.length === 0 ? (
                        <p role="status" className="p-3 text-center text-xs text-muted">
                            No matches found
                        </p>
                    ) : (
                        <>
                            <ul className="divide-y divide-border">
                                {matches.map((match, index) => {
                                    const isActive = index === activeIndex;
                                    const author = match.senderId === viewerId ? "You" : peerName;
                                    return (
                                        <li key={match._id}>
                                            <button
                                                type="button"
                                                aria-current={isActive ? "true" : undefined}
                                                onClick={() => selectAndJump(index, match)}
                                                className={`flex w-full cursor-pointer flex-col gap-0.5 px-3 py-2 text-left text-xs transition-colors hover:bg-surface focus-visible:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent ${
                                                    isActive ? "bg-accent/10" : ""
                                                }`}
                                            >
                                                <span className="flex items-center justify-between gap-2">
                                                    <span className="truncate font-semibold text-foreground">{author}</span>
                                                    <span className="shrink-0 tabular-nums text-muted">
                                                        {formatConversationTime(match.createdAt)}
                                                    </span>
                                                </span>
                                                <span className="flex min-w-0 items-center gap-1.5 text-muted">
                                                    {match.image && <ImageIcon className="size-3.5 shrink-0" aria-hidden />}
                                                    {match.video && <VideoIcon className="size-3.5 shrink-0" aria-hidden />}
                                                    <span className="min-w-0 truncate">
                                                        {renderHighlightedSnippet(match.text ?? "", debouncedQuery)}
                                                    </span>
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                            {search.isFetchNextPageError && errorMessage ? (
                                <div role="alert" className="space-y-1 border-t border-border p-2 text-center text-xs text-muted">
                                    <p>{errorMessage}</p>
                                    <button
                                        type="button"
                                        onClick={() => { void search.fetchNextPage(); }}
                                        className="cursor-pointer font-medium text-accent underline focus-visible:outline-2 focus-visible:outline-accent"
                                    >
                                        Retry
                                    </button>
                                </div>
                            ) : search.hasNextPage && (
                                <div className="border-t border-border p-2 text-center">
                                    <button
                                        type="button"
                                        disabled={search.isFetchingNextPage}
                                        onClick={() => { void search.fetchNextPage(); }}
                                        className="cursor-pointer text-xs font-medium text-accent underline disabled:cursor-wait disabled:opacity-60 focus-visible:outline-2 focus-visible:outline-accent"
                                    >
                                        {search.isFetchingNextPage ? "Loading more..." : "Load more matches"}
                                    </button>
                                </div>
                            )}
                        </>
                    )}
                </div>
            ) : null}
        </div>
    );
}

export default ConversationSearchBar;
