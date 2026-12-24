export function TypingIndicatorBubble({ peerName }: { peerName: string }) {
    return (
        <div role="status" aria-label={`${peerName} is typing`} className="flex w-full justify-start py-1">
            <div aria-hidden="true" className="flex items-center gap-1 rounded-2xl rounded-bl-md bg-surface px-4 py-3">
                {[0, 1, 2].map((dot) => (
                    <span key={dot} className="size-2 rounded-full bg-muted motion-safe:animate-bounce"
                        style={{ animationDelay: `${dot * 150}ms` }} />
                ))}
            </div>
        </div>
    );
}
