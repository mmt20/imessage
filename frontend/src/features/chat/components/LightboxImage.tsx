import { withTransform } from "@/shared/lib/imagekit";
import { useImageLoadState } from "../hooks/useImageLoadState";

export function LightboxImage({ originalUrl }: { originalUrl: string }) {
    const image = useImageLoadState();
    const display = /\.(heic|heif)(?:\?|$)/i.test(originalUrl) ? withTransform(originalUrl, "q-90,f-auto") : originalUrl;

    return (
        <div className="relative flex min-h-32 items-center justify-center">
            {image.status === "loading" && <p role="status" className="text-sm text-muted">Loading image...</p>}
            {image.status === "error" ? (
                <div role="alert" className="space-y-3 py-6 text-center text-sm text-muted">
                    <p>Unable to load this image.</p>
                    <div className="flex items-center justify-center gap-4">
                        <button
                            type="button"
                            onClick={image.retry}
                            className="cursor-pointer text-accent underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        >
                            Retry
                        </button>
                        <a
                            href={originalUrl}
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
                    key={image.attempt}
                    src={display}
                    alt="Full chat image"
                    onLoad={image.onLoad}
                    onError={image.onError}
                    className={`max-h-[75dvh] max-w-full object-contain ${image.status === "loading" ? "absolute opacity-0" : ""}`}
                />
            )}
        </div>
    );
}
