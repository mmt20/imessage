import { Button, Modal } from "@heroui/react";
import { XIcon } from "lucide-react";
import { LightboxImage } from "./LightboxImage";

function originalImageUrl(src: string) {
    try {
        const url = new URL(src);
        url.searchParams.delete("tr");
        return url.toString();
    } catch {
        return src;
    }
}

export function ImageLightboxModal({ src, onClose }: { src: string | null; onClose: () => void }) {
    const originalUrl = src ? originalImageUrl(src) : null;

    return (
        <Modal.Backdrop
            isOpen={Boolean(src)}
            onOpenChange={(open) => { if (!open) onClose(); }}
            variant="opaque"
            className="overscroll-contain"
        >
            <Modal.Container size="lg" placement="center">
                <Modal.Dialog className="max-h-[90dvh] overscroll-contain bg-background text-foreground">
                    <Modal.Header className="flex flex-row items-center justify-between gap-3">
                        <Modal.Heading className="text-base font-semibold">Image preview</Modal.Heading>
                        <div className="flex items-center gap-2">
                            {originalUrl && (
                                <a
                                    href={originalUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="rounded-md px-2 py-1 text-xs font-medium text-accent hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                                >
                                    Open original
                                </a>
                            )}
                            <Button isIconOnly variant="ghost" aria-label="Close image preview" onPress={onClose}>
                                <XIcon className="size-5" />
                            </Button>
                        </div>
                    </Modal.Header>
                    <Modal.Body>
                        {src && originalUrl && <LightboxImage key={src} originalUrl={originalUrl} />}
                    </Modal.Body>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
}

export default ImageLightboxModal;
