import { useCallback, useEffect, useRef } from "react";
import { useSocketConnection } from "@/shared/lib/socketConnection";

export function useTypingEmitter(peerId: string) {
    const socket = useSocketConnection()?.socket;
    const lastStart = useRef(0);
    const typing = useRef(false);
    const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
    const stop = useCallback(() => {
        if (idleTimer.current) clearTimeout(idleTimer.current);
        idleTimer.current = null;
        if (typing.current && socket?.connected) socket.emit("typing:stop", { toUserId: peerId });
        typing.current = false;
        lastStart.current = 0;
    }, [socket, peerId]);

    useEffect(() => {
        const onDisconnect = () => {
            if (idleTimer.current) clearTimeout(idleTimer.current);
            idleTimer.current = null;
            typing.current = false;
            lastStart.current = 0;
        };
        socket?.on("disconnect", onDisconnect);
        return () => { socket?.off("disconnect", onDisconnect); stop(); };
    }, [socket, stop]);

    const edit = (value: string) => {
        if (!value.trim()) { stop(); return; }
        if (!socket?.connected) return;
        const now = Date.now();
        if (!typing.current || now - lastStart.current >= 2000) {
            socket.emit("typing:start", { toUserId: peerId });
            typing.current = true;
            lastStart.current = now;
        }
        if (idleTimer.current) clearTimeout(idleTimer.current);
        idleTimer.current = setTimeout(stop, 2500);
    };
    return { edit, stop };
}
