import { clerkClient } from "@clerk/express";
import mongoose from "mongoose";
import User, { type IUserDocument } from "../models/user.model.js";

const inFlightSyncs = new Map<string, Promise<IUserDocument | null>>();

async function performClerkUserSync(clerkId: string): Promise<IUserDocument | null> {
    let clerkUser;
    try {
        clerkUser = await clerkClient.users.getUser(clerkId);
    } catch (error) {
        console.error(`Failed to fetch Clerk user ${clerkId} for fallback sync:`, error);
        return null;
    }

    const email =
        clerkUser.emailAddresses?.find((e) => e.id === clerkUser.primaryEmailAddressId)?.emailAddress ??
        clerkUser.emailAddresses?.[0]?.emailAddress;

    if (!email) {
        console.error(`Cannot sync Clerk user ${clerkId}: no email address found`);
        return null;
    }

    const fullName =
        [clerkUser.firstName, clerkUser.lastName].filter(Boolean).join(" ") ||
        clerkUser.username ||
        email.split("@")[0] ||
        "User";

    try {
        return await User.findOneAndUpdate(
            { clerkId },
            { clerkId, email, fullName, profilePic: clerkUser.imageUrl ?? "" },
            { returnDocument: "after", upsert: true, setDefaultsOnInsert: true },
        );
    } catch (error) {
        if (error instanceof mongoose.mongo.MongoServerError && error.code === 11000) {
            const existing = await User.findOne({ clerkId });
            if (existing) return existing;
            console.error(`Clerk user sync duplicate-key conflict for ${clerkId} (${email}):`, error.keyPattern ?? error.message);
            return null;
        }
        throw error;
    }
}

export function syncClerkUserById(clerkId: string): Promise<IUserDocument | null> {
    const existingPromise = inFlightSyncs.get(clerkId);
    if (existingPromise) return existingPromise;

    const syncPromise = performClerkUserSync(clerkId).finally(() => {
        inFlightSyncs.delete(clerkId);
    });
    inFlightSyncs.set(clerkId, syncPromise);
    return syncPromise;
}
