import { ALLOWED_REACTIONS, type AllowedReaction, type MessageReaction } from "../types";

export function ReactionBar({ reactions, viewerId, onSelect }: {
    reactions: MessageReaction[];
    viewerId: string;
    onSelect: (emoji: AllowedReaction) => void;
}) {
    return (
        <div className="flex flex-wrap gap-1" aria-label="Message reactions">
            {ALLOWED_REACTIONS.map((emoji) => {
                const group = reactions.filter((reaction) => reaction.emoji === emoji);
                if (!group.length) return null;
                const selected = group.some((reaction) => reaction.userId === viewerId);
                return (
                    <button key={emoji} type="button" aria-pressed={selected} aria-label={`${emoji}, ${group.length} reactions`}
                        onClick={() => onSelect(emoji)}
                        className={`cursor-pointer rounded-full border border-border px-2 py-0.5 text-xs focus-visible:outline-2 focus-visible:outline-accent ${selected ? "bg-accent-soft text-accent" : "bg-surface text-muted"}`}>
                        {emoji} {group.length}
                    </button>
                );
            })}
        </div>
    );
}
