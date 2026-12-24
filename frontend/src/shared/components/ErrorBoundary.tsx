import { Component, type ErrorInfo, type ReactNode } from "react";

interface ErrorBoundaryProps {
    children: ReactNode;
}

interface ErrorBoundaryState {
    hasError: boolean;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
    state: ErrorBoundaryState = { hasError: false };

    static getDerivedStateFromError(): ErrorBoundaryState {
        return { hasError: true };
    }

    componentDidCatch(error: Error, info: ErrorInfo) {
        console.error("Application rendering failed", error, info);
    }

    render() {
        if (this.state.hasError) {
            return (
                <main role="alert" className="flex min-h-dvh flex-col items-center justify-center gap-3 bg-background p-6 text-foreground">
                    <h1 className="text-lg font-semibold">Something went wrong</h1>
                    <p className="text-sm text-muted">Reload the page to try again.</p>
                    <button
                        type="button"
                        className="cursor-pointer rounded-lg bg-accent px-4 py-2 text-accent-foreground hover:opacity-90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent"
                        onClick={() => window.location.reload()}
                    >
                        Reload page
                    </button>
                </main>
            );
        }
        return this.props.children;
    }
}
