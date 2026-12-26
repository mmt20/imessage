import mongoose from "mongoose";

const mediaAssetSchema = new mongoose.Schema({
    fileId: { type: String, required: true, unique: true },
    url: { type: String, required: true },
    mediaKind: { type: String, enum: ["image", "video"], required: true },
    refCount: { type: Number, min: 0, default: 1 },
    status: { type: String, enum: ["active", "pending_delete", "deleting"], default: "active" },
    deleteAttempts: { type: Number, default: 0 },
    nextRetryAt: { type: Date, default: null },
    lastError: { type: String, default: null },
    lockedAt: { type: Date, default: null },
}, { timestamps: true });

mediaAssetSchema.index({ status: 1, nextRetryAt: 1 });
export default mongoose.model("MediaAsset", mediaAssetSchema);
