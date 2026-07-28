import mongoose from "mongoose";
import { MusicRoom } from "../models/musicRoom.model.js";
import { Board } from "../models/board.model.js";

const rooms = new Map();
const removalTimers = new Map();

const persist = async (boardId, data) => {
  try {
    await MusicRoom.updateOne({ boardId }, { $set: data }, { upsert: true });
  } catch (e) {
    console.error("MusicRoom persist error:", e);
  }
};

const broadcast = (boardIo, boardId, event, data) => {
  boardIo.to(boardId).emit(event, data);
};

const sortQueue = (queue, currentSongId) => {
  const playing = queue.filter(s => s.videoId === currentSongId);
  const rest = queue.filter(s => s.videoId !== currentSongId);
  rest.sort((a, b) => b.score - a.score || a.addedAt - b.addedAt);
  return [...playing, ...rest];
};

export const initMusicManager = async () => {
  const docs = await MusicRoom.find({}).lean();
  for (const doc of docs) {
    const room = {
      boardId: doc.boardId.toString(),
      chatId: doc.chatId?.toString() || "",
      queue: doc.queue.map(q => ({
        ...q,
        _id: q._id.toString(),
        addedBy: { ...q.addedBy, userId: q.addedBy.userId?.toString() },
        owner: { ...q.owner, userId: q.owner.userId?.toString() },
        votes: q.votes.map(v => ({ ...v, userId: v.userId.toString() })),
        addedAt: new Date(q.addedAt).getTime(),
        removalExpiresAt: q.removalExpiresAt ? new Date(q.removalExpiresAt).getTime() : null,
      })),
      currentSongId: doc.currentSongId,
      isPlaying: doc.isPlaying,
      currentTime: doc.currentTime,
      serverTimestamp: doc.serverTimestamp,
      connectedUsers: new Map(),
    };
    rooms.set(doc.boardId.toString(), room);
  }
};

export const getOrCreateRoom = async (boardId, chatId) => {
  if (rooms.has(boardId)) {
    const r = rooms.get(boardId);
    if (chatId && !r.chatId) r.chatId = chatId;
    return r;
  }
  let doc = await MusicRoom.findOne({ boardId }).lean();
  if (!doc) {
    if (!chatId) {
      const board = await Board.findById(boardId).select("chatId").lean();
      if (board) chatId = board.chatId.toString();
    }
    doc = await MusicRoom.create({ boardId, chatId, queue: [] });
  }
    const room = {
    boardId: doc.boardId.toString(),
    chatId: doc.chatId?.toString() || chatId || "",
    queue: (doc.queue || []).map(q => ({
      ...q,
      _id: q._id.toString(),
      addedBy: { ...q.addedBy, userId: q.addedBy.userId?.toString() },
      owner: { ...q.owner, userId: q.owner.userId?.toString() },
      votes: (q.votes || []).map(v => ({ ...v, userId: v.userId.toString() })),
      addedAt: new Date(q.addedAt).getTime(),
      removalExpiresAt: q.removalExpiresAt ? new Date(q.removalExpiresAt).getTime() : null,
    })),
    currentSongId: doc.currentSongId,
    isPlaying: doc.isPlaying,
    currentTime: doc.currentTime,
    serverTimestamp: doc.serverTimestamp,
    connectedUsers: new Map(),
  };
  rooms.set(boardId, room);
  return room;
};

export const getState = (boardId) => {
  const room = rooms.get(boardId);
  if (!room) return null;
  const sorted = sortQueue(room.queue, room.currentSongId);
  const currentSong = sorted.find(s => s.videoId === room.currentSongId) || null;
  return {
    currentSong,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
};

let ytmApi = null;

const getYtmApi = async () => {
  if (ytmApi) return ytmApi;
  const mod = await import('youtube-music-api');
  ytmApi = new mod.default();
  await ytmApi.initalize();
  return ytmApi;
};

export const searchYouTubeMusic = async (query) => {
  if (!query?.trim()) return [];
  try {
    const api = await getYtmApi();
    const results = await api.search(query.trim().slice(0, 100), 'song');
    if (!results?.content?.length) return [];
    return results.content
      .filter(r => r.type === 'song' && r.videoId)
      .map(r => ({
        videoId: r.videoId,
        title: r.name || "",
        thumbnail: r.thumbnails?.[r.thumbnails.length - 1]?.url || r.thumbnails?.[0]?.url || "",
        channelTitle: r.artist?.name || "",
        duration: Math.floor((r.duration || 0) / 1000),
      }))
      .slice(0, 10);
  } catch (e) {
    console.error("YouTube Music search error:", e);
    return [];
  }
};

export const addSong = async (boardIo, boardId, chatId, songData, user) => {
  const room = await getOrCreateRoom(boardId, chatId);
  if (room.queue.some(s => s.videoId === songData.videoId)) {
    return null;
  }
  const song = {
    _id: new mongoose.Types.ObjectId().toString(),
    videoId: songData.videoId,
    title: songData.title,
    thumbnail: songData.thumbnail || "",
    duration: songData.duration || 0,
    addedBy: { userId: user._id.toString(), username: user.username },
    owner: { userId: user._id.toString(), username: user.username },
    score: 1,
    votes: [],
    warning: false,
    removalExpiresAt: null,
    addedAt: Date.now(),
  };
  room.queue.push(song);

  if (!room.currentSongId) {
    room.currentSongId = song.videoId;
    room.isPlaying = false;
    room.currentTime = 0;
    room.serverTimestamp = Date.now();
  }

  const sorted = sortQueue(room.queue, room.currentSongId);
  const persistData = {
    queue: room.queue.map(s => ({
      ...s,
      addedAt: new Date(s.addedAt),
      removalExpiresAt: s.removalExpiresAt ? new Date(s.removalExpiresAt) : null,
    })),
    currentSongId: room.currentSongId,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
  };
  await persist(boardId, persistData);

  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);
};

export const voteSong = async (boardIo, boardId, songId, userId, voteValue) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  const song = room.queue.find(s => s._id === songId || s.videoId === songId);
  if (!song) return null;

  if (song.addedBy.userId === userId) return getState(boardId);

  if (song.votes.some(v => v.userId === userId)) return getState(boardId);

  const scoreDelta = voteValue === -1 ? -2 : 1;
  song.votes.push({ userId, vote: voteValue });
  song.score += scoreDelta;

  if (song.score <= 0 && !song.warning) {
    song.warning = true;
    song.removalExpiresAt = Date.now() + 60000;
    const key = `${boardId}:${song._id}`;
    const existing = removalTimers.get(key);
    if (existing) clearTimeout(existing);
    removalTimers.set(key, setTimeout(() => {
      removeSongInternal(boardIo, boardId, song._id, true);
    }, 60000));
    broadcast(boardIo, boardId, "music:countdown", {
      songId: song._id,
      title: song.title,
      thumbnail: song.thumbnail,
      addedBy: song.addedBy?.username || "unknown",
      removalExpiresAt: song.removalExpiresAt,
    });
  } else if (song.score > 0 && song.warning) {
    song.warning = false;
    song.removalExpiresAt = null;
    const key = `${boardId}:${song._id}`;
    const existing = removalTimers.get(key);
    if (existing) {
      clearTimeout(existing);
      removalTimers.delete(key);
      broadcast(boardIo, boardId, "music:countdown-cancelled", { songId: song._id });
    }
  }

  const sorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  const persistData = {
    queue: room.queue.map(s => ({
      ...s,
      addedAt: new Date(s.addedAt),
      removalExpiresAt: s.removalExpiresAt ? new Date(s.removalExpiresAt) : null,
    })),
  };
  await persist(boardId, persistData);

  return state;
};

const removeSongInternal = (boardIo, boardId, songId, fromTimer) => {
  const room = rooms.get(boardId);
  if (!room) return;

  const idx = room.queue.findIndex(s => s._id === songId || s.videoId === songId);
  if (idx === -1) return;

  const key = `${boardId}:${songId}`;
  const existing = removalTimers.get(key);
  if (existing) {
    clearTimeout(existing);
    removalTimers.delete(key);
    broadcast(boardIo, boardId, "music:countdown-cancelled", { songId });
  }

  const wasCurrent = room.queue[idx].videoId === room.currentSongId;
  room.queue.splice(idx, 1);

  if (wasCurrent) {
    if (room.queue.length > 0) {
      const next = room.queue.reduce((best, s) =>
        s.score > best.score || (s.score === best.score && s.addedAt < best.addedAt) ? s : best
      , room.queue[0]);
      room.currentSongId = next.videoId;
      room.isPlaying = false;
      room.currentTime = 0;
      room.serverTimestamp = Date.now();
    } else {
      room.currentSongId = null;
      room.isPlaying = false;
      room.currentTime = 0;
      room.serverTimestamp = Date.now();
    }
  }

  const sorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  const persistData = {
    queue: room.queue.map(s => ({
      ...s,
      addedAt: new Date(s.addedAt),
      removalExpiresAt: s.removalExpiresAt ? new Date(s.removalExpiresAt) : null,
    })),
    currentSongId: room.currentSongId,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
  };
  persist(boardId, persistData);
};

export const removeSong = (boardIo, boardId, songId) => {
  removeSongInternal(boardIo, boardId, songId, false);
};

export const setPlayback = (boardIo, boardId, action, userId) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  const currentSong = room.queue.find(s => s.videoId === room.currentSongId);
  if (!currentSong) return null;

  if (currentSong.owner.userId !== userId && currentSong.addedBy.userId !== userId) return null;

  switch (action) {
    case "play":
      room.isPlaying = true;
      room.serverTimestamp = Date.now();
      break;
    case "pause":
      room.currentTime += (Date.now() - room.serverTimestamp) / 1000;
      room.isPlaying = false;
      break;
    default:
      return null;
  }

  const sorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  persist(boardId, {
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
  });

  return state;
};

export const seekTo = (boardIo, boardId, userId, position) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  const currentSong = room.queue.find(s => s.videoId === room.currentSongId);
  if (!currentSong) return null;
  if (currentSong.owner.userId !== userId && currentSong.addedBy.userId !== userId) return null;

  room.currentTime = Math.max(0, position);
  room.serverTimestamp = Date.now();

  const sorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  persist(boardId, {
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
  });

  return state;
};

export const skipNext = (boardIo, boardId, userId) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  const currentSong = room.queue.find(s => s.videoId === room.currentSongId);
  if (!currentSong) return null;
  if (currentSong.owner.userId !== userId && currentSong.addedBy.userId !== userId) return null;

  const sorted = sortQueue(room.queue, room.currentSongId);
  const currentIdx = sorted.findIndex(s => s.videoId === room.currentSongId);

  if (currentIdx === -1) return null;

  const removedSong = sorted[currentIdx];
  const rmIdx = room.queue.findIndex(s => s._id === removedSong._id);
  const skipKey = `${boardId}:${removedSong._id}`;
  const skipTimer = removalTimers.get(skipKey);
  if (skipTimer) { clearTimeout(skipTimer); removalTimers.delete(skipKey); broadcast(boardIo, boardId, "music:countdown-cancelled", { songId: removedSong._id }); }
  if (rmIdx !== -1) room.queue.splice(rmIdx, 1);

  if (room.queue.length > 0) {
    const resorted = sortQueue(room.queue, null);
    const next = resorted.reduce((best, s) =>
      s.score > best.score || (s.score === best.score && s.addedAt < best.addedAt) ? s : best
    , resorted[0]);
    room.currentSongId = next.videoId;
    room.isPlaying = true;
    room.currentTime = 0;
    room.serverTimestamp = Date.now();
  } else {
    room.currentSongId = null;
    room.isPlaying = false;
    room.currentTime = 0;
    room.serverTimestamp = Date.now();
  }

  const finalSorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: finalSorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: finalSorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  persist(boardId, {
    queue: room.queue.map(s => ({
      ...s,
      addedAt: new Date(s.addedAt),
      removalExpiresAt: s.removalExpiresAt ? new Date(s.removalExpiresAt) : null,
    })),
    currentSongId: room.currentSongId,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
  });

  return state;
};

export const skipPrevious = (boardIo, boardId, userId) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  const currentSong = room.queue.find(s => s.videoId === room.currentSongId);
  if (!currentSong) return null;
  if (currentSong.owner.userId !== userId && currentSong.addedBy.userId !== userId) return null;

  room.currentTime = 0;
  room.serverTimestamp = Date.now();
  room.isPlaying = true;

  const sorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  persist(boardId, {
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    isPlaying: room.isPlaying,
  });

  return state;
};

export const songEnded = (boardIo, boardId) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  const songStillExists = room.queue.some(s => s.videoId === room.currentSongId);
  if (!room.currentSongId || !songStillExists) return null;

  const currentIdx = room.queue.findIndex(s => s.videoId === room.currentSongId);
  if (currentIdx !== -1) {
    const endedSong = room.queue[currentIdx];
    const endedKey = `${boardId}:${endedSong._id}`;
    const endedTimer = removalTimers.get(endedKey);
    if (endedTimer) { clearTimeout(endedTimer); removalTimers.delete(endedKey); broadcast(boardIo, boardId, "music:countdown-cancelled", { songId: endedSong._id }); }
    room.queue.splice(currentIdx, 1);
  }

  if (room.queue.length > 0) {
    const next = room.queue.reduce((best, s) =>
      s.score > best.score || (s.score === best.score && s.addedAt < best.addedAt) ? s : best
    , room.queue[0]);
    room.currentSongId = next.videoId;
    room.isPlaying = true;
    room.currentTime = 0;
    room.serverTimestamp = Date.now();
  } else {
    room.currentSongId = null;
    room.isPlaying = false;
    room.currentTime = 0;
    room.serverTimestamp = Date.now();
  }

  const sorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  persist(boardId, {
    queue: room.queue.map(s => ({
      ...s,
      addedAt: new Date(s.addedAt),
      removalExpiresAt: s.removalExpiresAt ? new Date(s.removalExpiresAt) : null,
    })),
    currentSongId: room.currentSongId,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
  });

  return state;
};

export const clearRoom = async (boardIo, boardId) => {
  const room = rooms.get(boardId);
  if (!room) return;

  for (const [key, timer] of removalTimers.entries()) {
    if (key.startsWith(`${boardId}:`)) {
      clearTimeout(timer);
      removalTimers.delete(key);
      const songId = key.slice(boardId.length + 1);
      broadcast(boardIo, boardId, "music:countdown-cancelled", { songId });
    }
  }

  room.queue = [];
  room.currentSongId = null;
  room.isPlaying = false;
  room.currentTime = 0;
  room.serverTimestamp = Date.now();

  const state = {
    currentSong: null,
    isPlaying: false,
    currentTime: 0,
    serverTimestamp: Date.now(),
    queue: [],
  };
  broadcast(boardIo, boardId, "music:state", state);

  try {
    await MusicRoom.deleteOne({ boardId });
  } catch (e) {
    console.error("MusicRoom clearRoom persist error:", e);
  }

  rooms.delete(boardId);
};

export const addRoomUser = (boardId, userId, username) => {
  let room = rooms.get(boardId);
  if (!room) {
    room = {
      boardId,
      chatId: "",
      queue: [],
      currentSongId: null,
      isPlaying: false,
      currentTime: 0,
      serverTimestamp: Date.now(),
      connectedUsers: new Map(),
    };
    rooms.set(boardId, room);
  }
  room.connectedUsers.set(userId, username);
};

export const removeRoomUser = (boardId, userId) => {
  const room = rooms.get(boardId);
  if (room) room.connectedUsers.delete(userId);
};

const findSuccessor = (boardId, excludeUserId) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  if (room.connectedUsers.size === 0) return null;

  for (const [uid, uname] of room.connectedUsers) {
    if (uid !== excludeUserId) {
      return { userId: uid, username: uname };
    }
  }
  return null;
};

export const transferOwnership = (boardIo, boardId, userId) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  const currentSong = room.queue.find(s => s.videoId === room.currentSongId);
  const isCurrentByUser = currentSong && (currentSong.addedBy.userId === userId || currentSong.owner.userId === userId);
  const hasOtherSongsByUser = room.queue.some(s => s.addedBy.userId === userId && s.videoId !== room.currentSongId);

  if (!isCurrentByUser && !hasOtherSongsByUser) return null;

  if (isCurrentByUser) {
    const successor = findSuccessor(boardId, userId);
    if (successor) {
      currentSong.owner = { userId: successor.userId, username: successor.username };
    }
  }

  const toRemove = room.queue.filter(s => s.addedBy.userId === userId && s.videoId !== room.currentSongId);
  for (const song of toRemove) {
    const key = `${boardId}:${song._id}`;
    const timer = removalTimers.get(key);
    if (timer) { clearTimeout(timer); removalTimers.delete(key); broadcast(boardIo, boardId, "music:countdown-cancelled", { songId: song._id }); }
    const idx = room.queue.findIndex(s => s._id === song._id);
    if (idx !== -1) room.queue.splice(idx, 1);
  }

  const sorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  persist(boardId, {
    queue: room.queue.map(s => ({
      ...s,
      addedAt: new Date(s.addedAt),
      removalExpiresAt: s.removalExpiresAt ? new Date(s.removalExpiresAt) : null,
    })),
    currentSongId: room.currentSongId,
  });

  return state;
};

export const restoreOwnership = (boardIo, boardId, userId, username) => {
  const room = rooms.get(boardId);
  if (!room) return null;

  const currentSong = room.queue.find(s => s.videoId === room.currentSongId);
  if (!currentSong) return null;
  if (currentSong.addedBy.userId !== userId) return null;
  if (currentSong.owner.userId === userId) return null;

  currentSong.owner = { userId, username };

  const sorted = sortQueue(room.queue, room.currentSongId);
  const state = {
    currentSong: sorted.find(s => s.videoId === room.currentSongId) || null,
    isPlaying: room.isPlaying,
    currentTime: room.currentTime,
    serverTimestamp: room.serverTimestamp,
    queue: sorted,
  };
  broadcast(boardIo, boardId, "music:state", state);

  persist(boardId, {
    queue: room.queue.map(s => ({
      ...s,
      addedAt: new Date(s.addedAt),
      removalExpiresAt: s.removalExpiresAt ? new Date(s.removalExpiresAt) : null,
    })),
    currentSongId: room.currentSongId,
  });

  return state;
};
