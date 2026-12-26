import { useEffect, useRef, useState, type ReactNode } from "react";
import { validateAttachmentFile } from "../hooks/useChatComposer";
import { ChatDropOverlay } from "./ChatDropOverlay";

export function ChatDropZone({ conversationId, enabled, onFile, children, visible }: {
    conversationId: string | null;
    enabled: boolean;
    visible: boolean;
    onFile: (file: File) => void;
    children: ReactNode;
}) {
    const dragCounter = useRef({ id: conversationId, count: 0 });
    const [dragState, setDragState] = useState({ id: conversationId, active: false });
    if (dragState.id !== conversationId) setDragState({ id: conversationId, active: false });
    const dragging = dragState.id === conversationId && dragState.active;
    const resetDrag = () => {
        dragCounter.current = { id: conversationId, count: 0 };
        setDragState({ id: conversationId, active: false });
    };
    useEffect(() => {
        if (!dragging) return;
        const reset = () => {
            dragCounter.current = { id: conversationId, count: 0 };
            setDragState({ id: conversationId, active: false });
        };
        window.addEventListener("blur", reset);
        window.addEventListener("drop", reset);
        return () => {
            window.removeEventListener("blur", reset);
            window.removeEventListener("drop", reset);
        };
    }, [conversationId, dragging]);
    const hasFiles = (types: readonly string[]) => types.includes("Files");
    return (
        <div className={`relative min-w-0 flex-1 flex-col overflow-hidden ${visible ? "flex" : "hidden lg:flex"}`}
            onDragEnter={(event) => {
                if (!enabled || !hasFiles(event.dataTransfer.types)) return;
                event.preventDefault();
                if (dragCounter.current.id !== conversationId) dragCounter.current = { id: conversationId, count: 0 };
                dragCounter.current.count++;
                setDragState({ id: conversationId, active: true });
            }}
            onDragOver={(event) => {
                if (!enabled || !hasFiles(event.dataTransfer.types)) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
            }}
            onDragLeave={() => {
                if (dragCounter.current.id !== conversationId || !dragCounter.current.count) return;
                dragCounter.current.count = Math.max(0, dragCounter.current.count - 1);
                if (!dragCounter.current.count) resetDrag();
            }}
            onDrop={(event) => {
                if (!enabled || !hasFiles(event.dataTransfer.types)) return;
                event.preventDefault();
                resetDrag();
                const files = Array.from(event.dataTransfer.files);
                const file = files.find((item) => !validateAttachmentFile(item)) ?? files[0];
                if (file) onFile(file);
            }}>
            {children}
            {enabled && dragging && <ChatDropOverlay />}
        </div>
    );
}
