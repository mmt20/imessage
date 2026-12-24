export function MessageListSkeleton() {
    return (
        <div role="status" aria-label="Loading messages" className="flex flex-col gap-3 p-4 motion-safe:animate-pulse">
            {[0, 1, 2, 3].map((index) => (
                <div
                    key={index}
                    aria-hidden
                    className={`h-12 rounded-2xl bg-border/60 ${index % 2 ? "w-1/2 self-end" : "w-2/3 self-start"}`}
                />
            ))}
        </div>
    );
}
