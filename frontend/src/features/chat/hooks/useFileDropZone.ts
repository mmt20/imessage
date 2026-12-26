import { useEffect, useRef, useState, type DragEvent } from "react";
import { validateAttachmentFile } from "./useChatComposer";

function hasFiles(types: readonly string[]) {
    return types.includes("Files");
}

export function useFileDropZone({
    conversationId,
    enabled,
    onFile,
}: {
    conversationId: string | null;
    enabled: boolean;
    onFile: (file: File) => void;
}) {
    const dragCounter = useRef({ id: conversationId, count: 0 });
    const [dragState, setDragState] = useState({ id: conversationId, active: false });
    if (dragState.active && dragState.id !== conversationId) setDragState({ id: conversationId, active: false });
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

    return {
        dragging,
        handlers: {
            onDragEnter: (event: DragEvent<HTMLDivElement>) => {
                if (!enabled || !hasFiles(event.dataTransfer.types)) return;
                event.preventDefault();
                if (dragCounter.current.id !== conversationId) dragCounter.current = { id: conversationId, count: 0 };
                dragCounter.current.count++;
                setDragState({ id: conversationId, active: true });
            },
            onDragOver: (event: DragEvent<HTMLDivElement>) => {
                if (!enabled || !hasFiles(event.dataTransfer.types)) return;
                event.preventDefault();
                event.dataTransfer.dropEffect = "copy";
            },
            onDragLeave: () => {
                if (dragCounter.current.id !== conversationId || !dragCounter.current.count) return;
                dragCounter.current.count = Math.max(0, dragCounter.current.count - 1);
                if (!dragCounter.current.count) resetDrag();
            },
            onDrop: (event: DragEvent<HTMLDivElement>) => {
                if (!enabled || !hasFiles(event.dataTransfer.types)) return;
                event.preventDefault();
                resetDrag();
                const files = Array.from(event.dataTransfer.files);
                const file = files.find((item) => !validateAttachmentFile(item)) ?? files[0];
                if (file) onFile(file);
            },
        },
    };
}
