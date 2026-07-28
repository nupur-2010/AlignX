import { useEffect, useRef, useState, useCallback } from "react";
import { io } from "socket.io-client";
import { getSocketToken } from "./useSocket.js";

let boardSocket = null;

export const useBoardSocket = ({ boardId, user }) => {
  const [connectedUsers, setConnectedUsers] = useState([]);
  const socketRef = useRef(null);

  const getToken = getSocketToken;

  useEffect(() => {
    if (!boardId || !user) return;
    const token = getToken();
    if (!token) return;

    if (!boardSocket) {
      boardSocket = io(`${import.meta.env.VITE_BACKEND_URL}/board`, {
        auth: { token },
        transports: ["websocket"],
        withCredentials: true,
      });
    }
    const socket = boardSocket;
    socketRef.current = socket;

    socket.emit("join-board", { boardId });

    const handleUserJoined = ({ userId, username, color }) => {
      setConnectedUsers((prev) => {
        if (prev.some((u) => u.userId === userId)) return prev;
        return [...prev, { userId, username, color }];
      });
    };

    const handleUserLeft = ({ userId }) => {
      setConnectedUsers((prev) => prev.filter((u) => u.userId !== userId));
    };

    socket.on("board-user-joined", handleUserJoined);
    socket.on("board-user-left", handleUserLeft);

    return () => {
      socket.emit("leave-board", { boardId });
      socket.off("board-user-joined", handleUserJoined);
      socket.off("board-user-left", handleUserLeft);
    };
  }, [boardId, user?._id]);

  const emitCursorMove = useCallback((x, y) => {
    if (socketRef.current && boardId) {
      socketRef.current.emit("cursor-move", { boardId, x, y });
    }
  }, [boardId]);

  const emitShapeLock = useCallback((shapeId, locked) => {
    if (socketRef.current && boardId) {
      socketRef.current.emit("shape-lock-toggle", { boardId, shapeId, locked });
    }
  }, [boardId]);

  const emitBoardRename = useCallback((name) => {
    if (socketRef.current && boardId) {
      socketRef.current.emit("board-rename", { boardId, name });
    }
  }, [boardId]);

  return {
    connectedUsers,
    emitCursorMove,
    emitShapeLock,
    emitBoardRename,
  };
};
