import { Fragment } from "react";

const MAX_SNIPPET_LENGTH = 140;

function escapeRegex(value: string) {
    return value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

export function SearchHighlightText({ text, query }: { text: string; query: string }) {
    if (!query) return text;
    const firstIndex = text.toLowerCase().indexOf(query.toLowerCase());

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
    return (
        <>
            {parts.map((part, index) =>
                index % 2 === 1 ? (
                    <mark key={index} className="rounded bg-accent/25 px-0.5 text-foreground">
                        {part}
                    </mark>
                ) : (
                    <Fragment key={index}>{part}</Fragment>
                ),
            )}
        </>
    );
}
