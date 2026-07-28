import { Router } from "express";
import {
    sendMessage,
    markAsSeen,
    deleteMessage,
    editMessage,
    searchMessages,
    semanticSearchMessages,
} from "../controllers/message.controller.js";
import { verifyJWT } from "../middlewares/user.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";

const router = Router();

router
    .route("/send/:chatId")
    .post(verifyJWT, upload.single("file"), sendMessage);
router.route("/mark-seen/:chatId").post(verifyJWT, markAsSeen);
router.route("/delete").post(verifyJWT, deleteMessage);
router.route("/edit").post(verifyJWT, editMessage);
router.route("/search").get(verifyJWT, searchMessages);
router.route("/semantic-search").get(verifyJWT, semanticSearchMessages);

export default router;
