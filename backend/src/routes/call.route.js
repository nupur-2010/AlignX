import { Router } from "express";
import {
    getCallHistory,
    getUserAnalytics,
    getPerChatAnalytics,
} from "../controllers/call.controller.js";
import { verifyJWT } from "../middlewares/user.middleware.js";

const router = Router();

router.route("/get-history").get(verifyJWT, getCallHistory);
router.route("/user-analytics").get(verifyJWT, getUserAnalytics);
router.route("/per-chat-analytics").post(verifyJWT, getPerChatAnalytics);

export default router;
