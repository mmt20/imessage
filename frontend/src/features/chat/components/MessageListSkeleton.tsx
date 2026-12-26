import { useEffect, useRef } from "react";

interface SkeletonMessageSpec {
    id: string;
    role: "me" | "them";
    spacingClass: string;
    cornerClass: string;
    widthClass: string;
    lines: string[];
    showTime: boolean;
    showRead?: boolean;
}

const SKELETON_MESSAGES: SkeletonMessageSpec[] = [
    {
        id: "in-1",
        role: "them",
        spacingClass: "",
        cornerClass: "rounded-bl-sm",
        widthClass: "w-44",
        lines: ["w-32"],
        showTime: false,
    },
    {
        id: "in-2",
        role: "them",
        spacingClass: "mt-0.5",
        cornerClass: "rounded-tl-sm rounded-bl-md",
        widthClass: "w-64",
        lines: ["w-full", "w-4/5"],
        showTime: true,
    },
    {
        id: "out-1",
        role: "me",
        spacingClass: "mt-3",
        cornerClass: "rounded-br-sm",
        widthClass: "w-56",
        lines: ["w-44"],
        showTime: false,
    },
    {
        id: "out-2",
        role: "me",
        spacingClass: "mt-0.5",
        cornerClass: "rounded-tr-sm rounded-br-md",
        widthClass: "w-40",
        lines: ["w-28"],
        showTime: true,
    },
    {
        id: "in-3",
        role: "them",
        spacingClass: "mt-3",
        cornerClass: "rounded-bl-md",
        widthClass: "w-72",
        lines: ["w-full", "w-3/5"],
        showTime: true,
    },
    {
        id: "out-3",
        role: "me",
        spacingClass: "mt-3",
        cornerClass: "rounded-br-md",
        widthClass: "w-48",
        lines: ["w-36"],
        showTime: true,
        showRead: true,
    },
];

export function MessageListLoadingStatus({ isLoading }: { isLoading: boolean }) {
    const statusRef = useRef<HTMLParagraphElement>(null);
    const lastMessageRef = useRef("");

    useEffect(() => {
        const node = statusRef.current;
        if (!node) return;
        if (!isLoading) {
            node.textContent = "";
            return;
        }
        const timer = window.setTimeout(() => {
            let message = "Loading messages";
            if (message === lastMessageRef.current) message += "\u00A0";
            lastMessageRef.current = message;
            node.textContent = message;
        }, 100);
        return () => {
            window.clearTimeout(timer);
            node.textContent = "";
        };
    }, [isLoading]);

    return <p ref={statusRef} className="sr-only" role="status" />;
}

export function MessageListSkeleton() {
    return (
        <div
            aria-busy="true"
            aria-hidden="true"
            inert
            className="chat-skeleton flex flex-1 flex-col overflow-hidden px-2 py-3 sm:px-3 sm:py-4"
        >
            <div className="flex min-w-0 flex-1 flex-col">
                <div className="my-3 flex justify-center">
                    <div data-skeleton-shape="bg" className="h-3 w-20 rounded-full" />
                </div>
                {SKELETON_MESSAGES.map((message) => {
                    const isOwn = message.role === "me";
                    const shapeVariant = isOwn ? "outgoing" : "surface";
                    return (
                        <div key={message.id} className={`flex flex-col ${message.spacingClass}`}>
                            <div className={`flex w-full ${isOwn ? "justify-end" : "justify-start"}`}>
                                <div className={`flex max-w-[min(80%,26rem)] sm:max-w-[min(75%,26rem)] ${isOwn ? "justify-end" : "justify-start"}`}>
                                    <div
                                        data-skeleton-bubble={isOwn ? "outgoing" : undefined}
                                        className={`min-w-0 rounded-2xl ${message.cornerClass} ${message.widthClass} max-w-full px-3 py-2 sm:px-3.5 ${
                                            isOwn ? "" : "bg-surface"
                                        }`}
                                    >
                                        <div className="flex flex-col gap-1.5">
                                            {message.lines.map((lineWidth, index) => (
                                                <div
                                                    key={index}
                                                    data-skeleton-shape={shapeVariant}
                                                    className={`h-3.5 max-w-full rounded-full ${lineWidth}`}
                                                />
                                            ))}
                                        </div>
                                        {message.showTime && (
                                            <div
                                                data-skeleton-shape={shapeVariant}
                                                className="mt-2 h-2.5 w-11 rounded-full"
                                            />
                                        )}
                                    </div>
                                </div>
                            </div>
                            {message.showRead && (
                                <div
                                    data-skeleton-shape="bg"
                                    className="mt-1 mr-2 h-2.5 w-8 self-end rounded-full"
                                />
                            )}
                        </div>
                    );
                })}
            </div>
        </div>
    );
}
