import { axiosInstance } from "./axios.js";

const createBoard = async ({ chatId, name = "Untitled", type = "canvas" }) => {
  const result = await axiosInstance.post("/board/", { chatId, name, type });
  return result.data;
};

const getBoardsByChat = async (chatId) => {
  const result = await axiosInstance.get(`/board/chat/${chatId}`);
  return result.data;
};

const getBoardById = async (boardId) => {
  const result = await axiosInstance.get(`/board/${boardId}`);
  return result.data;
};

const updateBoardName = async (boardId, name) => {
  const result = await axiosInstance.put(`/board/${boardId}`, { name });
  return result.data;
};

const saveBoardState = async (boardId, body) => {
  const result = await axiosInstance.put(`/board/${boardId}/state`, body);
  return result.data;
};

const saveBoardContent = async (boardId, content) => {
  const result = await axiosInstance.put(`/board/${boardId}/content`, { content });
  return result.data;
};

const deleteBoard = async (boardId) => {
  const result = await axiosInstance.delete(`/board/${boardId}`);
  return result.data;
};

const queryBoardAi = async (boardId, { query, history, snapshot, currentPageId }) => {
  const result = await axiosInstance.post(`/board/${boardId}/ai-query`, { query, history, snapshot, currentPageId });
  return result.data;
};

// ── Shared Resources ──
const getResources = async (boardId) => {
  const result = await axiosInstance.get(`/board/${boardId}/resources`);
  return result.data;
};

const uploadResource = async (boardId, formData) => {
  const result = await axiosInstance.post(`/board/${boardId}/resources`, formData, {
    headers: { "Content-Type": "multipart/form-data" },
  });
  return result.data;
};

const updateResourceNote = async (boardId, resourceId, note) => {
  const result = await axiosInstance.put(`/board/${boardId}/resources/${resourceId}`, { note });
  return result.data;
};

const deleteResource = async (boardId, resourceId) => {
  const result = await axiosInstance.delete(`/board/${boardId}/resources/${resourceId}`);
  return result.data;
};

// ── Sprint Tasks ──
const getSprintTasks = async (boardId) => {
  const result = await axiosInstance.get(`/board/${boardId}/sprint-tasks`);
  return result.data;
};

const createSprintTask = async (boardId, data) => {
  const result = await axiosInstance.post(`/board/${boardId}/sprint-tasks`, data);
  return result.data;
};

const updateSprintTask = async (boardId, taskId, data) => {
  const result = await axiosInstance.put(`/board/${boardId}/sprint-tasks/${taskId}`, data);
  return result.data;
};

const deleteSprintTask = async (boardId, taskId) => {
  const result = await axiosInstance.delete(`/board/${boardId}/sprint-tasks/${taskId}`);
  return result.data;
};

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
