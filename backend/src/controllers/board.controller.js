import { Board } from "../models/board.model.js";
import { Chat } from "../models/chat.model.js";
import { WorkspaceMessage } from "../models/workspaceMessage.model.js";
import { asyncHandler } from "../utils/async-handler.js";
import { APIerror } from "../utils/api-error.js";
import { APIresponse } from "../utils/api-response.js";
import { queryCanvasAi } from "../utils/groqai.js";
import cloudinary from "../utils/cloudinary.js";

const createBoard = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { chatId, name = "Untitled", type = "canvas" } = req.body;

  if (!chatId) throw new APIerror(400, "chatId is required");
  if (!["canvas", "document", "presentation"].includes(type))
    throw new APIerror(400, "Invalid board type");

  const chat = await Chat.findById(chatId);
  if (!chat) throw new APIerror(404, "Chat not found");

  const isParticipant = chat.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
  if (!isParticipant)
    throw new APIerror(403, "You are not a participant of this chat");

  const board = await Board.create({
    chatId,
    name,
    type,
    owner: userId,
  });

  const populated = await Board.findById(board._id)
    .populate("owner", "username")
    .lean();

  for (const p of (chat.participants || [])) {
    const uid = p.user?.toString();
    if (uid) global.io?.to(uid).emit("board:created", { board: populated });
  }

  return res
    .status(201)
    .json(new APIresponse(201, { board: populated }, "Board created successfully"));
});

const getBoardsByChat = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { chatId } = req.params;

  const chat = await Chat.findById(chatId);
  if (!chat) throw new APIerror(404, "Chat not found");

  const isParticipant = chat.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
  if (!isParticipant)
    throw new APIerror(403, "You are not a participant of this chat");

  const boards = await Board.find({ chatId })
    .populate("owner", "username fullname profilePhoto")
    .sort({ updatedAt: -1 });

  return res
    .status(200)
    .json(new APIresponse(200, { boards }, "Boards fetched successfully"));
});

const getBoardById = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId } = req.params;

  const board = await Board.findById(boardId)
    .populate("owner", "username fullname profilePhoto");

  if (!board) throw new APIerror(404, "Board not found");

  const chat = await Chat.findById(board.chatId);
  if (!chat) throw new APIerror(404, "Chat not found");

  const isParticipant = chat.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
  if (!isParticipant)
    throw new APIerror(403, "You are not a participant of this chat");

  return res
    .status(200)
    .json(new APIresponse(200, { board }, "Board fetched successfully"));
});

const updateBoardName = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId } = req.params;
  const { name } = req.body;

  if (!name?.trim()) throw new APIerror(400, "Name is required");

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  const chat = await Chat.findById(board.chatId);
  if (!chat) throw new APIerror(404, "Chat not found");

  const isParticipant = chat.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
  if (!isParticipant)
    throw new APIerror(403, "You are not a participant of this chat");

  board.name = name.trim();
  await board.save();

  for (const p of (chat.participants || [])) {
    const uid = p.user?.toString();
    if (uid) global.io?.to(uid).emit("board:renamed", { boardId, name: board.name });
  }

  return res
    .status(200)
    .json(new APIresponse(200, { board }, "Board name updated"));
});

const saveBoardState = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId } = req.params;
  const { yjsState } = req.body;

  if (!yjsState) throw new APIerror(400, "yjsState is required");

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  const chat = await Chat.findById(board.chatId);
  if (!chat) throw new APIerror(404, "Chat not found");

  const isParticipant = chat.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
  if (!isParticipant)
    throw new APIerror(403, "You are not a participant of this chat");

  board.yjsState = yjsState;
  await board.save();

  return res
    .status(200)
    .json(new APIresponse(200, { board }, "Board state saved"));
});

const saveBoardContent = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId } = req.params;
  const { content } = req.body;

  if (content === undefined) throw new APIerror(400, "content is required");

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  const chat = await Chat.findById(board.chatId);
  if (!chat) throw new APIerror(404, "Chat not found");

  const isParticipant = chat.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
  if (!isParticipant)
    throw new APIerror(403, "You are not a participant of this chat");

  board.content = content;
  await board.save();

  return res
    .status(200)
    .json(new APIresponse(200, { board }, "Board content saved"));
});

const deleteBoard = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId } = req.params;

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  if (board.owner.toString() !== userId.toString())
    throw new APIerror(403, "Only the owner can delete this board");

  const chat = await Chat.findById(board.chatId).select("participants");
  const chatId = board.chatId;
  for (const p of (chat?.participants || [])) {
    const uid = p.user?.toString();
    if (uid) global.io?.to(uid).emit("board:deleted", { boardId, chatId });
  }
  try {
    global.io?.of("/board").to(boardId).emit("board:deleted", { boardId, chatId });
  } catch (e) {
    console.error("Board delete broadcast error:", e);
  }

  await Board.findByIdAndDelete(boardId);

  return res
    .status(200)
    .json(new APIresponse(200, {}, "Board deleted successfully"));
});

const queryBoardAi = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId } = req.params;
  const { query, history, snapshot: liveSnapshot, currentPageId } = req.body;

  if (!query?.trim()) throw new APIerror(400, "Query is required");

  const board = await Board.findById(boardId).populate("sprintTasks.createdBy sprintTasks.assignedTo", "username fullname");
  if (!board) throw new APIerror(404, "Board not found");

  const chat = await Chat.findById(board.chatId);
  if (!chat) throw new APIerror(404, "Chat not found");

  const isParticipant = chat.participants.some(
    (p) => p.user.toString() === userId.toString()
  );
  if (!isParticipant)
    throw new APIerror(403, "You are not a participant of this chat");

  let snapshot = null;
  if (liveSnapshot) {
    if (typeof liveSnapshot === "string") {
      try { snapshot = JSON.parse(liveSnapshot); } catch {}
    } else {
      snapshot = liveSnapshot;
    }
  }

  function extractText(props) {
    if (props?.text) return props.text;
    if (props?.richText?.content) {
      const parts = [];
      (function walk(nodes) {
        for (const node of nodes) {
          if (node.type === "text" && node.text) parts.push(node.text);
          if (node.content) walk(node.content);
        }
      })(props.richText.content);
      return parts.length ? parts.join("\n") : undefined;
    }
    return undefined;
  }

  let canvasSummary = "No canvas data yet.";
  if (snapshot) {
    const store = snapshot.document?.store || snapshot.store;
    if (store) {
      const shapes = [];
      const assets = [];
      const usedAssetIds = new Set();
      for (const [key, val] of Object.entries(store)) {
        if (key.startsWith("instance:") || key.startsWith("camera:") ||
            key.startsWith("instance_presence:") || key.startsWith("instance_page_state:")) continue;
        if (currentPageId && val.typeName === "shape" && val.parentId !== currentPageId) continue;
        if (val.typeName === "shape") {
          const s = { id: key, type: val.type, x: val.x, y: val.y };
          const text = extractText(val.props);
          if (text) s.text = text;
          if (val.props?.code) s.code = (val.props.code || "").substring(0, 200);
          if (val.props?.language) s.language = val.props.language;
          if (val.props?.geo) s.geo = val.props.geo;
          if (val.props?.w) s.w = val.props.w;
          if (val.props?.h) s.h = val.props.h;
          if (val.props?.color) s.color = val.props.color;
          if (val.props?.assetId) usedAssetIds.add(val.props.assetId);
          if (val.type === "table" && val.props?.cellData) {
            try {
              const cells = JSON.parse(val.props.cellData);
              const texts = Object.values(cells).filter(v => v);
              if (texts.length) s.text = texts.join(" | ");
            } catch {}
          }
          shapes.push(s);
        } else if (val.typeName === "asset" && usedAssetIds.has(key)) {
          assets.push({ id: key, type: val.type, name: val.props?.name || "" });
        }
      }
      canvasSummary = JSON.stringify({ shapes, assets });
      if (canvasSummary.length > 10000) {
        const count = shapes.length;
        const types = {};
        shapes.forEach(s => { types[s.type] = (types[s.type] || 0) + 1; });
        const textShapes = shapes.filter(s => s.text || s.code).map(s => ({ type: s.type, text: (s.text || s.code || "").substring(0, 100) }));
        canvasSummary = JSON.stringify({ shapeCount: count, shapeTypes: types, textContent: textShapes, assets: assets.map(a => a.name) });
        if (canvasSummary.length > 10000) canvasSummary = canvasSummary.substring(0, 10000);
      }
    }
  }

  // Build sprint summary
  let sprintSummary = "No sprint tasks.";
  if (board.sprintTasks?.length > 0) {
    const labelMap = { todo: "To Do", in_progress: "In Progress", completed: "Completed" };
    const byStatus = { todo: [], in_progress: [], completed: [] };
    for (const task of board.sprintTasks) {
      const s = task.status || "todo";
      const creator = task.createdBy ? `@${task.createdBy.username || task.createdBy.fullname || "unknown"}` : "unknown";
      const assignee = task.assignedTo ? `@${task.assignedTo.username || task.assignedTo.fullname || "unknown"}` : "unassigned";
      const createdAt = task.createdAt ? new Date(task.createdAt).toISOString() : "unknown";
      const updatedAt = task.updatedAt ? new Date(task.updatedAt).toISOString() : "unknown";
      byStatus[s].push(
        `  Title: "${task.title}"\n` +
        `  Created by: ${creator}\n` +
        `  Assigned to: ${assignee}\n` +
        `  Created at: ${createdAt}\n` +
        `  Updated at: ${updatedAt}`
      );
    }
    const parts = [];
    for (const [key, label] of Object.entries(labelMap)) {
      if (byStatus[key].length) {
        parts.push(`Column: ${label}\n` + byStatus[key].join("\n\n"));
      }
    }
    sprintSummary = "[Sprint Tasks]\n\n" + parts.join("\n\n");
  }

  // Build discussion summary
  let discussionSummary = "No discussion messages.";
  try {
    const wsMessages = await WorkspaceMessage.find({ boardId })
      .sort({ createdAt: -1 })
      .limit(100)
      .populate("sender", "username fullname")
      .populate("mentions", "username fullname")
      .lean();
    if (wsMessages.length > 0) {
      discussionSummary = "[Team Discussion]\n";
      const lines = [];
      for (const msg of wsMessages.reverse()) {
        const sender = msg.sender?.username || msg.sender?.fullname || "unknown";
        const mentions = msg.mentions?.length
          ? msg.mentions.map(m => `@${m.username || m.fullname || "unknown"}`).join(", ")
          : "none";
        const sentAt = msg.createdAt ? new Date(msg.createdAt).toISOString() : "unknown";
        lines.push(
          `  @${sender}: "${msg.content}"\n` +
          `  Mentions: ${mentions}\n` +
          `  Sent at: ${sentAt}`
        );
      }
      discussionSummary += "\n" + lines.join("\n\n");
    }
  } catch (e) {
    discussionSummary = "Unable to load discussion messages.";
  }

  const systemPrompt = `You are an expert visual reasoning assistant analyzing the TLDraw whiteboard "${board.name}".

Below is the full workspace context divided into three sections:

1. [Canvas] — shapes, text, and assets currently on the whiteboard.
2. [Sprint Tasks] — project management tasks organized by column (To Do, In Progress, Completed). Each task has a title, creator, assignee, and timestamps. "unassigned" means no one is assigned.
3. [Team Discussion] — recent workspace chat messages. Each message shows the sender, content, mentioned users, and timestamp.

Workspace Context:

[Canvas]
${canvasSummary}

${sprintSummary}

${discussionSummary}

User Question:
${query}

Answer based on ALL three sections above. Use the canvas for spatial/visual understanding, sprint tasks for project status, and discussion for recent conversation context. When answering about assignments, ownership, or people, rely on the sprint and discussion sections.

Interpret the canvas as a meaningful visual workspace, not a collection of shapes. Use both content and spatial reasoning to understand the board's purpose, structure, and underlying mental model. Infer relationships from proximity, grouping, alignment, containment, hierarchy, connectors, arrows, regions, and visual emphasis. Identify concepts, workflows, systems, architectures, timelines, dependencies, categories, and information flow represented by the layout. Reconstruct how ideas relate to each other and what the author is trying to communicate. Treat position and organization as meaningful signals that reveal context, importance, and intent. Answer using explicit information and reasonable inferences supported by the board's structure. Prioritize the overall meaning of the board over individual elements. Clearly distinguish inferred insights from direct observations when relevant. If information is insufficient, state what is missing. Provide a direct, well-structured answer focused only on the user's question using plain text without Markdown, lists, tables, JSON, or code blocks.`;

  const messages = [...(Array.isArray(history) ? history : []), { role: "user", content: query }];

  const reply = await queryCanvasAi(systemPrompt, messages);

  return res
    .status(200)
    .json(new APIresponse(200, { reply }, "AI response generated"));
});

// ── Shared Resources ──────────────────────────────────────────────────────────

const getResources = asyncHandler(async (req, res) => {
  const { boardId } = req.params;
  const board = await Board.findById(boardId).populate("resources.uploadedBy", "username fullname profilePhoto");
  if (!board) throw new APIerror(404, "Board not found");
  return res.status(200).json(new APIresponse(200, { resources: board.resources }, "Resources fetched"));
});

const uploadResource = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId } = req.params;
  const { note } = req.body;

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  const chat = await Chat.findById(board.chatId);
  if (!chat) throw new APIerror(404, "Chat not found");
  const isParticipant = chat.participants.some(p => p.user.toString() === userId.toString());
  if (!isParticipant) throw new APIerror(403, "You are not a participant of this chat");

  if (!req.file) throw new APIerror(400, "File is required");

  const resource = {
    uploadedBy: userId,
    fileName: req.file.originalname,
    fileUrl: req.file.path,
    fileType: req.file.mimetype,
    filePublicId: req.file.filename || req.file.public_id || "",
    note: (note || "").trim().slice(0, 500),
  };

  board.resources.push(resource);
  await board.save();

  const added = board.resources[board.resources.length - 1];
  const populated = await Board.populate(added, { path: "uploadedBy", select: "username fullname profilePhoto" });

  try { global.io?.of("/board").to(boardId).emit("resource:added", { resource: populated }); } catch {}

  return res.status(201).json(new APIresponse(201, { resource: populated }, "Resource uploaded"));
});

const updateResourceNote = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId, resourceId } = req.params;
  const { note } = req.body;

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  const resource = board.resources.id(resourceId);
  if (!resource) throw new APIerror(404, "Resource not found");
  if (resource.uploadedBy.toString() !== userId.toString())
    throw new APIerror(403, "Only the uploader can edit this resource");

  resource.note = (note || "").trim().slice(0, 500);
  resource.updatedAt = new Date();
  await board.save();

  const populated = await Board.populate(resource, { path: "uploadedBy", select: "username fullname profilePhoto" });

  try { global.io?.of("/board").to(boardId).emit("resource:updated", { resource: populated }); } catch {}

  return res.status(200).json(new APIresponse(200, { resource: populated }, "Resource note updated"));
});

const deleteResource = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId, resourceId } = req.params;

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  const resource = board.resources.id(resourceId);
  if (!resource) throw new APIerror(404, "Resource not found");
  if (resource.uploadedBy.toString() !== userId.toString())
    throw new APIerror(403, "Only the uploader can delete this resource");

  if (resource.filePublicId) {
    try { await cloudinary.uploader.destroy(resource.filePublicId); } catch {}
  }

  board.resources.pull(resourceId);
  await board.save();

  try { global.io?.of("/board").to(boardId).emit("resource:deleted", { resourceId }); } catch {}

  return res.status(200).json(new APIresponse(200, {}, "Resource deleted"));
});

// ── Sprint Tasks ──────────────────────────────────────────────────────────────

const getSprintTasks = asyncHandler(async (req, res) => {
  const { boardId } = req.params;
  const board = await Board.findById(boardId).populate("sprintTasks.createdBy sprintTasks.assignedTo", "username fullname profilePhoto");
  if (!board) throw new APIerror(404, "Board not found");
  const sorted = (board.sprintTasks || []).sort((a, b) => a.order - b.order);
  return res.status(200).json(new APIresponse(200, { tasks: sorted }, "Sprint tasks fetched"));
});

const createSprintTask = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId } = req.params;
  const { title, status, assignedTo } = req.body;

  if (!title?.trim()) throw new APIerror(400, "Title is required");

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  const chat = await Chat.findById(board.chatId);
  if (!chat) throw new APIerror(404, "Chat not found");
  const isParticipant = chat.participants.some(p => p.user.toString() === userId.toString());
  if (!isParticipant) throw new APIerror(403, "You are not a participant of this chat");

  const maxOrder = Math.max(0, ...board.sprintTasks.filter(t => t.status === (status || "todo")).map(t => t.order));
  const task = {
    createdBy: userId,
    title: title.trim().slice(0, 200),
    status: status || "todo",
    order: maxOrder + 1,
  };
  if (assignedTo) task.assignedTo = assignedTo;

  board.sprintTasks.push(task);
  await board.save();

  const added = board.sprintTasks[board.sprintTasks.length - 1];
  const populated = await Board.populate(added, { path: "createdBy assignedTo", select: "username fullname profilePhoto" });

  try { global.io?.of("/board").to(boardId).emit("sprint:task-added", { task: populated }); } catch {}

  return res.status(201).json(new APIresponse(201, { task: populated }, "Task created"));
});

const updateSprintTask = asyncHandler(async (req, res) => {
  const userId = req.user._id;
  const { boardId, taskId } = req.params;
  const { title, status, order, assignedTo } = req.body;

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  const chat = await Chat.findById(board.chatId);
  if (!chat) throw new APIerror(404, "Chat not found");
  const isParticipant = chat.participants.some(p => p.user.toString() === userId.toString());
  if (!isParticipant) throw new APIerror(403, "You are not a participant of this chat");

  const task = board.sprintTasks.id(taskId);
  if (!task) throw new APIerror(404, "Task not found");

  if (title !== undefined) task.title = title.trim().slice(0, 200);
  if (status !== undefined) task.status = status;
  if (order !== undefined) task.order = order;
  if (assignedTo !== undefined) task.assignedTo = assignedTo || null;
  task.updatedAt = new Date();
  await board.save();

  const populated = await Board.populate(task, { path: "createdBy assignedTo", select: "username fullname profilePhoto" });

  try { global.io?.of("/board").to(boardId).emit("sprint:task-updated", { task: populated }); } catch {}

  return res.status(200).json(new APIresponse(200, { task: populated }, "Task updated"));
});

const deleteSprintTask = asyncHandler(async (req, res) => {
  const { boardId, taskId } = req.params;

  const board = await Board.findById(boardId);
  if (!board) throw new APIerror(404, "Board not found");

  board.sprintTasks.pull(taskId);
  await board.save();

  try { global.io?.of("/board").to(boardId).emit("sprint:task-deleted", { taskId }); } catch {}

  return res.status(200).json(new APIresponse(200, {}, "Task deleted"));
});

export {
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
};