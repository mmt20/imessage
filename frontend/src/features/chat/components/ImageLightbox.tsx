import { Button, Modal, useOverlayState } from "@heroui/react";
import { XIcon } from "lucide-react";
import { useState } from "react";
import { withTransform } from "@/shared/lib/imagekit";
import { revokePreviewUrl } from "../lib/objectUrlRegistry";

function originalImageUrl(src: string) {
    try {
        const url = new URL(src);
        url.searchParams.delete("tr");
        return url.toString();
    } catch {
        return src;
    }
}

function LightboxImage({ src }: { src: string }) {
    const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
    const original = originalImageUrl(src);
    const display = /\.(heic|heif)(?:\?|$)/i.test(original) ? withTransform(original, "q-90,f-auto") : original;
    return (
        <div className="relative flex min-h-32 items-center justify-center">
            {status === "loading" && <p role="status" className="text-sm text-muted">Loading image...</p>}
            {status === "error" ? <p role="alert" className="text-sm text-muted">Unable to load this image.</p> : (
                <img src={display} alt="Full chat image" onLoad={() => setStatus("loaded")} onError={() => setStatus("error")}
                    className={`max-h-[75dvh] max-w-full object-contain ${status === "loading" ? "absolute opacity-0" : ""}`} />
            )}
        </div>
    );
}

export function ImageLightbox({ src, thumbnail, clientId, previewUrl }: {
    src: string; thumbnail: string; clientId?: string; previewUrl?: string;
}) {
    const modal = useOverlayState();
    const [thumbnailState, setThumbnailState] = useState<"loading" | "loaded" | "error">("loading");
    const [attempt, setAttempt] = useState(0);
    const showPreview = Boolean(previewUrl && thumbnailState !== "loaded");
    return (
        <Modal.Root state={modal}>
            <Modal.Trigger aria-label="View full image"
                className="relative mb-1.5 block w-fit cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent">
                {showPreview && <img src={previewUrl} alt="" className="max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl" />}
                {thumbnailState === "error" && !showPreview && <span className="block px-3 py-6 text-sm text-muted">Image preview unavailable</span>}
                {thumbnailState !== "error" && <img key={attempt} src={thumbnail} alt="" onError={() => setThumbnailState("error")} onLoad={() => {
                    setThumbnailState("loaded");
                    if (clientId && previewUrl) requestAnimationFrame(() => revokePreviewUrl(clientId));
                }} className={`max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl ${showPreview ? "absolute inset-0 opacity-0" : ""}`} />}
            </Modal.Trigger>
            {thumbnailState === "error" && <button type="button" onClick={() => {
                setAttempt((value) => value + 1);
                setThumbnailState("loading");
            }} className="mb-1 cursor-pointer text-xs text-accent underline focus-visible:outline-2 focus-visible:outline-accent">
                Retry image preview
            </button>}
            <Modal.Backdrop variant="opaque">
                <Modal.Container size="lg" placement="center">
                    <Modal.Dialog className="max-h-[90dvh] bg-background text-foreground">
                        <Modal.Header className="flex flex-row items-center justify-between gap-3">
                            <Modal.Heading className="text-base font-semibold">Image preview</Modal.Heading>
                            <Button isIconOnly variant="ghost" aria-label="Close image preview" onPress={modal.close}>
                                <XIcon className="size-5" />
                            </Button>
                        </Modal.Header>
                        <Modal.Body>
                            {modal.isOpen && <LightboxImage src={src} />}
                        </Modal.Body>
                    </Modal.Dialog>
                </Modal.Container>
            </Modal.Backdrop>
        </Modal.Root>
    );
}
