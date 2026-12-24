import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App.tsx";
import { ClerkProvider } from "@clerk/react";
import { BrowserRouter } from "react-router";
import { QueryClientProvider } from "@tanstack/react-query";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import { queryClient } from "@/app/queryClient";
import { ErrorBoundary } from "@/shared/components/ErrorBoundary";
createRoot(document.getElementById("root")!).render(
    <StrictMode>
        <ErrorBoundary>
            <ClerkProvider>
                <QueryClientProvider client={queryClient}>
                    <BrowserRouter>
                        <App />
                    </BrowserRouter>
                    {import.meta.env.DEV && <ReactQueryDevtools initialIsOpen={false} />}
                </QueryClientProvider>
            </ClerkProvider>
        </ErrorBoundary>
    </StrictMode>,
);
