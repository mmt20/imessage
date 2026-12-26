import { useImageLoadState } from "../hooks/useImageLoadState";
import { revokePreviewUrl } from "../lib/objectUrlRegistry";

export function MessageImageThumbnail({
    src,
    thumbnail,
    clientId,
    previewUrl,
    onOpen,
}: {
    src: string;
    thumbnail: string;
    clientId?: string;
    previewUrl?: string;
    onOpen: (src: string, trigger: HTMLButtonElement | null) => void;
}) {
    const image = useImageLoadState(() => {
        if (clientId && previewUrl) requestAnimationFrame(() => revokePreviewUrl(clientId));
    });
    const showPreview = Boolean(previewUrl && image.status !== "loaded");

    return (
        <>
            <button
                type="button"
                aria-label="View full image"
                aria-busy={image.status === "loading"}
                onClick={(event) => onOpen(src, event.currentTarget)}
                className={`relative mb-1.5 block w-fit cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                    image.status === "loading" && !showPreview ? "min-h-32 min-w-44 bg-surface/60" : ""
                }`}
            >
                {showPreview && (
                    <img
                        src={previewUrl}
                        alt=""
                        className="max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl"
                    />
                )}
                {image.status === "error" && !showPreview && (
                    <span className="block px-3 py-6 text-sm text-muted">Image preview unavailable</span>
                )}
                {image.status !== "error" && (
                    <img
                        key={image.attempt}
                        src={thumbnail}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={image.onError}
                        onLoad={image.onLoad}
                        className={`max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl ${
                            showPreview ? "absolute inset-0 opacity-0" : ""
                        }`}
                    />
                )}
            </button>
            {image.status === "error" && (
                <button
                    type="button"
                    onClick={image.retry}
                    className="mb-1 cursor-pointer text-xs text-accent underline focus-visible:outline-2 focus-visible:outline-accent"
                >
                    Retry image preview
                </button>
            )}
        </>
    );
}
