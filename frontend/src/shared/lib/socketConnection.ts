import { createContext, useContext } from "react";
import type { Socket } from "socket.io-client";

export interface SocketConnection {
    socket: Socket;
    viewerId: string;
}

export const SocketConnectionContext = createContext<SocketConnection | null>(null);

export type SocketStatus = "connecting" | "connected" | "reconnecting" | "offline";
export const SocketStatusContext = createContext<SocketStatus>("connecting");

export function useSocketStatus() {
    return useContext(SocketStatusContext);
}

export function useSocketConnection() {
    return useContext(SocketConnectionContext);
}
