import { Button, Modal, useOverlayState } from "@heroui/react";
import { ImageIcon } from "lucide-react";
import { useTransition } from "react";
import { useWallpaper } from "../context/wallpaper";
import { WALLPAPER_SECTIONS, WALLPAPERS } from "../data/wallpapers";
import { WallpaperThumb } from "./WallpaperThumb";

export function WallpaperPicker() {
    const modal = useOverlayState();
    const { wallpaperId, setWallpaperId } = useWallpaper();
    const [, startTransition] = useTransition();

    const handleSelect = (id: string) => {
        modal.close();
        startTransition(() => {
            setWallpaperId(id);
        });
    };

    return (
        <Modal.Root state={modal}>
            <Modal.Trigger>
                <Button variant="ghost" size="sm" isIconOnly aria-label="Choose backdrop wallpaper" className="text-foreground">
                    <ImageIcon className="size-5" />
                </Button>
            </Modal.Trigger>

            <Modal.Backdrop variant="opaque">
                <Modal.Container size="lg" scroll="inside" placement="center">
                    <Modal.Dialog className="max-h-[85dvh] border border-white/10 bg-[#2a2a2c] text-foreground shadow-2xl">
                        <Modal.Header className="flex flex-row items-center justify-between gap-3 border-b border-white/10 pb-3">
                            <Modal.Heading className="text-lg font-semibold tracking-tight text-white">
                                Backdrop
                            </Modal.Heading>
                            <Modal.CloseTrigger />
                        </Modal.Header>

                        <Modal.Body className="isolate space-y-8 pt-4">
                            {WALLPAPER_SECTIONS.map((section) => (
                                <section key={section.id} className="space-y-3">
                                    <h3 className="text-sm font-medium text-zinc-400">{section.title}</h3>
                                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4">
                                        {WALLPAPERS.filter((w) => w.category === section.id).map((w) => (
                                            <WallpaperThumb
                                                key={w.id}
                                                wallpaper={w}
                                                selected={wallpaperId === w.id}
                                                onSelect={handleSelect}
                                            />
                                        ))}
                                    </div>
                                </section>
                            ))}
                        </Modal.Body>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal.Root>
    );
}
