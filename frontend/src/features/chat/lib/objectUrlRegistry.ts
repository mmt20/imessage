import type { ChatMessage } from "../types";

const previewUrls = new Map<string, string>();

export function registerPreviewUrl(clientId: string, url: string) {
    revokePreviewUrl(clientId);
    previewUrls.set(clientId, url);
}

export function getPreviewUrl(clientId: string) {
    return previewUrls.get(clientId);
}

export function revokePreviewUrl(clientId: string) {
    const url = previewUrls.get(clientId);
    if (!url) return;
    URL.revokeObjectURL(url);
    previewUrls.delete(clientId);
}

export function revokePreviewUrlsForMessages(messages: ChatMessage[]) {
    for (const message of messages) {
        if (message.kind === "pending") revokePreviewUrl(message.clientId);
        else if (message.message.clientMessageId) revokePreviewUrl(message.message.clientMessageId);
    }
}

export function revokeAllPreviewUrls() {
    for (const clientId of previewUrls.keys()) revokePreviewUrl(clientId);
}
