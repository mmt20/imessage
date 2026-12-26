import type { NextFunction, Request, Response } from "express";
import multer from "multer";

export function errorHandler(err: unknown, _req: Request, res: Response, next: NextFunction) {
    if (res.headersSent) {
        next(err);
        return;
    }

    if (err instanceof multer.MulterError) {
        if (err.code === "LIMIT_FILE_SIZE") {
            res.status(413).json({ message: "Attachment must be 25 MB or smaller" });
            return;
        }
        res.status(400).json({ message: err.message });
        return;
    }

    if (err instanceof SyntaxError && "status" in err && err.status === 400 && "body" in err) {
        res.status(400).json({ message: "Invalid JSON payload" });
        return;
    }

    if (err instanceof Error && err.message === "Only image and video uploads are allowed") {
        res.status(400).json({ message: err.message });
        return;
    }

    console.error("Unhandled error:", err);
    res.status(500).json({ message: "Internal server error" });
}
