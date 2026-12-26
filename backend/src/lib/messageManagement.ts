import mongoose, { type ClientSession, type QueryFilter } from "mongoose";
import Message from "../models/message.model.js";

export const EDIT_UNSEND_WINDOW_MS = 15 * 60 * 1000;

export function isWithinManagementWindow(createdAt: Date, now = Date.now()) {
    const time = createdAt.getTime();
    return Number.isFinite(time) && time >= now - EDIT_UNSEND_WINDOW_MS;
}

export function canonicalPairKey(a: unknown, b: unknown) {
    return [String(a), String(b)].sort().join(":");
}

export class MessageGuardError extends Error {
    constructor(
        public code:
            | "REPLY_UNAVAILABLE"
            | "SOURCE_UNAVAILABLE"
            | "MESSAGE_UNSENT"
            | "PIN_TARGET_UNAVAILABLE"
            | "IDEMPOTENCY_CONFLICT"
            | "RECIPIENT_NOT_FOUND",
    ) {
        super(code);
    }
}

export async function acquireLiveMessageGuard(filter: QueryFilter<Record<string, unknown>>, session: ClientSession) {
    return Message.findOneAndUpdate(
        { ...filter, unsentAt: null }, { $inc: { lockVersion: 1 } },
        { session, returnDocument: "after", timestamps: false },
    );
}

// The callback must begin a fresh transaction on each duplicate-key retry.
export async function withDuplicateKeyRetry<T>(operation: () => Promise<T>, isExpected: (error: mongoose.mongo.MongoServerError) => boolean): Promise<T> {
    for (let attempt = 0; ; attempt++) {
        try { return await operation(); }
        catch (error) {
            if (!(error instanceof mongoose.mongo.MongoServerError) || error.code !== 11000 || !isExpected(error) || attempt >= 2) throw error;
        }
    }
}
