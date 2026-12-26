import { PencilIcon, XIcon } from "lucide-react";

export function EditComposerBanner({ originalText, hasMedia, onCancel }: {
    originalText: string;
    hasMedia: boolean;
    onCancel: () => void;
}) {
    const preview = originalText || (hasMedia ? "Media caption" : "");
    return (
        <div className="mb-2 flex items-center gap-2">
            <div className="flex min-w-0 flex-1 items-center gap-2 rounded-md border-l-2 border-accent bg-surface px-2.5 py-1.5">
                <PencilIcon className="size-4 shrink-0 text-accent" aria-hidden />
                <div className="min-w-0 flex-1">
                    <span className="block text-xs font-semibold text-accent">Editing message</span>
                    {preview && <span className="block truncate text-xs text-muted">{preview}</span>}
                </div>
            </div>
            <button
                type="button"
                aria-label="Cancel edit"
                onClick={onCancel}
                className="cursor-pointer rounded-full p-2 text-muted hover:bg-surface focus-visible:outline-2 focus-visible:outline-accent"
            >
                <XIcon className="size-4" aria-hidden />
            </button>
        </div>
    );
}
