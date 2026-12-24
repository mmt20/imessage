import express from "express";
import { getUsersForSidebar, getConversationsForSidebar, getMessages, sendMessage, markMessagesAsRead } from "../controllers/message.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { upload } from "../middleware/upload.middleware.js";

const router = express.Router();

router.get("/users", protectRoute, getUsersForSidebar);
router.get("/conversations", protectRoute, getConversationsForSidebar);
router.get("/:id", protectRoute, getMessages);
router.post("/:id/read", protectRoute, markMessagesAsRead);
router.post("/send/:id", upload.single("media"), protectRoute, sendMessage);
export default router;
