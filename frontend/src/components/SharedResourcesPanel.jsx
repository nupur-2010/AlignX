import { useState, useRef, useEffect, useCallback } from "react";
import { ChevronRight, Upload, File, Trash2, Pencil, X, Check, FolderOpen, Image, FileText, FileAudio, FileVideo, Archive, Download } from "lucide-react";
import { getResources, uploadResource, updateResourceNote, deleteResource } from "../lib/boardApi.js";

const fileIcon = (type) => {
  if (!type) return <File className="w-4 h-4 text-[var(--ax-text-tertiary)]" />;
  if (type.startsWith("image")) return <Image className="w-4 h-4 text-emerald-400" />;
  if (type.startsWith("video")) return <FileVideo className="w-4 h-4 text-cyan-400" />;
  if (type.startsWith("audio")) return <FileAudio className="w-4 h-4 text-amber-400" />;
  if (type.includes("pdf") || type.includes("word") || type.includes("text")) return <FileText className="w-4 h-4 text-violet-400" />;
  if (type.includes("zip") || type.includes("rar")) return <Archive className="w-4 h-4 text-rose-400" />;
  return <File className="w-4 h-4 text-[var(--ax-text-tertiary)]" />;
};

const formatDate = (d) => {
  const date = new Date(d);
  const now = new Date();
  const diff = (now - date) / 1000;
  if (diff < 60) return "just now";
  if (diff < 3600) return `${Math.floor(diff / 60)}m ago`;
  if (diff < 86400) return `${Math.floor(diff / 3600)}h ago`;
  if (diff < 604800) return `${Math.floor(diff / 86400)}d ago`;
  return date.toLocaleDateString();
};

export const SharedResourcesPanel = ({ boardId, socket, onClose, collapsed }) => {
  const [resources, setResources] = useState([]);
  const [loading, setLoading] = useState(true);
  const [file, setFile] = useState(null);
  const [note, setNote] = useState("");
  const [uploading, setUploading] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [editNote, setEditNote] = useState("");
  const [currentUserId, setCurrentUserId] = useState(null);
  const fileInputRef = useRef(null);

  useEffect(() => {
    try {
      const token = localStorage.getItem("token");
      if (token) {
        const p = JSON.parse(atob(token.split(".")[1]));
        setCurrentUserId(p._id);
      }
    } catch {}
  }, []);

  useEffect(() => {
    if (!boardId) return;
    setLoading(true);
    getResources(boardId).then((res) => {
      const items = res?.data?.resources || [];
      setResources(items.sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt)));
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [boardId]);

  useEffect(() => {
    if (!socket) return;
    const onAdded = ({ resource }) => {
      setResources(prev => [resource, ...prev]);
    };
    const onUpdated = ({ resource }) => {
      setResources(prev => prev.map(r => r._id === resource._id ? resource : r));
    };
    const onDeleted = ({ resourceId }) => {
      setResources(prev => prev.filter(r => r._id !== resourceId));
    };
    socket.on("resource:added", onAdded);
    socket.on("resource:updated", onUpdated);
    socket.on("resource:deleted", onDeleted);
    return () => {
      socket.off("resource:added", onAdded);
      socket.off("resource:updated", onUpdated);
      socket.off("resource:deleted", onDeleted);
    };
  }, [socket]);

  const handleUpload = async () => {
    if (!file) return;
    setUploading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);
      formData.append("note", note);
      await uploadResource(boardId, formData);
      setFile(null);
      setNote("");
      if (fileInputRef.current) fileInputRef.current.value = "";
    } catch (err) {
      console.error("Upload error:", err);
    } finally {
      setUploading(false);
    }
  };

  const handleUpdateNote = async (resourceId) => {
    try {
      await updateResourceNote(boardId, resourceId, editNote);
      setEditingId(null);
      setEditNote("");
    } catch (err) {
      console.error("Update note error:", err);
    }
  };

  const handleDelete = async (resourceId) => {
    try {
      await deleteResource(boardId, resourceId);
    } catch (err) {
      console.error("Delete error:", err);
    }
  };

  const handleDownload = useCallback(async (resource) => {
    try {
      const response = await fetch(resource.fileUrl);
      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = resource.fileName;
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download failed:", err);
    }
  }, []);

  return (
    <div style={{ display: 'contents' }}>
      {!collapsed && (
        <div className="fixed left-2 sm:left-4 top-1/2 -translate-y-1/2 z-[1002] w-[80vw] max-w-[300px] sm:w-[300px] h-[65vh] max-h-[80vh] sm:max-h-[700px] flex flex-col rounded-2xl overflow-hidden border"
          style={{
            background: "var(--ax-surface)",
            borderColor: "var(--ax-border)",
          }}
        >
          <div className="flex items-center justify-center px-4 py-2.5 border-b shrink-0"
            style={{ borderColor: "var(--ax-border)" }}>
            <div className="flex items-center gap-2">
              <FolderOpen className="w-3.5 h-3.5 text-primary-400" />
              <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary-300">
                Shared Resources
              </span>
            </div>
            <button onClick={onClose}
              className="absolute right-3 w-6 h-6 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-all duration-200 active:scale-90">
              <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-3 py-3 space-y-2 custom-scrollbar-resources">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            ) : resources.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <FolderOpen className="w-6 h-6 text-[var(--ax-text-tertiary)] mb-2" />
                <p className="text-[11px] text-text-tertiary leading-relaxed">
                  No resources yet. Upload a file to get started.
                </p>
              </div>
            ) : (
              resources.map((r) => {
                const isOwner = currentUserId && r.uploadedBy?._id === currentUserId;
                return (
                  <div key={r._id}
                    className="group bg-[var(--ax-surface-hover)]/50 border border-[var(--ax-border)] rounded-xl p-2.5 hover:bg-[var(--ax-surface-hover)] transition-all"
                  >
                    <div className="flex items-start gap-2.5">
                      <div className="w-8 h-8 rounded-lg bg-[var(--ax-surface-hover)] flex items-center justify-center shrink-0">
                        {r.fileType?.startsWith("image") ? (
                          <img src={r.fileUrl} alt="" className="w-full h-full object-cover rounded-lg" />
                        ) : (
                          fileIcon(r.fileType)
                        )}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-1.5">
                          <span className="text-[11px] font-semibold text-[var(--ax-text-primary)] truncate">{r.fileName}</span>
                        </div>
                        <div className="flex items-center gap-2 mt-0.5">
                          <span className="text-[8px] text-[var(--ax-text-tertiary)]">
                            {r.uploadedBy?.username || "unknown"}
                          </span>
                          <span className="text-[8px] text-[var(--ax-text-tertiary)]">·</span>
                          <span className="text-[8px] text-[var(--ax-text-tertiary)]">{formatDate(r.updatedAt || r.createdAt)}</span>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button onClick={() => handleDownload(r)}
                          className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-[var(--ax-surface-hover)] transition-all"
                          title="Download">
                          <Download className="w-3 h-3 text-[var(--ax-text-tertiary)]" />
                        </button>
                        {isOwner && (
                          <>
                            <button onClick={() => { setEditingId(r._id); setEditNote(r.note || ""); }}
                              className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-[var(--ax-surface-hover)] transition-all">
                              <Pencil className="w-3 h-3 text-[var(--ax-text-tertiary)]" />
                            </button>
                            <button onClick={() => handleDelete(r._id)}
                              className="w-6 h-6 flex items-center justify-center rounded-lg hover:bg-rose-500/10 transition-all">
                              <Trash2 className="w-3 h-3 text-rose-400/60" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>

                    {editingId === r._id ? (
                      <div className="mt-1.5 flex items-start gap-1">
                        <textarea
                          value={editNote}
                          onChange={e => setEditNote(e.target.value)}
                          rows={2}
                          className="flex-1 bg-[var(--ax-surface-hover)] border border-[var(--ax-border)] rounded-lg px-2 py-1 text-xs text-[var(--ax-text-secondary)] outline-none focus:border-primary-500/40 resize-none"
                          placeholder="Add a note..."
                          autoFocus
                        />
                        <button onClick={() => handleUpdateNote(r._id)}
                          className="w-6 h-6 shrink-0 flex items-center justify-center rounded hover:bg-emerald-500/[0.15] transition-all">
                          <Check className="w-3 h-3 text-emerald-400" />
                        </button>
                        <button onClick={() => { setEditingId(null); setEditNote(""); }}
                          className="w-6 h-6 shrink-0 flex items-center justify-center rounded hover:bg-red-500/[0.15] transition-all">
                          <X className="w-3 h-3 text-red-400" />
                        </button>
                      </div>
                    ) : r.note ? (
                      <p className="mt-1.5 text-xs text-[var(--ax-text-secondary)] leading-relaxed break-words">{r.note}</p>
                    ) : null}
                  </div>
                );
              })
            )}
          </div>

          <div className="shrink-0 px-3 py-2 border-t border-primary-500/8">
            <input
              ref={fileInputRef}
              type="file"
              onChange={e => setFile(e.target.files[0])}
              className="w-full text-[9px] text-[var(--ax-text-secondary)] file:mr-2 file:py-1 file:px-2.5 file:rounded-lg file:border-0 file:text-[9px] file:font-semibold file:bg-primary-500/20 file:text-primary-300 hover:file:bg-primary-500/30 file:cursor-pointer cursor-pointer transition-all mb-1.5"
            />
            {file && (
              <div className="flex items-center gap-1.5">
                <input
                  value={note}
                  onChange={e => setNote(e.target.value)}
                  placeholder="Add a note..."
                  className="flex-1 bg-[var(--ax-surface-hover)] border border-[var(--ax-border)] rounded-lg px-2.5 py-1.5 text-[10px] text-[var(--ax-text-secondary)] outline-none placeholder:text-[var(--ax-text-tertiary)] focus:border-primary-500/40 transition-colors"
                />
                <button
                  onClick={handleUpload}
                  disabled={uploading}
                  className="w-7 h-7 flex items-center justify-center rounded-lg bg-primary-500/20 border border-primary-500/30 hover:bg-primary-500/30 disabled:opacity-30 disabled:cursor-not-allowed transition-all shrink-0"
                >
                  {uploading ? (
                    <span className="w-3 h-3 border-2 border-primary-300/60 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <Upload className="w-3.5 h-3.5 text-primary-300" />
                  )}
                </button>
              </div>
            )}
          </div>

          <style>{`
            .custom-scrollbar-resources::-webkit-scrollbar { width: 4px; }
            .custom-scrollbar-resources::-webkit-scrollbar-track { background: transparent; }
            .custom-scrollbar-resources::-webkit-scrollbar-thumb { background: var(--ax-border-strong); border-radius: 999px; }
            .custom-scrollbar-resources::-webkit-scrollbar-thumb:hover { background: var(--ax-text-tertiary); }
          `}</style>
        </div>
      )}
    </div>
  );
};