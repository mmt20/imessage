import { io, type Socket } from "socket.io-client";

export const SOCKET_BASE_URL = import.meta.env.MODE === "development" ? "http://localhost:3000" : "/";

export function createSocket(getToken: () => Promise<string | null>): Socket {
    return io(SOCKET_BASE_URL, {
        autoConnect: true,
        auth: (cb) => {
            void getToken()
                .then((token) => cb({ token: token ?? "" }))
                .catch(() => cb({ token: "" }));
        },
    });
}
