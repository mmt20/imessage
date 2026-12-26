import { useAuth } from "@clerk/react";
import { useQueryClient } from "@tanstack/react-query";
import { lazy, Suspense, useEffect, useRef } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthErrorScreen, authKeys, useAuthUser } from "@/features/auth";
import PageLoader from "@/shared/components/PageLoader";

const AuthPage = lazy(() => import("@/features/auth/pages/AuthPage"));
const ChatPage = lazy(() => import("@/features/chat/pages/ChatPage"));
const SocketBridge = lazy(() => import("./SocketBridge"));

export function AppRouter() {
    const { isLoaded, isSignedIn, userId: clerkUserId } = useAuth();
    const auth = useAuthUser();
    const queryClient = useQueryClient();
    const previousClerkIdRef = useRef<string | null>(null);

    useEffect(() => {
        if (!isLoaded) return;
        const previous = previousClerkIdRef.current;
        if (!isSignedIn && previous) {
            queryClient.clear();
        } else if (isSignedIn && clerkUserId && previous && clerkUserId !== previous) {
            queryClient.removeQueries({ queryKey: authKeys.me(previous), exact: true });
        }
        previousClerkIdRef.current = isSignedIn ? clerkUserId ?? null : null;
    }, [isLoaded, isSignedIn, clerkUserId, queryClient]);

    if (!isLoaded || (isSignedIn && auth.isPending)) return <PageLoader />;
    if (isSignedIn && auth.isError && !auth.data) {
        return (
            <AuthErrorScreen error={auth.error} onRetry={() => { void auth.refetch(); }} isRetrying={auth.isFetching} />
        );
    }
    if (isSignedIn && !auth.data) return <PageLoader />;

    return (
        <BrowserRouter>
            <Suspense fallback={<PageLoader />}>
                {isSignedIn ? (
                    <SocketBridge>
                        <Routes>
                            <Route path="/" element={<Navigate to="/chat" replace />} />
                            <Route path="/chat" element={<ChatPage />} />
                            <Route path="/chat/:userId" element={<ChatPage />} />
                            <Route path="*" element={<Navigate to="/chat" replace />} />
                        </Routes>
                    </SocketBridge>
                ) : (
                    <Routes>
                        <Route path="/auth" element={<AuthPage />} />
                        <Route path="*" element={<Navigate to="/auth" replace />} />
                    </Routes>
                )}
            </Suspense>
        </BrowserRouter>
    );
}
