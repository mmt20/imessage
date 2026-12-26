import { getDateGroupKey } from "@/shared/lib/date";
import type { UIMessage } from "../types";

export interface MessageGroupMeta {
    isFirstInGroup: boolean;
    isLastInGroup: boolean;
}

const GROUP_WINDOW_MS = 2 * 60 * 1000;

function canGroup(previous: UIMessage, current: UIMessage, breakBeforeId?: string | null) {
    if (current.id === breakBeforeId || previous.role !== current.role) return false;
    if (previous.status === "failed" || current.status === "failed" ||
        previous.unsentAt || current.unsentAt ||
        previous.reactions?.length || current.reactions?.length) return false;
    const previousTime = Date.parse(previous.createdAt ?? "");
    const currentTime = Date.parse(current.createdAt ?? "");
    const elapsed = currentTime - previousTime;
    return Number.isFinite(elapsed) && elapsed >= 0 && elapsed <= GROUP_WINDOW_MS &&
        getDateGroupKey(previous.createdAt) === getDateGroupKey(current.createdAt);
}

export function computeMessageGroups(messages: UIMessage[], breakBeforeId?: string | null): MessageGroupMeta[] {
    return messages.map((message, index) => ({
        isFirstInGroup: index === 0 || !canGroup(messages[index - 1], message, breakBeforeId),
        isLastInGroup: index === messages.length - 1 || !canGroup(message, messages[index + 1], breakBeforeId),
    }));
}
