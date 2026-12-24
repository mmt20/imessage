import { formatDateGroupLabel } from "@/shared/lib/date";

export function MessageDateSeparator({ date }: { date?: string }) {
    return (
        <p className="my-3 text-center text-[11px] font-medium uppercase tracking-wide text-muted">
            {formatDateGroupLabel(date)}
        </p>
    );
}
