import type { AllowedReaction, MessageReaction } from "../types";
import { ALLOWED_REACTIONS } from "../types";

export function ReactionPicker({ selected, onSelect }: {
    selected?: MessageReaction["emoji"];
    onSelect: (emoji: AllowedReaction) => void;
}) {
    return (
        <div role="group" aria-label="Choose a reaction" className="flex w-max max-w-[min(80vw,18rem)] flex-wrap gap-1 rounded-full border border-border bg-background p-1 shadow-lg">
            {ALLOWED_REACTIONS.map((emoji) => (
                <button key={emoji} type="button" aria-label={`React with ${emoji}`} aria-pressed={selected === emoji}
                    onClick={() => onSelect(emoji)}
                    className={`cursor-pointer rounded-full px-2 py-1 text-lg transition-transform duration-150 hover:scale-125 active:scale-95 motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-accent ${selected === emoji ? "bg-accent-soft" : ""}`}>
                    {emoji}
                </button>
            ))}
        </div>
    );
}
