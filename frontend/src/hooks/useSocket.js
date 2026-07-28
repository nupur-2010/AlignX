import { io } from "socket.io-client";
import { useState, useEffect } from "react";

let socket = null;
let currentToken = null;
let refreshTimer = null;

const BASE = import.meta.env.VITE_BACKEND_URL;

async function fetchToken() {
  try {
    const res = await fetch(`${BASE}/api/v1/user/socket-token`, {
      credentials: "include",
    });
    if (!res.ok) throw new Error("No session");
    const json = await res.json();
    currentToken = json.data.socketToken;
    clearTimeout(refreshTimer);
    refreshTimer = setTimeout(fetchToken, 4 * 60 * 1000);
    return currentToken;
  } catch {
    currentToken = null;
    return null;
  }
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
  attachSocketEvents(socket);
  notify();
  return socket;
}

export function destroySocket() {
  clearTimeout(refreshTimer);
  if (socket) { socket.disconnect(); socket = null; }
  currentToken = null;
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
