import type { UIMessage } from "../types";
import type { MessageGroupMeta } from "./messageGrouping";

export const EDIT_WINDOW_MS = 15 * 60 * 1000;

export function getBubbleCornerClass(isOwnMessage: boolean, group: MessageGroupMeta): string {
    if (isOwnMessage) {
        if (group.isFirstInGroup && group.isLastInGroup) return "rounded-br-md";
        if (group.isFirstInGroup) return "rounded-br-sm";
        return group.isLastInGroup ? "rounded-tr-sm rounded-br-md" : "rounded-r-sm";
    }
    if (group.isFirstInGroup && group.isLastInGroup) return "rounded-bl-md";
    if (group.isFirstInGroup) return "rounded-bl-sm";
    return group.isLastInGroup ? "rounded-tl-sm rounded-bl-md" : "rounded-l-sm";
}

export function getEditDeadline(message: UIMessage, isOwnMessage: boolean): number | undefined {
    const createdMs = message.createdAt ? Date.parse(message.createdAt) : Number.NaN;
    return isOwnMessage && !message.unsentAt && Number.isFinite(createdMs)
        ? createdMs + EDIT_WINDOW_MS
        : undefined;
}
