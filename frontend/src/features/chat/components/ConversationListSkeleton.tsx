export function ConversationListSkeleton() {
    return (
        <div role="status" aria-label="Loading conversations" className="motion-safe:animate-pulse">
            {Array.from({ length: 5 }, (_, index) => (
                <div key={index} className="flex items-center gap-3 border-b border-border px-3 py-2.5" aria-hidden>
                    <div className="size-12 shrink-0 rounded-full bg-border/60" />
                    <div className="h-4 w-2/3 rounded-md bg-border/60" />
                </div>
            ))}
        </div>
    );
}
