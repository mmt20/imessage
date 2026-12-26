import { useEffect, useRef } from "react";
import { ChevronDownIcon, ChevronUpIcon, ImageIcon, SearchIcon, VideoIcon, XIcon } from "lucide-react";
import { formatConversationTime } from "@/shared/lib/date";
import { useConversationSearch } from "../hooks/useConversationSearch";
import { SearchHighlightText } from "./SearchHighlightText";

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
    const inputRef = useRef<HTMLInputElement>(null);
    const search = useConversationSearch({ peerUserId, viewerId, onJump, onClose });
    useEffect(() => {
        inputRef.current?.focus();
    }, []);
    const iconButtonClass = "shrink-0 cursor-pointer rounded-full p-1.5 text-muted hover:bg-surface hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent";

    return (
        <div
            role="search"
            aria-label="Search in conversation"
            onKeyDown={search.handleContainerKeyDown}
            className="shrink-0 border-b border-border bg-surface/60 px-2.5 py-2 sm:px-4"
        >
            <div className="flex items-center gap-1.5 sm:gap-2">
                <div className="relative min-w-0 flex-1">
                    <SearchIcon className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted" aria-hidden />
                    <input
                        ref={inputRef}
                        type="search"
                        value={search.rawQuery}
                        onChange={(event) => search.setRawQuery(event.target.value)}
                        onKeyDown={search.handleInputKeyDown}
                        placeholder="Search messages"
                        aria-label="Search messages in conversation"
                        className="w-full rounded-lg border border-border bg-background py-1.5 pl-8 pr-3 text-sm text-foreground placeholder:text-muted focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-accent"
                    />
                </div>
                {search.counterLabel && (
                    <span className="shrink-0 text-xs tabular-nums text-muted" aria-live="polite">
                        {search.counterLabel}
                    </span>
                )}
                <button
                    type="button"
                    aria-label="Previous match"
                    disabled={search.isDebouncing || search.matches.length === 0 || search.activeIndex <= 0}
                    onClick={search.handlePrev}
                    className={iconButtonClass}
                >
                    <ChevronUpIcon className="size-4" aria-hidden />
                </button>
                <button
                    type="button"
                    aria-label="Next match"
                    disabled={
                        search.isDebouncing ||
                        search.matches.length === 0 ||
                        (search.activeIndex >= search.matches.length - 1 && !search.hasNextPage) ||
                        search.isFetchingNextPage
                    }
                    onClick={search.handleNext}
                    className={iconButtonClass}
                >
                    <ChevronDownIcon className="size-4" aria-hidden />
                </button>
                <button type="button" aria-label="Close search" onClick={onClose} className={iconButtonClass}>
                    <XIcon className="size-4" aria-hidden />
                </button>
            </div>

            {search.isTooLong ? (
                <p role="alert" className="mt-2 text-xs text-danger">
                    Search query must be 100 characters or fewer.
                </p>
            ) : search.trimmed ? (
                <div className="mt-2 max-h-56 overflow-y-auto overscroll-contain rounded-lg border border-border bg-background">
                    {search.isDebouncing || search.isPending ? (
                        <p role="status" className="p-3 text-center text-xs text-muted">Searching...</p>
                    ) : search.matches.length === 0 && search.errorMessage ? (
                        <div role="alert" className="space-y-1 p-3 text-center text-xs text-muted">
                            <p>{search.errorMessage}</p>
                            <button
                                type="button"
                                onClick={() => { void search.refetch(); }}
                                className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-accent"
                            >
                                Retry
                            </button>
                        </div>
                    ) : search.matches.length === 0 ? (
                        <p role="status" className="p-3 text-center text-xs text-muted">No matches found</p>
                    ) : (
                        <>
                            <ul className="divide-y divide-border">
                                {search.matches.map((match, index) => {
                                    const isActive = index === search.activeIndex;
                                    const author = match.senderId === viewerId ? "You" : peerName;
                                    return (
                                        <li key={match._id}>
                                            <button
                                                type="button"
                                                aria-current={isActive ? "true" : undefined}
                                                onClick={() => search.selectAndJump(index, match)}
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
                                                        <SearchHighlightText text={match.text ?? ""} query={search.debouncedQuery} />
                                                    </span>
                                                </span>
                                            </button>
                                        </li>
                                    );
                                })}
                            </ul>
                            {search.isFetchNextPageError && search.errorMessage ? (
                                <div role="alert" className="space-y-1 border-t border-border p-2 text-center text-xs text-muted">
                                    <p>{search.errorMessage}</p>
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
