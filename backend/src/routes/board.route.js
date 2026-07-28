import { Router } from "express";
import { verifyJWT } from "../middlewares/user.middleware.js";
import { upload } from "../middlewares/upload.middleware.js";
import {
  createBoard,
  getBoardsByChat,
  getBoardById,
  updateBoardName,
  saveBoardState,
  saveBoardContent,
  deleteBoard,
  queryBoardAi,
  getResources,
  uploadResource,
  updateResourceNote,
  deleteResource,
  getSprintTasks,
  createSprintTask,
  updateSprintTask,
  deleteSprintTask,
} from "../controllers/board.controller.js";

const router = Router();

router.route("/").post(verifyJWT, createBoard);
router.route("/:boardId").get(verifyJWT, getBoardById);
router.route("/:boardId").put(verifyJWT, updateBoardName);
router.route("/:boardId/state").put(verifyJWT, saveBoardState);
router.route("/:boardId/content").put(verifyJWT, saveBoardContent);
router.route("/:boardId").delete(verifyJWT, deleteBoard);
router.route("/:boardId/ai-query").post(verifyJWT, queryBoardAi);
router.route("/chat/:chatId").get(verifyJWT, getBoardsByChat);

// ── Shared Resources ──
router.route("/:boardId/resources").get(verifyJWT, getResources);
router.route("/:boardId/resources").post(verifyJWT, upload.single("file"), uploadResource);
router.route("/:boardId/resources/:resourceId").put(verifyJWT, updateResourceNote);
router.route("/:boardId/resources/:resourceId").delete(verifyJWT, deleteResource);

// ── Sprint Tasks ──
router.route("/:boardId/sprint-tasks").get(verifyJWT, getSprintTasks);
router.route("/:boardId/sprint-tasks").post(verifyJWT, createSprintTask);
router.route("/:boardId/sprint-tasks/:taskId").put(verifyJWT, updateSprintTask);
router.route("/:boardId/sprint-tasks/:taskId").delete(verifyJWT, deleteSprintTask);

export default router;