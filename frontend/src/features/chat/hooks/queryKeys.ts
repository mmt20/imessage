export const chatKeys = {
    all: (viewerId: string) => ["chat", viewerId] as const,
    users: (viewerId: string) => [...chatKeys.all(viewerId), "users"] as const,
    conversations: (viewerId: string) => [...chatKeys.all(viewerId), "conversations"] as const,
    messages: (viewerId: string, peerUserId: string) => [...chatKeys.all(viewerId), "messages", peerUserId] as const,
    history: (viewerId: string, peerUserId: string) => [...chatKeys.all(viewerId), "history", peerUserId] as const,
    pin: (viewerId: string, peerUserId: string) => [...chatKeys.all(viewerId), "pin", peerUserId] as const,
};
