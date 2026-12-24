export function JumpToBottomButton({ count, onClick }: { count: number; onClick: () => void }) {
    const label = count === 1 ? "1 new message" : `${count} new messages`;
    return (
        <button type="button" onClick={onClick}
            aria-label={count ? `${label}, jump to bottom` : "Jump to bottom"}
            className="absolute bottom-3 left-1/2 -translate-x-1/2 cursor-pointer rounded-full border border-border bg-background px-4 py-2 text-sm font-medium text-accent shadow-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            {count ? `${label} ↓` : "↓"}
        </button>
    );
}
