import mongoose from "mongoose";
import {
    getOrCreateBoardDoc,
    addConnection,
    removeConnection,
    setAwarenessState,
    removeAwarenessState,
    getAwarenessStates,
    applyUpdateToBoardDoc,
    getBoardState,
    getBoardStateVector,
} from "./boardDocManager.js";
import { WorkspaceMessage } from "../models/workspaceMessage.model.js";
import {
    getOrCreateRoom,
    getState,
    searchYouTubeMusic,
    addSong,
    voteSong,
    setPlayback,
    skipNext,
    skipPrevious,
    removeSong,
    songEnded,
    seekTo,
    transferOwnership,
    restoreOwnership,
    clearRoom,
    addRoomUser,
    removeRoomUser,
} from "./musicManager.js";

export const setupBoardSocket = (boardIo) => {
    const boardColors = ["#3b82f6","#ef4444","#22c55e","#f59e0b","#8b5cf6","#06b6d4","#ec4899","#14b8a6"];
    const boardOnlineUsers = new Map();

    const emitToBoardUser = (userId, event, ...args) => {
        const sockets = boardOnlineUsers.get(userId);
        if (!sockets || sockets.size === 0) return;
        for (const sid of sockets) {
            boardIo.to(sid).emit(event, ...args);
        }
    };

    boardIo.on("connection", (socket) => {
        const user = socket.user;
        if (!user) return socket.disconnect();

        const uid = user._id.toString();
        if (!boardOnlineUsers.has(uid)) {
            boardOnlineUsers.set(uid, new Set());
        }
        boardOnlineUsers.get(uid).add(socket.id);

        let currentBoardId = null;
        const color = boardColors[Math.floor(Math.random() * boardColors.length)];
        socket.data.boardColor = color;

        socket.on("join-board", async ({ boardId }) => {
            try {
                if (!boardId) return;

                if (currentBoardId && currentBoardId !== boardId) {
                    removeConnection(currentBoardId, socket.id);
                    socket.leave(currentBoardId);
                    removeAwarenessState(currentBoardId, socket.id);
                    socket.to(currentBoardId).emit("board-user-left", {
                        userId: user._id.toString(),
                    });
                }

                currentBoardId = boardId;
                socket.data.boardId = boardId;
                socket.join(boardId);

                addRoomUser(boardId, user._id.toString(), user.username);

                const doc = getOrCreateBoardDoc(boardId);
                addConnection(boardId, socket.id);

                const awarenessState = {
                    userId: user._id.toString(),
                    username: user.username,
                    color,
                    cursor: null,
                };
                setAwarenessState(boardId, socket.id, awarenessState);

                socket.emit("sync-state", { snapshot: null });

                const awarenessStates = getAwarenessStates(boardId);
                socket.emit("awareness-states", { states: awarenessStates });

                socket.to(boardId).emit("board-user-joined", {
                    userId: user._id.toString(),
                    username: user.username,
                    color,
                    awarenessState,
                });

                restoreOwnership(boardIo, boardId, user._id.toString(), user.username);

                const musicState = getState(boardId);
                if (musicState) {
                    socket.emit("music:state", musicState);
                } else {
                    getOrCreateRoom(boardId, null).catch(() => {});
                }
            } catch (err) {
                console.error("join-board error:", err);
            }
        });

        socket.on("leave-board", async ({ boardId }) => {
            try {
                if (!boardId) return;
                currentBoardId = null;
                socket.data.boardId = null;
                socket.leave(boardId);
                removeConnection(boardId, socket.id);
                removeAwarenessState(boardId, socket.id);
                removeRoomUser(boardId, user._id.toString());

                transferOwnership(boardIo, boardId, user._id.toString());

                boardIo.to(boardId).emit("board-user-left", {
                    userId: user._id.toString(),
                });

                const sockRoom = boardIo.adapter.rooms?.get(boardId);
                if (!sockRoom || sockRoom.size === 0) {
                    await clearRoom(boardIo, boardId);
                }
            } catch (err) {
                console.error("leave-board error:", err);
            }
        });

        // Receive snapshot update from a client and broadcast to others
        socket.on("snapshot-update", ({ boardId, snapshot }) => {
            if (!boardId || !snapshot) return;
            // Broadcast to all OTHER clients in the room
            socket.to(boardId).emit("snapshot-update", { snapshot });
        });

        // ── Yjs CRDT sync ──
        socket.on("yjs-sync-step1", ({ boardId, stateVector }) => {
            if (!boardId) return;
            getOrCreateBoardDoc(boardId);
            const missing = getBoardState(boardId);
            if (missing) {
                socket.emit("yjs-sync-step2", { missing: Array.from(missing) });
            }
        });

        socket.on("yjs-update", ({ boardId, update }) => {
            if (!boardId || !update) return;
            applyUpdateToBoardDoc(boardId, Buffer.from(update));
            socket.to(boardId).emit("yjs-update", { update });
        });

        // Cursor movement
        socket.on("cursor-move", ({ boardId, x, y, pageId }) => {
            if (!boardId) return;
            socket.to(boardId).emit("cursor-moved", {
                userId: user._id.toString(),
                username: user.username,
                color: socket.data.boardColor,
                x,
                y,
                pageId,
            });
        });

        // Code editor real-time sync
        socket.on("code-editor-update", ({ boardId, shapeId, code, language }) => {
            if (!boardId || !shapeId) return;
            socket.to(boardId).emit("code-editor-update", {
                shapeId, code, language, userId: user._id.toString(),
            });
        });

        // Shape lock toggle
        socket.on("shape-lock-toggle", ({ boardId, shapeId, locked }) => {
            if (!boardId) return;
            socket.to(boardId).emit("shape-locked", {
                shapeId,
                locked,
                lockedBy: user._id.toString(),
                lockedByUsername: user.username,
            });
        });

        // Board rename
        socket.on("board-rename", ({ boardId, name }) => {
            if (!boardId) return;
            socket.to(boardId).emit("board-renamed", { name, renamedBy: user.username });
        });

        // ── Workspace Talks — Discussion ──
        socket.on("workspace:send", ({ boardId, content, mentions }) => {
            if (!boardId || !content?.trim()) return;
            const trimmed = content.trim().slice(0, 300);
            const mentionIds = Array.isArray(mentions) ? mentions : [];

            // Generate ObjectId synchronously — no DB call needed
            const msgId = new mongoose.Types.ObjectId();
            const now = new Date();

            boardIo.to(boardId).emit("workspace:message", {
                _id: msgId.toString(),
                sender: { _id: user._id.toString(), username: user.username },
                content: trimmed,
                mentions: mentionIds,
                createdAt: now,
            });

            // Only send mention notification to the mentioned user's sockets (not the sender, not everyone)
            for (const mentionedId of mentionIds) {
                const targetId = mentionedId.toString();
                if (targetId === uid) continue;
                emitToBoardUser(targetId, "workspace:mention", {
                    from: user.username,
                    toUserId: targetId,
                    content: trimmed,
                    boardId,
                    messageId: msgId.toString(),
                });
            }

            // Persist to DB in background (fire-and-forget)
            WorkspaceMessage.create({
                _id: msgId,
                boardId,
                sender: user._id,
                content: trimmed,
                mentions: mentionIds,
            }).catch(err => console.error("Failed to save message:", err));
        });

        socket.on("workspace:fetch", async ({ boardId }) => {
            if (!boardId) return;
            try {
                const messages = await WorkspaceMessage.find({ boardId })
                    .sort({ createdAt: -1 })
                    .limit(100)
                    .populate("sender", "username")
                    .lean();
                socket.emit("workspace:messages", {
                    messages: messages.reverse(),
                });
            } catch (err) {
                socket.emit("workspace:error", { message: "Failed to fetch messages" });
            }
        });

        // ── Workspace Talks — Announcements (ephemeral, no DB) ──
        socket.on("workspace:announce", ({ boardId, content }) => {
            if (!boardId || !content?.trim()) return;
            const trimmed = content.trim().slice(0, 150);
            boardIo.to(boardId).emit("workspace:announcement", {
                sender: user.username,
                senderId: user._id.toString(),
                content: trimmed,
            });
        });

        // ── Music ──────────────────────────────────────────────────────────
        socket.on("music:get-state", ({ boardId }) => {
            if (!boardId) return;
            const state = getState(boardId);
            if (state) socket.emit("music:state", state);
        });

        socket.on("music:search", async ({ query }) => {
            try {
                if (!query?.trim()) return;
                const results = await searchYouTubeMusic(query);
                socket.emit("music:search-results", { results });
            } catch (err) {
                console.error("music:search error:", err);
                socket.emit("music:search-results", { results: [] });
            }
        });

        socket.on("music:add", async ({ boardId, chatId, song }) => {
            if (!boardId || !song?.videoId) return;
            const result = await addSong(boardIo, boardId, chatId || socket.data.boardId, song, user);
            if (result === null) {
                socket.emit("music:add-error", { videoId: song.videoId, message: "Song is already in queue" });
            }
        });

        socket.on("music:vote", ({ boardId, songId, vote }) => {
            if (!boardId || !songId || (vote !== 1 && vote !== -1)) return;
            voteSong(boardIo, boardId, songId, user._id.toString(), vote);
        });

        socket.on("music:play", ({ boardId }) => {
            if (!boardId) return;
            setPlayback(boardIo, boardId, "play", user._id.toString());
        });

        socket.on("music:pause", ({ boardId }) => {
            if (!boardId) return;
            setPlayback(boardIo, boardId, "pause", user._id.toString());
        });

        socket.on("music:next", ({ boardId }) => {
            if (!boardId) return;
            skipNext(boardIo, boardId, user._id.toString());
        });

        socket.on("music:prev", ({ boardId }) => {
            if (!boardId) return;
            skipPrevious(boardIo, boardId, user._id.toString());
        });

        socket.on("music:remove", ({ boardId, songId }) => {
            if (!boardId || !songId) return;
            const state = getState(boardId);
            if (!state) return;
            const song = state.queue.find(s => s._id === songId || s.videoId === songId);
            if (!song || (song.owner.userId !== user._id.toString() && song.addedBy.userId !== user._id.toString())) return;
            removeSong(boardIo, boardId, songId);
        });

        socket.on("music:seek", ({ boardId, position }) => {
            if (!boardId || position === undefined) return;
            seekTo(boardIo, boardId, user._id.toString(), position);
        });

        socket.on("music:song-ended", ({ boardId }) => {
            if (!boardId) return;
            songEnded(boardIo, boardId);
        });

        socket.on("disconnect", () => {
            try {
                const sockets = boardOnlineUsers.get(uid);
                if (sockets) {
                    sockets.delete(socket.id);
                    if (sockets.size === 0) boardOnlineUsers.delete(uid);
                }
                if (currentBoardId) {
                    const bid = currentBoardId;
                    removeConnection(bid, socket.id);
                    removeAwarenessState(bid, socket.id);
                    removeRoomUser(bid, uid);

                    transferOwnership(boardIo, bid, uid);

                    boardIo.to(bid).emit("board-user-left", { userId: uid });

                    const sockRoom = boardIo.adapter.rooms?.get(bid);
                    if (!sockRoom || sockRoom.size === 0) {
                        clearRoom(boardIo, bid);
                    }
                }
            } catch (err) {
                console.error("board disconnect error:", err);
            }
        });
    });
};
