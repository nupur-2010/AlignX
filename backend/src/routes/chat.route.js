import { Router } from "express";
import {
    getChatById,
    getChat,
    getMyChats,
    getChatMessages,
    createGroup,
    updateGroupInfo,
    addMember,
    makeAdmin,
    leaveGroup,
    removeFromGroup,
    removeFromAdmin,
    getUnreadSummary,
} from "../controllers/chat.controller.js";
import { verifyJWT } from "../middlewares/user.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";

const router = Router();

router.route("/get-chat-byId/:chatId").get(verifyJWT, getChatById);
router.route("/get-chat/:otherUserId").get(verifyJWT, getChat);
router.route("/get-all-chats").get(verifyJWT, getMyChats);
router.route("/get-chat-messages/:chatId").get(verifyJWT, getChatMessages);
router.route("/create-group").post(verifyJWT, upload.single("groupPhoto"), createGroup);
router.route("/update-group").post(verifyJWT, upload.single("groupPhoto"), updateGroupInfo);
router.route("/add-member").post(verifyJWT, addMember);
router.route("/make-admin").post(verifyJWT, makeAdmin);
router.route("/leave-group").post(verifyJWT, leaveGroup);
router.route("/remove-user").post(verifyJWT, removeFromGroup);
router.route("/remove-admin").post(verifyJWT,removeFromAdmin);
router
    .route("/unread-summary/:chatId")
    .post(verifyJWT, getUnreadSummary);

export default router;
