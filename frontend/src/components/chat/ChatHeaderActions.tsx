import { Button } from "@heroui/react";
import { Volume2Icon, VolumeXIcon, XIcon } from "lucide-react";
import { ThemePresetPicker } from "@/features/appearance";
import { ThemeToggle } from "@/features/appearance";
import { WallpaperPicker } from "@/features/appearance";

interface ChatHeaderActionsProps {
    isSoundEnabled: boolean;
    onToggleSound: () => void;
    onClose?: () => void;
}

export function ChatHeaderActions({ isSoundEnabled, onToggleSound, onClose }: ChatHeaderActionsProps) {
    return (
        <div className="ml-auto flex max-w-full shrink-0 flex-wrap items-center justify-end gap-0.5 sm:gap-1">
            <div className="hidden min-[400px]:contents">
                <WallpaperPicker />
                <ThemePresetPicker />
            </div>
            <ThemeToggle />
            <Button
                variant="ghost"
                size="sm"
                isIconOnly
                className="shrink-0"
                aria-label="Message sounds"
                aria-pressed={isSoundEnabled}
                onPress={onToggleSound}
            >
                {isSoundEnabled ? (
                    <Volume2Icon className="size-5.5" strokeWidth={2} aria-hidden />
                ) : (
                    <VolumeXIcon className="size-5.5" strokeWidth={2} aria-hidden />
                )}
            </Button>
            {onClose && (
                <Button variant="ghost" size="sm" isIconOnly className="shrink-0" aria-label="Close chat" onPress={onClose}>
                    <XIcon className="size-5.5" strokeWidth={2} aria-hidden />
                </Button>
            )}
        </div>
    );
}
