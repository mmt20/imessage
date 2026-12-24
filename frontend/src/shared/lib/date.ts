export function formatMessageTime(date?: string | number | Date | null): string {
    const parsed = validDate(date);
    if (!parsed) return "";
    return parsed.toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
    });
}

function validDate(date?: string | number | Date | null): Date | null {
    if (date == null || date === "") return null;
    const parsed = new Date(date);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
}

/** A local calendar date key, independent of the display label. */
export function getDateGroupKey(date?: string | number | Date | null): string {
    const parsed = validDate(date);
    if (!parsed) return "unknown";
    return [parsed.getFullYear(), parsed.getMonth() + 1, parsed.getDate()].join("-");
}

export function formatDateGroupLabel(date?: string | number | Date | null, now = new Date()): string {
    const parsed = validDate(date);
    if (!parsed) return "Unknown date";
    if (getDateGroupKey(parsed) === getDateGroupKey(now)) return "Today";
    const yesterday = new Date(now);
    yesterday.setDate(yesterday.getDate() - 1);
    if (getDateGroupKey(parsed) === getDateGroupKey(yesterday)) return "Yesterday";
    return parsed.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
}
