import { useCallback, useEffect, useRef, type RefObject } from "react";

export interface ScrollToBottomOptions {
    behavior?: ScrollBehavior;
}

export interface UseScrollToBottomReturn<T extends HTMLElement = HTMLDivElement> {
    scrollRef: RefObject<T | null>;
    scrollToBottom: (behavior?: ScrollBehavior) => void;
}

export function useScrollToBottom<T extends HTMLElement = HTMLDivElement>(
    dependency?: unknown,
    options: ScrollToBottomOptions = { behavior: "smooth" },
): UseScrollToBottomReturn<T> {
    const scrollRef = useRef<T | null>(null);

    const scrollToBottom = useCallback(
        (behavior: ScrollBehavior = options.behavior ?? "smooth"): void => {
            const element = scrollRef.current;
            if (element) element.scrollTo({ top: element.scrollHeight, behavior });
        },
        [options.behavior],
    );

    useEffect(() => {
        if (dependency !== undefined) {
            scrollToBottom();
        }
    }, [dependency, scrollToBottom]);

    return {
        scrollRef,
        scrollToBottom,
    };
}
