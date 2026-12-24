import { useAuthUser } from "@/features/auth";

export function useChatViewerId() {
    return useAuthUser().data?._id;
}
