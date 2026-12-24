import { Check } from "lucide-react";
import type { HERO_UI_THEME_PRESETS } from "../data/herouiThemePresets";

interface ThemePresetOptionProps {
    preset: (typeof HERO_UI_THEME_PRESETS)[number];
    selected: boolean;
    onSelect: (id: string) => void;
}

export function ThemePresetOption({ preset, selected, onSelect }: ThemePresetOptionProps) {
    return (
        <button
            type="button"
            onClick={() => onSelect(preset.id)}
            className={[
                "relative flex flex-col items-center gap-2 rounded-xl p-2 text-center transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent",
                selected
                    ? "bg-white/10 ring-2 ring-accent ring-offset-2 ring-offset-[#2a2a2c]"
                    : "hover:bg-white/6",
            ].join(" ")}
            aria-pressed={selected}
        >
            <span className="relative">
                <span
                    className="block size-14 shrink-0 rounded-full shadow-md ring-1 ring-white/20"
                    style={{ background: preset.swatch }}
                />
                {selected && (
                    <span className="absolute -right-0.5 -top-0.5 flex size-5 items-center justify-center rounded-full bg-accent text-accent-foreground shadow-md">
                        <Check className="size-3" strokeWidth={3} />
                    </span>
                )}
            </span>
            <span className={`text-[11px] font-medium leading-tight ${selected ? "text-white" : "text-zinc-400"}`}>
                {preset.label}
            </span>
        </button>
    );
}
