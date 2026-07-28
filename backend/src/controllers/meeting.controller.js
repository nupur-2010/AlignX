import { Meeting } from "../models/meeting.model.js";
import { Chat } from "../models/chat.model.js";
import { APIresponse } from "../utils/api-response.js";
import { APIerror } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";

export const createMeeting = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { chatId, title, description, scheduledAt, duration, type } = req.body;

  if (!chatId || !title || !scheduledAt) {
    throw new APIerror(400, "chatId, title, and scheduledAt are required");
  }

  const chat = await Chat.findById(chatId);
  if (!chat) throw new APIerror(404, "Chat not found");
  if (!chat.participants.some((p) => (p.user?._id || p.user).toString() === userId.toString())) {
    throw new APIerror(403, "Not a participant of this chat");
  }

  const existing = await Meeting.findOne({
    chat: chatId,
    status: "scheduled",
  });
  if (existing) {
    throw new APIerror(
      400,
      "A meeting is already scheduled for this chat. Please wait for it to complete before scheduling a new one."
    );
  }

  const meeting = await Meeting.create({
    chat: chatId,
    scheduledBy: userId,
    title: title.trim(),
    description: description?.trim() || "",
    scheduledAt: new Date(scheduledAt),
    duration: duration || 30,
    type: type || "audio",
  });

  try { global.io.to(chatId.toString()).emit("meeting:scheduled", { chatId }); } catch (_) {}

  return res.status(201).json(new APIresponse(201, meeting, "Meeting scheduled"));
});

export const getMeetingsForChat = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { chatId } = req.params;

  const chat = await Chat.findById(chatId);
  if (!chat) throw new APIerror(404, "Chat not found");
  if (!chat.participants.some((p) => (p.user?._id || p.user).toString() === userId.toString())) {
    throw new APIerror(403, "Not a participant of this chat");
  }

  const now = new Date();
  const meetings = await Meeting.find({
    chat: chatId,
    status: "scheduled",
    scheduledAt: { $lte: new Date(now.getTime() + 1000 * 60 * 60 * 24 * 7) },
  })
    .populate("scheduledBy", "username fullname profilePhoto")
    .sort({ scheduledAt: 1 });

  const active = meetings.filter((m) => {
    const end = new Date(m.scheduledAt.getTime() + m.duration * 60000);
    return now <= end;
  });

  return res.status(200).json(new APIresponse(200, active, "Meetings fetched"));
});

export const cancelMeeting = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { meetingId } = req.params;

  const meeting = await Meeting.findById(meetingId);
  if (!meeting) throw new APIerror(404, "Meeting not found");
  if (meeting.scheduledBy.toString() !== userId.toString()) {
    throw new APIerror(403, "Only the scheduler can cancel this meeting");
  }

  meeting.status = "cancelled";
  await meeting.save();

  try { global.io.to(meeting.chat.toString()).emit("meeting:canceled", { chatId: meeting.chat }); } catch (_) {}

  return res.status(200).json(new APIresponse(200, meeting, "Meeting cancelled"));
});

export const startMeeting = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { meetingId } = req.params;

  const meeting = await Meeting.findById(meetingId);
  if (!meeting) throw new APIerror(404, "Meeting not found");
  if (meeting.scheduledBy.toString() !== userId.toString()) {
    throw new APIerror(403, "Only the scheduler can start this meeting");
  }
  if (meeting.status !== "scheduled") {
    throw new APIerror(400, "Meeting is not in scheduled status");
  }

  const now = Date.now();
  const start = meeting.scheduledAt.getTime();
  const end = start + meeting.duration * 60000;
  if (now < start) {
    throw new APIerror(400, "Meeting has not started yet");
  }
  if (now > end) {
    throw new APIerror(400, "Meeting has already ended");
  }

  meeting.status = "completed";
  await meeting.save();

  try { global.io.to(meeting.chat.toString()).emit("meeting:canceled", { chatId: meeting.chat }); } catch (_) {}

  return res.status(200).json(
    new APIresponse(200, {
      meetingId: meeting._id,
      chatId: meeting.chat,
      type: meeting.type,
    }, "Meeting started"),
  );
});

export const getUpcomingMeetings = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const userChats = await Chat.find({ "participants.user": userId }).select("_id");
  const chatIds = userChats.map(c => c._id);
  const meetings = await Meeting.find({
    status: "scheduled",
    scheduledAt: { $gte: new Date() },
    chat: { $in: chatIds }
  })
    .populate({
      path: "chat",
      select: "isGroup groupName groupPhoto participants",
      populate: { path: "participants.user", select: "username fullname profilePhoto" }
    })
    .populate("scheduledBy", "username fullname profilePhoto")
    .sort({ scheduledAt: 1 });
  return res.status(200).json(new APIresponse(200, meetings, "Upcoming meetings fetched"));
});

export const deleteCompletedMeetings = asyncHandler(async (req, res) => {
  const { chatId } = req.params;
  if (!chatId) throw new APIerror(400, "chatId required");
  await Meeting.deleteMany({ chat: chatId, status: "completed" });
  return res.status(200).json(new APIresponse(200, null, "Completed meetings cleaned up"));
});

export const removeCompletedMeetings = async (chatId) => {
  if (!chatId) return;
  await Meeting.deleteMany({ chat: chatId, status: "completed" });
};
