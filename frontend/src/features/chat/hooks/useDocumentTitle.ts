import { useEffect } from "react";
import { APP_NAME } from "@/shared/components/AppLogo";
import { useConversationsQuery } from "./useConversationsQuery";

export function useDocumentTitle() {
    const { data } = useConversationsQuery();
    const unread = (data ?? []).reduce((total, conversation) => total + (conversation.unreadCount ?? 0), 0);
    useEffect(() => {
        document.title = unread > 0 ? `(${unread > 99 ? "99+" : unread}) ${APP_NAME}` : APP_NAME;
        return () => { document.title = APP_NAME; };
    }, [unread]);
}
