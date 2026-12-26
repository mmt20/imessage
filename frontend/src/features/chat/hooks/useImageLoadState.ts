import { useState } from "react";

export function useImageLoadState(onLoaded?: () => void) {
    const [status, setStatus] = useState<"loading" | "loaded" | "error">("loading");
    const [attempt, setAttempt] = useState(0);

    const onLoad = () => {
        setStatus("loaded");
        onLoaded?.();
    };

    const onError = () => {
        setStatus("error");
    };

    const retry = () => {
        setAttempt((value) => value + 1);
        setStatus("loading");
    };

    return { status, attempt, onLoad, onError, retry };
}
