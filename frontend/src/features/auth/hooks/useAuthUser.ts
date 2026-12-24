import { useAuth } from "@clerk/react";
import { useQuery } from "@tanstack/react-query";
import { fetchCurrentUser } from "../api/authApi";

const all = ["auth"] as const;

export const authKeys = {
    all,
    me: (clerkUserId: string) => [...all, "me", clerkUserId] as const,
};

export function useAuthUser() {
    const { isLoaded, isSignedIn, userId: clerkUserId } = useAuth();
    return useQuery({
        queryKey: authKeys.me(clerkUserId ?? ""),
        queryFn: ({ signal }) => fetchCurrentUser(signal),
        enabled: isLoaded && Boolean(isSignedIn) && Boolean(clerkUserId),
        staleTime: 5 * 60_000,
    });
}
