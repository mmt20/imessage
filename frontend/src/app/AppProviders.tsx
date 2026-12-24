import { ClerkProvider } from "@clerk/react";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import type { PropsWithChildren } from "react";
import { Toaster } from "react-hot-toast";
import { ThemeProvider, WallpaperProvider } from "@/features/appearance";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
import { queryClient } from "./queryClient";

export function AppProviders({ children }: PropsWithChildren) {
    return (
        <ErrorBoundary>
            <ClerkProvider>
                <QueryClientProvider client={queryClient}>
                    <ThemeProvider>
                        <WallpaperProvider>
                            {children}
                            <Toaster />
                            {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
                        </WallpaperProvider>
                    </ThemeProvider>
                </QueryClientProvider>
            </ClerkProvider>
        </ErrorBoundary>
    );
}
