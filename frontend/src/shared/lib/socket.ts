import { io, type Socket } from "socket.io-client";

export const SOCKET_BASE_URL = import.meta.env.MODE === "development" ? "http://localhost:3000" : "/";

export function createSocket(userId: string): Socket {
    return io(SOCKET_BASE_URL, {
        query: { userId },
        autoConnect: true,
    });
}
