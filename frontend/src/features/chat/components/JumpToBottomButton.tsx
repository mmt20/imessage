import { ArrowDownIcon } from "lucide-react";

export function JumpToBottomButton({ count, onClick }: { count: number; onClick: () => void }) {
    const label = count === 1 ? "1 new message" : `${count} new messages`;
    return (
        <button type="button" onClick={onClick}
            aria-label={count ? `${label}, jump to bottom` : "Jump to bottom"}
            title={count ? label : "Jump to bottom"}
            className="absolute bottom-3 left-1/2 flex size-9 -translate-x-1/2 cursor-pointer items-center justify-center rounded-full border border-border bg-background text-muted shadow-sm hover:bg-surface hover:text-foreground motion-safe:animate-[chat-control-in_160ms_ease-out] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
            <ArrowDownIcon className="size-5" aria-hidden="true" />
            {count > 0 && <span aria-hidden="true" className="absolute -right-1.5 -top-1.5 min-w-5 rounded-full bg-accent px-1 text-center text-[11px] font-semibold leading-5 text-accent-foreground">
                {count > 99 ? "99+" : count}
            </span>}
        </button>
    );
}
