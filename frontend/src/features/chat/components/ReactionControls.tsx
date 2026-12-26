import { useCallback, useRef, useState, type ReactNode } from "react";
import { SmilePlusIcon } from "lucide-react";
import { useSetReactionMutation } from "../hooks/useSetReactionMutation";
import { reactionKey, useReactionStore } from "../store/useReactionStore";
import type { AllowedReaction, MessageReaction } from "../types";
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
    const [open, setOpen] = useState(false);
    const trigger = useRef<HTMLButtonElement>(null);
    const anchor = useRef<HTMLDivElement>(null);
    const close = useCallback(() => setOpen(false), []);
    const overlay = useReactionStore((state) => viewerId ? state.overlays[reactionKey(viewerId, messageId)] : undefined);
    const { setReaction } = useSetReactionMutation(viewerId);
    if (!viewerId) return <div className="max-w-[min(90%,28rem)] sm:max-w-[min(75%,28rem)]">{children}</div>;
    const effective = overlay === undefined ? reactions : [
        ...reactions.filter((reaction) => reaction.userId !== viewerId),
        ...(overlay ? [{ userId: viewerId, emoji: overlay }] : []),
    ];
    const selected = effective.find((reaction) => reaction.userId === viewerId)?.emoji;
    const select = (emoji: AllowedReaction) => {
        setReaction(messageId, selected === emoji ? null : emoji);
        if (open) { setOpen(false); trigger.current?.focus(); }
    };
    return (
        <div ref={anchor} className={`relative flex max-w-full items-center gap-1.5 ${own ? "flex-row" : "flex-row-reverse"}`}
            onKeyDown={(event) => {
                if (event.key === "Escape" && open) { event.stopPropagation(); setOpen(false); trigger.current?.focus(); }
            }}
            onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget) && !event.relatedTarget?.closest("[data-reaction-picker]")) setOpen(false);
            }}>
            <div className="shrink-0">
                <button ref={trigger} type="button" aria-label="Choose reaction" aria-expanded={open} onClick={() => {
                    setOpen(!open);
                }}
                    className={`flex size-8 cursor-pointer items-center justify-center rounded-full text-muted transition-[opacity,background-color,transform] duration-150 hover:scale-110 hover:bg-surface hover:text-accent active:scale-95 motion-reduce:transform-none motion-reduce:transition-none focus-visible:outline-2 focus-visible:outline-accent ${open ? "bg-surface text-accent" : "[@media(hover:hover)_and_(min-width:1024px)]:opacity-0 [@media(hover:hover)_and_(min-width:1024px)]:group-hover:opacity-100 group-focus-within:opacity-100"}`}>
                    <SmilePlusIcon className="size-4" aria-hidden="true" />
                </button>
            </div>
            <div className="min-w-0 max-w-[min(80vw,28rem)] sm:max-w-[min(75vw,28rem)]">
                {children}
                {effective.length > 0 && <div className={`mt-1 flex motion-safe:animate-[chat-control-in_160ms_ease-out] ${own ? "justify-end" : "justify-start"}`}>
                    <ReactionBar reactions={effective} viewerId={viewerId} onSelect={select} />
                </div>}
            </div>
            {open && <ReactionPickerPortal anchor={anchor} own={own} hasMedia={hasMedia}
                selected={selected} onSelect={select} onClose={close} />}
        </div>
    );
}
