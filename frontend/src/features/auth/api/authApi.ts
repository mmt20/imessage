import { axiosInstance } from "@/shared/lib/apiClient";
import type { AuthUser } from "../types";

export async function fetchCurrentUser(signal?: AbortSignal): Promise<AuthUser> {
    const res = await axiosInstance.get<{ message: string; user: AuthUser }>("/auth/check", { signal });
    return res.data.user;
}
