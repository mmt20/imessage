import { createContext, useContext } from "react";
import type { Socket } from "socket.io-client";

export interface SocketConnection {
    socket: Socket;
    viewerId: string;
}

export const SocketConnectionContext = createContext<SocketConnection | null>(null);

export function useSocketConnection() {
    return useContext(SocketConnectionContext);
}
