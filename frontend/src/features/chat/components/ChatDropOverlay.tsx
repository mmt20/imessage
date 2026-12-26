import { ImagePlusIcon } from "lucide-react";

export function ChatDropOverlay() {
    return (
        <div aria-hidden className="pointer-events-none absolute inset-2 z-20 flex items-center justify-center rounded-2xl border-2 border-dashed border-accent bg-background/85 backdrop-blur-xs motion-safe:animate-[chat-control-in_160ms_ease-out]">
            <div className="flex flex-col items-center gap-2 px-4 text-center text-accent">
                <ImagePlusIcon className="size-9" />
                <p className="text-sm font-medium">Drop photo or video to attach</p>
            </div>
        </div>
    );
}
