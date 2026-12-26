import type { ReactNode } from "react";
import { useFileDropZone } from "../hooks/useFileDropZone";
import { ChatDropOverlay } from "./ChatDropOverlay";

export function ChatDropZone({ conversationId, enabled, onFile, children, visible }: {
    conversationId: string | null;
    enabled: boolean;
    visible: boolean;
    onFile: (file: File) => void;
    children: ReactNode;
}) {
    const { dragging, handlers } = useFileDropZone({ conversationId, enabled, onFile });
    return (
        <div
            className={`relative min-w-0 flex-1 flex-col overflow-hidden ${visible ? "flex" : "hidden lg:flex"}`}
            {...handlers}
        >
            {children}
            {enabled && dragging && <ChatDropOverlay />}
        </div>
    );
}
