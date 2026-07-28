import { Router } from "express";
import { verifyJWT } from "../middlewares/user.middleware.js";
import {
  createMeeting,
  getMeetingsForChat,
  cancelMeeting,
  startMeeting,
  getUpcomingMeetings,
  deleteCompletedMeetings,
} from "../controllers/meeting.controller.js";

const router = Router();

router.route("/create").post(verifyJWT, createMeeting);
router.route("/get-for-chat/:chatId").get(verifyJWT, getMeetingsForChat);
router.route("/cancel/:meetingId").put(verifyJWT, cancelMeeting);
router.route("/start/:meetingId").post(verifyJWT, startMeeting);
router.route("/upcoming").get(verifyJWT, getUpcomingMeetings);
router.route("/cleanup/:chatId").post(verifyJWT, deleteCompletedMeetings);

export default router;
