import MediaAsset from "../models/mediaAsset.model.js";
import { deleteChatMedia } from "./imagekit.js";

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
