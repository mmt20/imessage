import { RefreshCwIcon, WifiOffIcon } from "lucide-react";
import { useSocketStatus } from "@/shared/lib/socketConnection";

export function ConnectionBanner() {
    const status = useSocketStatus();
    if (status !== "offline" && status !== "reconnecting") return null;
    return (
        <div role="status" aria-live="polite" className="flex items-center justify-center gap-2 bg-surface px-3 py-1.5 text-xs text-muted">
            {status === "offline" ? <WifiOffIcon className="size-3.5" aria-hidden />
                : <RefreshCwIcon className="size-3.5 motion-safe:animate-spin" aria-hidden />}
            {status === "offline" ? "You're offline — messages may not send" : "Reconnecting..."}
        </div>
    );
}
