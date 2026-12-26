import express from "express";
import { getUsersForSidebar, getConversationsForSidebar, getMessages, sendMessage, markMessagesAsRead } from "../controllers/message.controller.js";
import { protectRoute } from "../middleware/auth.middleware.js";
import { upload } from "../middleware/upload.middleware.js";
import { setMessageReaction } from "../controllers/reaction.controller.js";
import { deleteMessageForMe, editMessage, forwardMessage, searchMessages, unsendMessage } from "../controllers/messageManagement.controller.js";
import { getPinnedMessage, pinMessage, unpinConversation } from "../controllers/conversationPin.controller.js";

const router = express.Router();

router.get("/users", protectRoute, getUsersForSidebar);
router.get("/conversations", protectRoute, getConversationsForSidebar);
router.get("/conversations/:peerId/search", protectRoute, searchMessages);
router.get("/conversations/:peerId/pin", protectRoute, getPinnedMessage);
router.put("/conversations/:peerId/pin", protectRoute, pinMessage);
router.delete("/conversations/:peerId/pin", protectRoute, unpinConversation);
router.post("/send/:id", protectRoute, upload.single("media"), sendMessage);
router.post("/:id/read", protectRoute, markMessagesAsRead);
router.put("/:id/reaction", protectRoute, setMessageReaction);
router.patch("/:messageId", protectRoute, editMessage);
router.delete("/:messageId/for-me", protectRoute, deleteMessageForMe);
router.delete("/:messageId", protectRoute, unsendMessage);
router.post("/:messageId/forward", protectRoute, forwardMessage);
router.get("/:id", protectRoute, getMessages);
export default router;
