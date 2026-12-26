import { Button, Modal } from "@heroui/react";
import { XIcon } from "lucide-react";
import { useState } from "react";
import { withTransform } from "@/shared/lib/imagekit";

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
    const [attempt, setAttempt] = useState(0);
    const original = originalImageUrl(src);
    const display = /\.(heic|heif)(?:\?|$)/i.test(original) ? withTransform(original, "q-90,f-auto") : original;

    return (
        <div className="relative flex min-h-32 items-center justify-center">
            {status === "loading" && <p role="status" className="text-sm text-muted">Loading image...</p>}
            {status === "error" ? (
                <div role="alert" className="space-y-3 py-6 text-center text-sm text-muted">
                    <p>Unable to load this image.</p>
                    <div className="flex items-center justify-center gap-4">
                        <button
                            type="button"
                            onClick={() => {
                                setAttempt((value) => value + 1);
                                setStatus("loading");
                            }}
                            className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                            Retry
                        </button>
                        <a
                            href={original}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                            Open original
                        </a>
                    </div>
                </div>
            ) : (
                <img
                    key={attempt}
                    src={display}
                    alt="Full chat image"
                    onLoad={() => setStatus("loaded")}
                    onError={() => setStatus("error")}
                    className={`max-h-[75dvh] max-w-full object-contain ${status === "loading" ? "absolute opacity-0" : ""}`}
                />
            )}
        </div>
    );
}

export function ImageLightboxModal({ src, onClose }: { src: string | null; onClose: () => void }) {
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
                            {src && (
                                <a
                                    href={originalImageUrl(src)}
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
                        {src && <LightboxImage key={src} src={src} />}
                    </Modal.Body>
                </Modal.Dialog>
            </Modal.Container>
        </Modal.Backdrop>
    );
}

export default ImageLightboxModal;
