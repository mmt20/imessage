import { Button } from "@heroui/react";
import { useAuthRecovery } from "../hooks/useAuthRecovery";

interface AuthErrorScreenProps {
    error: unknown;
    onRetry: () => void;
    isRetrying?: boolean;
}

export function AuthErrorScreen({ error, onRetry, isRetrying = false }: AuthErrorScreenProps) {
    const { message, isSigningOut, signOutError, handleSignOut } = useAuthRecovery(error);
    return (
        <main className="flex min-h-dvh items-center justify-center bg-background p-6 text-foreground">
            <section className="w-full max-w-sm space-y-4 rounded-2xl border border-border bg-surface p-6">
                <div role="alert" className="space-y-2">
                    <h1 className="text-lg font-semibold">Unable to load your profile</h1>
                    <p className="text-sm text-muted">{message}</p>
                </div>
                {signOutError && <p role="alert" className="text-sm text-danger">{signOutError}</p>}
                <div className="flex gap-2">
                    <Button variant="primary" onPress={onRetry} isDisabled={isSigningOut || isRetrying}>
                        {isRetrying ? "Retrying..." : "Retry"}
                    </Button>
                    <Button variant="ghost" onPress={handleSignOut} isDisabled={isSigningOut || isRetrying}>
                        {isSigningOut ? "Signing out..." : "Sign out"}
                    </Button>
                </div>
            </section>
        </main>
    );
}
