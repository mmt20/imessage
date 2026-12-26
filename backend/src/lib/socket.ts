import express from "express";
import http from "http";
import { verifyToken } from "@clerk/express";
import { Server } from "socket.io";
import User from "../models/user.model.js";

const app = express();
const server = http.createServer(app);
const allowedOrigins = process.env.FRONTEND_URL || "http://localhost:5173";
const io = new Server(server, { cors: { origin: [allowedOrigins] } });
const userSockets = new Map<string, Set<string>>();
const activeTyping = new Map<string, Map<string, Set<string>>>();

function emitToUser<T>(userId: string, event: string, payload: T) {
    io.to(userId).emit(event, payload);
}

io.use(async (socket, next) => {
    const token: unknown = socket.handshake.auth?.token;
    if (typeof token !== "string" || !token.trim()) {
        next(new Error("Unauthorized"));
        return;
    }
    const secretKey = process.env.CLERK_SECRET_KEY;
    if (!secretKey) {
        next(new Error("Server auth is not configured"));
        return;
    }
    try {
        const payload = await verifyToken(token, { secretKey });
        if (!payload?.sub) {
            next(new Error("Unauthorized"));
            return;
        }
        const user = await User.findOne({ clerkId: payload.sub }).select("_id").lean<{ _id: unknown }>();
        if (!user) {
            next(new Error("User profile is not synced yet"));
            return;
        }
        socket.data.userId = String(user._id);
        next();
    } catch {
        next(new Error("Unauthorized"));
    }
});

io.on("connection", (socket) => {
    const userId = socket.data.userId as string | undefined;
    if (!userId) {
        socket.disconnect(true);
        return;
    }
    void socket.join(userId);
    const sockets = userSockets.get(userId) ?? new Set<string>();
    const wasOffline = sockets.size === 0;
    sockets.add(socket.id);
    userSockets.set(userId, sockets);
    if (wasOffline) io.emit("getOnlineUsers", Array.from(userSockets.keys()));
    else socket.emit("getOnlineUsers", Array.from(userSockets.keys()));

    const stopTyping = (peerId: string) => {
        const peers = activeTyping.get(userId);
        const typing = peers?.get(peerId);
        if (!typing?.delete(socket.id)) return;
        if (typing.size === 0) {
            peers?.delete(peerId);
            emitToUser(peerId, "typing:stop", { fromUserId: userId });
        }
        if (peers?.size === 0) activeTyping.delete(userId);
    };
    socket.on("typing:start", (payload: { toUserId?: unknown } | null) => {
        const peerId = payload?.toUserId;
        if (typeof peerId !== "string" || !/^[a-f\d]{24}$/i.test(peerId) || peerId === userId) return;
        const peers = activeTyping.get(userId) ?? new Map<string, Set<string>>();
        const typing = peers.get(peerId) ?? new Set<string>();
        typing.add(socket.id);
        peers.set(peerId, typing);
        activeTyping.set(userId, peers);
        // Forward heartbeats even when another tab is already typing.
        emitToUser(peerId, "typing:start", { fromUserId: userId });
    });
    socket.on("typing:stop", (payload: { toUserId?: unknown } | null) => {
        if (typeof payload?.toUserId === "string") stopTyping(payload.toUserId);
    });
    socket.on("disconnect", () => {
        for (const peerId of [...(activeTyping.get(userId)?.keys() ?? [])]) stopTyping(peerId);
        const current = userSockets.get(userId);
        if (!current) return;
        current.delete(socket.id);
        if (current.size === 0) {
            userSockets.delete(userId);
            io.emit("getOnlineUsers", Array.from(userSockets.keys()));
        }
    });
});

export { app, server, io, emitToUser };
