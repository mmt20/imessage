import express from "express";
import http from "http";
import { Server } from "socket.io";

const app = express();
const server = http.createServer(app);
const allowedOrigins = process.env.FRONTEND_URL || "http://localhost:5173";
const io = new Server(server, { cors: { origin: [allowedOrigins] } });
const userSockets = new Map<string, Set<string>>();

function emitToUser<T>(userId: string, event: string, payload: T) {
    io.to(userId).emit(event, payload);
}

io.on("connection", (socket) => {
    const userId = socket.handshake.query.userId as string;
    if (!userId) return;
    void socket.join(userId);
    const sockets = userSockets.get(userId) ?? new Set<string>();
    const wasOffline = sockets.size === 0;
    sockets.add(socket.id);
    userSockets.set(userId, sockets);
    if (wasOffline) io.emit("getOnlineUsers", Array.from(userSockets.keys()));
    else socket.emit("getOnlineUsers", Array.from(userSockets.keys()));

    socket.on("disconnect", () => {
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
