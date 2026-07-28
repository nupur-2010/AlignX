import * as Y from "yjs";

export class YjsProvider {
  constructor(socket, boardId, ydoc) {
    this.doc = ydoc || new Y.Doc();
    this.socket = socket;
    this.boardId = boardId;
    this._onSyncComplete = null;
    this._syncCompleted = false;

    if (socket) {
      this._setupSync();
    }
  }

  _setupSync() {
    this._syncStep2Handler = ({ missing }) => {
      if (missing) {
        Y.applyUpdate(this.doc, new Uint8Array(missing));
      }
      this._syncCompleted = true;
      if (this._onSyncComplete) {
        this._onSyncComplete();
      }
    };

    this._yjsUpdateHandler = ({ update }) => {
      if (update) {
        Y.applyUpdate(this.doc, new Uint8Array(update));
      }
    };

    this._connectHandler = () => {
      this.socket.emit("yjs-sync-step1", { boardId: this.boardId });
    };

    this.socket.on("yjs-sync-step2", this._syncStep2Handler);
    this.socket.on("yjs-update", this._yjsUpdateHandler);

    this._docUpdateHandler = (update) => {
      if (this.socket?.connected) {
        this.socket.emit("yjs-update", {
          boardId: this.boardId,
          update: Array.from(update),
        });
      }
    };
    this.doc.on("update", this._docUpdateHandler);

    if (this.socket.connected) {
      this.socket.emit("yjs-sync-step1", { boardId: this.boardId });
    } else {
      this.socket.on("connect", this._connectHandler);
    }
  }

  setSocket(newSocket) {
    this.socket.off("yjs-sync-step2", this._syncStep2Handler);
    this.socket.off("yjs-update", this._yjsUpdateHandler);
    this.socket.off("connect", this._connectHandler);

    this.socket = newSocket;
    this._syncCompleted = false;

    this.socket.on("yjs-sync-step2", this._syncStep2Handler);
    this.socket.on("yjs-update", this._yjsUpdateHandler);

    this.socket.emit("yjs-sync-step1", { boardId: this.boardId });
  }

  getYdoc() {
    return this.doc;
  }

  destroy() {
    this.doc.off("update", this._docUpdateHandler);
    if (this.socket) {
      this.socket.off("yjs-sync-step2", this._syncStep2Handler);
      this.socket.off("yjs-update", this._yjsUpdateHandler);
      this.socket.off("connect", this._connectHandler);
    }
    this.doc.destroy();
  }
}
