import { useClerk } from "@clerk/react";

export function useSignInAction() {
    const { openSignIn } = useClerk();
    return () => openSignIn({ fallbackRedirectUrl: "/chat", forceRedirectUrl: "/chat" });
}
