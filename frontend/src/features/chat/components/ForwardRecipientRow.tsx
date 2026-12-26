import { CheckIcon } from "lucide-react";
import { getInitials } from "../lib/chatViewModels";
import type { User } from "../types";

export function ForwardRecipientRow({
    user,
    isSelected,
    isDisabled,
    onToggle,
}: {
    user: User;
    isSelected: boolean;
    isDisabled: boolean;
    onToggle: (id: string) => void;
}) {
    return (
        <li>
            <button
                type="button"
                role="checkbox"
                aria-checked={isSelected}
                disabled={isDisabled}
                onClick={() => onToggle(user._id)}
                className="flex w-full cursor-pointer items-center gap-3 px-3 py-2 text-left text-sm transition-colors hover:bg-surface disabled:cursor-not-allowed disabled:opacity-50 focus-visible:bg-surface focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
            >
                {user.profilePic ? (
                    <img src={user.profilePic} alt="" className="size-8 shrink-0 rounded-full object-cover" />
                ) : (
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-accent/15 text-xs font-semibold text-accent">
                        {getInitials(user.fullName)}
                    </span>
                )}
                <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium text-foreground">{user.fullName}</span>
                    <span className="block truncate text-xs text-muted">{user.email}</span>
                </span>
                <span
                    aria-hidden
                    className={`flex size-5 shrink-0 items-center justify-center rounded-md border ${
                        isSelected
                            ? "border-accent bg-accent text-accent-foreground"
                            : "border-border bg-background"
                    }`}
                >
                    {isSelected && <CheckIcon className="size-3.5" />}
                </span>
            </button>
        </li>
    );
}
