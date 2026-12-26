import { useRef, type ReactNode } from "react";
import { SmilePlusIcon } from "lucide-react";
import { useReactionControls } from "../hooks/useReactionControls";
import type { MessageReaction } from "../types";
import { ReactionBar } from "./ReactionBar";
import { ReactionPickerPortal } from "./ReactionPickerPortal";

export function ReactionControls({ messageId, viewerId, reactions, own, hasMedia, children }: {
    messageId: string;
    viewerId?: string;
    reactions: MessageReaction[];
    own: boolean;
    hasMedia: boolean;
    children: ReactNode;
}) {
    const trigger = useRef<HTMLButtonElement>(null);
    const anchor = useRef<HTMLDivElement>(null);
    const controls = useReactionControls({ triggerRef: trigger, messageId, viewerId, reactions });

    if (!viewerId) return <div className="max-w-[min(90%,28rem)] sm:max-w-[min(75%,28rem)]">{children}</div>;

    return (
        <div
            ref={anchor}
            className={`relative flex max-w-full items-center gap-1.5 ${own ? "flex-row" : "flex-row-reverse"}`}
            onKeyDown={controls.handleKeyDown}
            onBlur={controls.handleBlur}
        >
            <div className="shrink-0">
                <button
                    ref={trigger}
                    type="button"
                    aria-label="Choose reaction"
                    aria-expanded={controls.open}
                    onClick={controls.toggle}
                    className={`flex size-8 cursor-pointer items-center justify-center rounded-full text-muted transition-[opacity,background-color,transform] duration-150 hover:scale-110 hover:bg-surface hover:text-accent active:scale-95 motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-accent ${controls.open ? "bg-surface text-accent" : "[@media(hover:hover)_and_(min-width:1024px)]:opacity-0 [@media(hover:hover)_and_(min-width:1024px)]:group-hover:opacity-100 group-focus-within:opacity-100"}`}
                >
                    <SmilePlusIcon className="size-4" aria-hidden="true" />
                </button>
            </div>
            <div className="min-w-0 max-w-[min(80vw,28rem)] sm:max-w-[min(75vw,28rem)]">
                {children}
                {controls.effectiveReactions.length > 0 && (
                    <div className={`mt-1 flex motion-safe:animate-[chat-control-in_160ms_ease-out] ${own ? "justify-end" : "justify-start"}`}>
                        <ReactionBar reactions={controls.effectiveReactions} viewerId={viewerId} onSelect={controls.selectEmoji} />
                    </div>
                )}
            </div>
            {controls.open && (
                <ReactionPickerPortal
                    anchor={anchor}
                    own={own}
                    hasMedia={hasMedia}
                    selected={controls.selectedEmoji}
                    onSelect={controls.selectEmoji}
                    onClose={controls.close}
                />
            )}
        </div>
    );
}
