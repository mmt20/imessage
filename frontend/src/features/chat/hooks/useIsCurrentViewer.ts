import { useAuth, useClerk } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { authKeys, type AuthUser } from "@/features/auth";

export function useIsCurrentViewer() {
    const client = useQueryClient();
    const { userId } = useAuth();
    const clerk = useClerk();
    return (viewerId: string) => Boolean(
        userId &&
        clerk.user?.id === userId &&
        client.getQueryData<AuthUser>(authKeys.me(userId))?._id === viewerId,
    );
}
