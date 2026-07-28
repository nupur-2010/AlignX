import * as Y from "yjs";

const boardDocs = new Map();

export const getOrCreateBoardDoc = (boardId) => {
  if (boardDocs.has(boardId)) {
    return boardDocs.get(boardId);
  }

  const yDoc = new Y.Doc();

  const doc = {
    yDoc,
    awareness: new Map(),
    connections: new Set(),
    lastModified: Date.now(),
  };

  boardDocs.set(boardId, doc);
  return doc;
};

export const applyUpdateToBoardDoc = (boardId, update) => {
  const doc = boardDocs.get(boardId);
  if (!doc) return;

  const uint8 = update instanceof Buffer ? new Uint8Array(update) : new Uint8Array(update);
  Y.applyUpdate(doc.yDoc, uint8);
  doc.lastModified = Date.now();
};

export const getBoardState = (boardId) => {
  const doc = boardDocs.get(boardId);
  if (!doc) return null;
  return Buffer.from(Y.encodeStateAsUpdate(doc.yDoc));
};

export const getBoardStateVector = (boardId) => {
  const doc = boardDocs.get(boardId);
  if (!doc) return null;
  return Buffer.from(Y.encodeStateVector(doc.yDoc));
};

export const initializeBoardDoc = (boardId) => {
  return getOrCreateBoardDoc(boardId);
};

export const deleteBoardDoc = (boardId) => {
  const doc = boardDocs.get(boardId);
  if (doc) {
    doc.yDoc.destroy();
    boardDocs.delete(boardId);
  }
};

export const addConnection = (boardId, socketId) => {
  const doc = boardDocs.get(boardId);
  if (doc) {
    doc.connections.add(socketId);
  }
};

export const removeConnection = (boardId, socketId) => {
  const doc = boardDocs.get(boardId);
  if (doc) {
    doc.connections.delete(socketId);
    if (doc.connections.size === 0) {
      doc.yDoc.destroy();
      boardDocs.delete(boardId);
    }
  }
};

export const getConnectionCount = (boardId) => {
  const doc = boardDocs.get(boardId);
  return doc ? doc.connections.size : 0;
};

export const setAwarenessState = (boardId, socketId, state) => {
  const doc = boardDocs.get(boardId);
  if (doc) {
    doc.awareness.set(socketId, state);
  }
};

export const removeAwarenessState = (boardId, socketId) => {
  const doc = boardDocs.get(boardId);
  if (doc) {
    doc.awareness.delete(socketId);
  }
};

export const getAwarenessStates = (boardId) => {
  const doc = boardDocs.get(boardId);
  if (!doc) return [];
  return Array.from(doc.awareness.entries()).map(([, state]) => state);
};
