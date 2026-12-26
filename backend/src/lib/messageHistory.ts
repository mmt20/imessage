import { createHash } from "node:crypto";

export const DEFAULT_HISTORY_LIMIT = 50;
export const MAX_HISTORY_LIMIT = 100;

export interface HistoryCursor {
    createdAt: Date;
    id: string;
}

export function encodeHistoryCursor(createdAt: Date, id: string): string {
    return Buffer.from(JSON.stringify([createdAt.toISOString(), id])).toString("base64url");
}

export function decodeHistoryCursor(value: string): HistoryCursor | null {
    try {
        const parsed: unknown = JSON.parse(Buffer.from(value, "base64url").toString("utf8"));
        if (!Array.isArray(parsed) || parsed.length !== 2) return null;
        const [date, id] = parsed as unknown[];
        if (typeof date !== "string" || typeof id !== "string" || !/^[a-f\d]{24}$/i.test(id)) return null;
        const createdAt = new Date(date);
        if (!Number.isFinite(createdAt.getTime()) || createdAt.toISOString() !== date) return null;
        return { createdAt, id };
    } catch {
        return null;
    }
}

export function fingerprintFile(buffer: Buffer): string {
    return createHash("sha256").update(buffer).digest("hex");
}

export function matchesSendPayload(
    existing: { receiverId: unknown; text?: string | null; attachmentFingerprint?: string | null; replyToMessageId?: unknown },
    incoming: { receiverId: string; text: string; attachmentFingerprint: string | null; replyToMessageId?: string },
): boolean {
    return String(existing.receiverId) === incoming.receiverId &&
        (existing.text ?? "") === incoming.text &&
        (existing.attachmentFingerprint ?? null) === incoming.attachmentFingerprint &&
        String(existing.replyToMessageId ?? "") === (incoming.replyToMessageId ?? "");
}
