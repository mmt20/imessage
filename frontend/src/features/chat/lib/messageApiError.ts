import { isAxiosError } from "axios";
import type { MessageApiError } from "../types";

export function getMessageApiError(error: unknown, fallback: string): MessageApiError {
    const data = isAxiosError<Partial<MessageApiError>>(error) ? error.response?.data : undefined;
    return { code: typeof data?.code === "string" ? data.code : undefined,
        message: typeof data?.message === "string" && data.message ? data.message : fallback };
}
