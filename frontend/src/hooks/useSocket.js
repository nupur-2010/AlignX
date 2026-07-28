import { io } from "socket.io-client";
import { useState, useEffect } from "react";
import { axiosInstance } from "../lib/axios";

let socket = null;
let currentToken = null;
let refreshTimer = null;
let retryDelay = 1000;
const MAX_RETRY_DELAY = 30000;
const SOCKET_TOKEN_REFRESH_INTERVAL = 3 * 60 * 1000;

const BASE = import.meta.env.VITE_BACKEND_URL;

async function fetchToken() {
  try {
    const res = await axiosInstance.get("/user/socket-token");
    currentToken = res.data.data.socketToken;
    retryDelay = 1000;

    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(fetchToken, SOCKET_TOKEN_REFRESH_INTERVAL);

    if (!socket?.connected) {
      reconnectSocket();
    }

    return currentToken;
  } catch {
    currentToken = null;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(fetchToken, retryDelay);
    retryDelay = Math.min(retryDelay * 2, MAX_RETRY_DELAY);
    return null;
  }
}

function reconnectSocket() {
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
  }

  if (!currentToken) return null;

  socket = io(BASE, {
    auth: { token: currentToken },
    transports: ["websocket"],
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 30000,
  });

  socket.on("connect_error", (error) => {
    if (error.message === "Unauthorized") {
      fetchToken();
    }
  });

  attachSocketEvents(socket);
  notify();
  return socket;
}

export async function initSocket() {
  const token = await fetchToken();
  if (!token) { notify(); return null; }
  if (socket) socket.disconnect();
  socket = io(BASE, {
    auth: { token },
    transports: ["websocket"],
    withCredentials: true,
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 1000,
    reconnectionDelayMax: 30000,
  });

  socket.on("connect_error", (error) => {
    if (error.message === "Unauthorized") {
      fetchToken();
    }
  });

  attachSocketEvents(socket);
  notify();
  return socket;
}

export function destroySocket() {
  clearTimeout(refreshTimer);
  if (socket) {
    socket.removeAllListeners();
    socket.disconnect();
    socket = null;
  }
  currentToken = null;
  retryDelay = 1000;
}

export function getSocketToken() {
  return currentToken;
}

// ── Hook ──
let listeners = new Set();
function notify() { listeners.forEach((fn) => fn(socket)); }

function attachSocketEvents(s) {
  s.off("connect", notify);
  s.off("disconnect", notify);
  s.on("connect", notify);
  s.on("disconnect", notify);
}

export const useSocket = () => {
  const [sock, setSock] = useState(socket);

  useEffect(() => {
    listeners.add(setSock);
    if (!socket) initSocket().then(notify);
    return () => { listeners.delete(setSock); };
  }, []);

  return sock;
};
