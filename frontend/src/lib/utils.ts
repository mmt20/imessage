export function formatMessageTime(date?: string | number | Date | null): string {
    if (!date) return "";
    return new Date(date).toLocaleTimeString([], {
        hour: "numeric",
        minute: "2-digit",
    });
}
