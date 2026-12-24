import { useAuth } from "@clerk/react";
import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router";
import { AuthErrorScreen, useAuthUser } from "@/features/auth";
import PageLoader from "@/shared/components/PageLoader";

const AuthPage = lazy(() => import("@/features/auth/pages/AuthPage"));
const ChatPage = lazy(() => import("@/features/chat/pages/ChatPage"));

export function AppRouter() {
    const { isLoaded, isSignedIn } = useAuth();
    const auth = useAuthUser();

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
                    <Routes>
                        <Route path="/" element={<Navigate to="/chat" replace />} />
                        <Route path="/chat" element={<ChatPage />} />
                        <Route path="/chat/:userId" element={<ChatPage />} />
                        <Route path="*" element={<Navigate to="/chat" replace />} />
                    </Routes>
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
