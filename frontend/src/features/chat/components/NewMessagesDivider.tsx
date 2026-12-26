export function NewMessagesDivider() {
    return (
        <div className="my-3 flex items-center gap-2 text-xs font-medium text-accent">
            <span className="h-px flex-1 bg-accent/40" aria-hidden />
            New messages
            <span className="h-px flex-1 bg-accent/40" aria-hidden />
        </div>
    );
}
