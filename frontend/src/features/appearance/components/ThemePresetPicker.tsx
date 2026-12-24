import { Button, Modal, useOverlayState } from "@heroui/react";
import { Palette } from "lucide-react";
import { applyThemePresetToDocument, useTheme } from "../context/theme";
import { HERO_UI_THEME_PRESETS } from "../data/herouiThemePresets";
import { ThemePresetOption } from "./ThemePresetOption";

export function ThemePresetPicker() {
    const modal = useOverlayState();
    const { themePreset, setThemePreset } = useTheme();

    const handleSelect = (id: string) => {
        applyThemePresetToDocument(id);
        setThemePreset(id);
        modal.close();
    };

    return (
        <Modal.Root state={modal}>
            <Modal.Trigger>
                <Button variant="ghost" size="sm" isIconOnly aria-label="Choose accent theme" className="text-foreground">
                    <Palette className="size-5" />
                </Button>
            </Modal.Trigger>

            <Modal.Backdrop variant="opaque">
                <Modal.Container size="md" scroll="inside" placement="center">
                    <Modal.Dialog className="max-h-[85dvh] border border-white/10 bg-[#2a2a2c] text-foreground shadow-2xl">
                        <Modal.Header className="flex flex-row items-center justify-between gap-3 border-b border-white/10 pb-3">
                            <Modal.Heading className="text-lg font-semibold tracking-tight text-white">
                                Accent theme
                            </Modal.Heading>
                            <Modal.CloseTrigger />
                        </Modal.Header>

                        <Modal.Body className="isolate pt-4">
                            <p className="mb-4 text-sm text-zinc-400">
                                HeroUI components use the accent color for primary actions and focus.
                            </p>
                            <div className="grid grid-cols-3 gap-4 sm:grid-cols-4">
                                {HERO_UI_THEME_PRESETS.map((preset) => (
                                    <ThemePresetOption
                                        key={preset.id}
                                        preset={preset}
                                        selected={themePreset === preset.id}
                                        onSelect={handleSelect}
                                    />
                                ))}
                            </div>
                        </Modal.Body>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal.Root>
    );
}
