import { Check } from "lucide-react";
import type { WALLPAPERS } from "../data/wallpapers";

interface WallpaperThumbProps {
    wallpaper: (typeof WALLPAPERS)[number];
    selected: boolean;
    onSelect: (id: string) => void;
}

export function WallpaperThumb({ wallpaper, selected, onSelect }: WallpaperThumbProps) {
    return (
        <button
            type="button"
            onClick={() => onSelect(wallpaper.id)}
            className={[
                "relative aspect-4/3 w-full overflow-hidden rounded-xl bg-zinc-900 contain-[layout]",
                selected
                    ? "outline-2 outline-offset-2 outline-white"
                    : "outline-1 outline-transparent hover:outline-white/45",
                "focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 focus-visible:ring-offset-[#2a2a2c]",
            ].join(" ")}
            aria-pressed={selected}
        >
            <img
                src={wallpaper.url}
                alt=""
                width={320}
                height={240}
                className="pointer-events-none h-full w-full object-cover select-none"
                loading="lazy"
                decoding="async"
                fetchPriority="low"
                sizes="(max-width: 640px) 45vw, (max-width: 1024px) 30vw, 200px"
                referrerPolicy="no-referrer"
                draggable={false}
            />
            <span className="pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-black/55 px-2 py-1.5 text-left text-[11px] font-medium leading-tight text-white/95">
                {wallpaper.label}
            </span>
            {selected ? (
                <span className="absolute right-1.5 top-1.5 z-10 flex size-6 items-center justify-center rounded-full bg-white text-[#1a1a1c] shadow-md">
                    <Check className="size-3.5" strokeWidth={3} />
                </span>
            ) : null}
        </button>
    );
}

