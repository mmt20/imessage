import { useState } from "react";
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
    const [thumbnailState, setThumbnailState] = useState<"loading" | "loaded" | "error">("loading");
    const [attempt, setAttempt] = useState(0);
    const showPreview = Boolean(previewUrl && thumbnailState !== "loaded");

    return (
        <>
            <button
                type="button"
                aria-label="View full image"
                onClick={(event) => onOpen(src, event.currentTarget)}
                className="relative mb-1.5 block w-fit cursor-pointer rounded-lg focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
            >
                {showPreview && (
                    <img
                        src={previewUrl}
                        alt=""
                        className="max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl"
                    />
                )}
                {thumbnailState === "error" && !showPreview && (
                    <span className="block px-3 py-6 text-sm text-muted">Image preview unavailable</span>
                )}
                {thumbnailState !== "error" && (
                    <img
                        key={attempt}
                        src={thumbnail}
                        alt=""
                        loading="lazy"
                        decoding="async"
                        onError={() => setThumbnailState("error")}
                        onLoad={() => {
                            setThumbnailState("loaded");
                            if (clientId && previewUrl) requestAnimationFrame(() => revokePreviewUrl(clientId));
                        }}
                        className={`max-h-40 max-w-full rounded-lg object-cover sm:max-h-52 sm:rounded-xl ${
                            showPreview ? "absolute inset-0 opacity-0" : ""
                        }`}
                    />
                )}
            </button>
            {thumbnailState === "error" && (
                <button
                    type="button"
                    onClick={() => {
                        setAttempt((value) => value + 1);
                        setThumbnailState("loading");
                    }}
                    className="mb-1 cursor-pointer text-xs text-accent underline focus-visible:outline-2 focus-visible:outline-accent"
                >
                    Retry image preview
                </button>
            )}
        </>
    );
}
