import { useClerk } from "@clerk/react";
import { isAxiosError } from "axios";
import { useState } from "react";

export function useAuthRecovery(error: unknown) {
    const { signOut } = useClerk();
    const [isSigningOut, setIsSigningOut] = useState(false);
    const [signOutError, setSignOutError] = useState("");
    const serverMessage = isAxiosError<{ message?: string }>(error) ? error.response?.data?.message : undefined;
    const message = typeof serverMessage === "string" && serverMessage
        ? serverMessage
        : "We couldn't load your profile. Check your connection and try again.";

    const handleSignOut = async () => {
        setIsSigningOut(true);
        setSignOutError("");
        try {
            await signOut();
        } catch {
            setSignOutError("Sign out failed. Please try again.");
        } finally {
            setIsSigningOut(false);
        }
    };

    return { message, isSigningOut, signOutError, handleSignOut };
}
