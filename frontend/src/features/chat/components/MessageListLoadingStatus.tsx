import { useEffect, useRef } from "react";

export function MessageListLoadingStatus({ isLoading }: { isLoading: boolean }) {
    const statusRef = useRef<HTMLParagraphElement>(null);
    const lastMessageRef = useRef("");

    useEffect(() => {
        const node = statusRef.current;
        if (!node) return;
        if (!isLoading) {
            node.textContent = "";
            return;
        }
        const timer = window.setTimeout(() => {
            let message = "Loading messages";
            if (message === lastMessageRef.current) message += "\u00A0";
            lastMessageRef.current = message;
            node.textContent = message;
        }, 100);
        return () => {
            window.clearTimeout(timer);
            node.textContent = "";
        };
    }, [isLoading]);

    return <p ref={statusRef} className="sr-only" role="status" />;
}
