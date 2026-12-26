import MediaAsset from "../models/mediaAsset.model.js";
import { deleteChatMedia } from "./imagekit.js";

const MAX_DELETE_ATTEMPTS = 10;
const STALE_LOCK_MS = 5 * 60 * 1000;
const SWEEP_BATCH_SIZE = 20;

function isImageKitNotFound(error: unknown): boolean {
    if (!error || typeof error !== "object") return false;
    const candidate = error as { status?: unknown; statusCode?: unknown; response?: { status?: unknown } };
    return candidate.status === 404 || candidate.statusCode === 404 || candidate.response?.status === 404;
}

export async function cleanUpUnusedUpload(asset: { fileId: string; url: string; mediaKind: "image" | "video" }) {
    try { await deleteChatMedia(asset.fileId); }
    catch (error) {
        try {
            await MediaAsset.updateOne({ fileId: asset.fileId }, { $setOnInsert: {
                ...asset, refCount: 0, status: "pending_delete", nextRetryAt: new Date(),
                lastError: error instanceof Error ? error.message : String(error),
            } }, { upsert: true });
        } catch (queueError) {
            console.warn("Unable to queue unused chat media for cleanup", asset.fileId, queueError);
        }
    }
}

export async function attemptDeleteMediaAsset(fileId: string): Promise<void> {
    try {
        const now = new Date();
        const claimed = await MediaAsset.findOneAndUpdate(
            { fileId, status: "pending_delete", refCount: 0, deleteAttempts: { $lt: MAX_DELETE_ATTEMPTS } },
            { $set: { status: "deleting", lockedAt: now }, $inc: { deleteAttempts: 1 } },
            { returnDocument: "after" },
        );
        if (!claimed) return;
        try {
            await deleteChatMedia(fileId);
            await MediaAsset.deleteOne({ _id: claimed._id });
        } catch (error) {
            if (isImageKitNotFound(error)) {
                await MediaAsset.deleteOne({ _id: claimed._id });
                return;
            }
            const attempts = claimed.deleteAttempts ?? 1;
            const lastError = error instanceof Error ? error.message : String(error);
            if (attempts >= MAX_DELETE_ATTEMPTS) {
                console.warn(`MediaAsset deletion reached max attempts (${MAX_DELETE_ATTEMPTS}) for ${fileId}:`, lastError);
                await MediaAsset.updateOne(
                    { _id: claimed._id },
                    { $set: { status: "pending_delete", lockedAt: null, lastError, nextRetryAt: null } },
                );
            } else {
                const backoffMs = Math.min(60_000 * 2 ** (attempts - 1), 6 * 60 * 60_000);
                await MediaAsset.updateOne(
                    { _id: claimed._id },
                    { $set: { status: "pending_delete", lockedAt: null, lastError, nextRetryAt: new Date(Date.now() + backoffMs) } },
                );
            }
        }
    } catch (error) {
        console.warn("Error in attemptDeleteMediaAsset:", fileId, error);
    }
}

export async function sweepPendingMediaDeletions(): Promise<void> {
    try {
        const now = new Date();
        const staleBefore = new Date(now.getTime() - STALE_LOCK_MS);
        await MediaAsset.updateMany(
            { status: "deleting", lockedAt: { $lte: staleBefore } },
            { $set: { status: "pending_delete", lockedAt: null, nextRetryAt: now } },
        );
        const due = await MediaAsset.find({
            status: "pending_delete",
            refCount: 0,
            deleteAttempts: { $lt: MAX_DELETE_ATTEMPTS },
            $or: [{ nextRetryAt: null }, { nextRetryAt: { $lte: now } }],
        }).select("fileId").limit(SWEEP_BATCH_SIZE).lean<{ fileId: string }[]>();
        for (const item of due) {
            await attemptDeleteMediaAsset(item.fileId);
        }
    } catch (error) {
        console.warn("Error in sweepPendingMediaDeletions:", error);
    }
}
