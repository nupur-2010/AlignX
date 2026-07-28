import { useState, useRef, useEffect, useMemo, useCallback } from "react";
import { ChevronRight, Plus, X, GripVertical, ListTodo, Circle, CheckCircle2, User, Search, ChevronDown } from "lucide-react";
import { getSprintTasks, createSprintTask, updateSprintTask, deleteSprintTask } from "../lib/boardApi.js";

const columns = [
  { key: "todo", label: "To Do", icon: ListTodo, color: "text-cyan-400", border: "border-cyan-500/20", bg: "bg-cyan-500/5" },
  { key: "in_progress", label: "In Progress", icon: Circle, color: "text-amber-400", border: "border-amber-500/20", bg: "bg-amber-500/5" },
  { key: "completed", label: "Completed", icon: CheckCircle2, color: "text-emerald-400", border: "border-emerald-500/20", bg: "bg-emerald-500/5" },
];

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


export const SprintPlannerPanel = ({ boardId, socket, onClose, collapsed, participants = [] }) => {
  const [tasks, setTasks] = useState([]);
  const [loading, setLoading] = useState(true);
  const [newTitle, setNewTitle] = useState("");
  const [addingFor, setAddingFor] = useState(null);
  const [assignedTo, setAssignedTo] = useState("");
  const [assignOpen, setAssignOpen] = useState(false);
  const [assignSearch, setAssignSearch] = useState("");
  const [currentUserId, setCurrentUserId] = useState(null);
  const [draggedTask, setDraggedTask] = useState(null);
  const addInputRef = useRef(null);
  const assigneeRef = useRef(null);

  const filteredParticipants = useMemo(() => {
    if (!assignSearch.trim()) return participants;
    const q = assignSearch.toLowerCase();
    return participants.filter(p => (p.username || p.fullname || "").toLowerCase().includes(q));
  }, [participants, assignSearch]);

  useEffect(() => {
    if (!assignOpen) return;
    const handleClick = (e) => {
      if (assigneeRef.current && !assigneeRef.current.contains(e.target)) {
        setAssignOpen(false);
        setAssignSearch("");
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [assignOpen]);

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
    getSprintTasks(boardId).then((res) => {
      setTasks(res?.data?.tasks || []);
      setLoading(false);
    }).catch(() => setLoading(false));
  }, [boardId]);

  useEffect(() => {
    if (!socket) return;
    const onAdded = ({ task }) => {
      setTasks(prev => [...prev, task]);
    };
    const onUpdated = ({ task }) => {
      setTasks(prev => prev.map(t => t._id === task._id ? task : t));
    };
    const onDeleted = ({ taskId }) => {
      setTasks(prev => prev.filter(t => t._id !== taskId));
    };
    socket.on("sprint:task-added", onAdded);
    socket.on("sprint:task-updated", onUpdated);
    socket.on("sprint:task-deleted", onDeleted);
    return () => {
      socket.off("sprint:task-added", onAdded);
      socket.off("sprint:task-updated", onUpdated);
      socket.off("sprint:task-deleted", onDeleted);
    };
  }, [socket]);

  const handleAddTask = async () => {
    if (!newTitle.trim() || !addingFor) return;
    try {
      await createSprintTask(boardId, { title: newTitle.trim(), status: addingFor, assignedTo: assignedTo || undefined });
      setNewTitle("");
      setAssignedTo("");
      setAddingFor(null);
    } catch (err) {
      console.error("Create task error:", err);
    }
  };

  const handleDragStart = (task, e) => {
    setDraggedTask(task);
    e.dataTransfer.effectAllowed = "move";
    e.dataTransfer.setData("text/plain", task._id);
  };

  const handleDragOver = (e, column) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
  };

  const handleDrop = async (e, targetStatus) => {
    e.preventDefault();
    if (!draggedTask) return;
    const taskId = draggedTask._id;
    if (draggedTask.status === targetStatus) {
      setDraggedTask(null);
      return;
    }
    const colTasks = tasks.filter(t => t.status === targetStatus);
    const maxOrder = colTasks.length > 0 ? Math.max(...colTasks.map(t => t.order)) : 0;
    try {
      await updateSprintTask(boardId, taskId, { status: targetStatus, order: maxOrder + 1 });
    } catch (err) {
      console.error("Move task error:", err);
    }
    setDraggedTask(null);
  };

  const handleDelete = async (taskId) => {
    try {
      await deleteSprintTask(boardId, taskId);
    } catch (err) {
      console.error("Delete task error:", err);
    }
  };

  const getTasksByStatus = (status) =>
    tasks.filter(t => t.status === status).sort((a, b) => a.order - b.order);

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
              <ListTodo className="w-3.5 h-3.5 text-primary-400" />
              <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary-300">
                Sprint Planner
              </span>
            </div>
            <button onClick={onClose}
              className="absolute right-3 w-6 h-6 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-all duration-200 active:scale-90">
              <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-2 py-2 space-y-2 custom-scrollbar-sprint">
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <div className="flex gap-1">
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "0ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "150ms" }} />
                  <span className="w-1.5 h-1.5 rounded-full bg-text-tertiary animate-bounce" style={{ animationDelay: "300ms" }} />
                </div>
              </div>
            ) : (
              columns.map((col) => {
                const colTasks = getTasksByStatus(col.key);
                const ColIcon = col.icon;
                return (
                  <div
                    key={col.key}
                    className={`rounded-xl border ${col.border} ${col.bg} flex flex-col overflow-visible`}
                    onDragOver={(e) => handleDragOver(e, col.key)}
                    onDrop={(e) => handleDrop(e, col.key)}
                  >
                    <div className="flex items-center justify-between px-2.5 py-1.5 border-b border-[var(--ax-border)] shrink-0">
                      <div className="flex items-center gap-1.5">
                        <ColIcon className={`w-3 h-3 ${col.color}`} />
                        <span className={`text-[9px] font-bold uppercase tracking-wider ${col.color}`}>
                          {col.label}
                        </span>
                        <span className="text-[8px] text-[var(--ax-text-tertiary)] font-medium ml-1">{colTasks.length}</span>
                      </div>
                      <button
                        onClick={() => { setAddingFor(col.key); setNewTitle(""); setTimeout(() => addInputRef.current?.focus(), 50); }}
                        className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-[var(--ax-surface-hover)] transition-all"
                      >
                        <Plus className="w-3 h-3 text-[var(--ax-text-tertiary)]" />
                      </button>
                    </div>

                    {addingFor === col.key && (
                        <div className="px-2 py-1.5 border-b border-[var(--ax-border)] space-y-1.5 shrink-0">
                        <div className="flex items-center gap-1">
                          <input
                            ref={addInputRef}
                            value={newTitle}
                            onChange={e => setNewTitle(e.target.value)}
                            onKeyDown={e => { if (e.key === "Enter") handleAddTask(); if (e.key === "Escape") { setAddingFor(null); setNewTitle(""); setAssignedTo(""); } }}
                            placeholder="Task title..."
                            className="flex-1 bg-[var(--ax-surface-hover)] border border-[var(--ax-border)] rounded-lg px-2 py-1 text-[9px] text-[var(--ax-text-secondary)] outline-none placeholder:text-[var(--ax-text-tertiary)] focus:border-primary-500/40 transition-colors"
                          />
                          <button onClick={handleAddTask}
                            className="w-5 h-5 flex items-center justify-center rounded-md bg-primary-500/20 hover:bg-primary-500/30 transition-all">
                            <Plus className="w-3 h-3 text-primary-300" />
                          </button>
                          <button onClick={() => { setAddingFor(null); setNewTitle(""); setAssignedTo(""); }}
                            className="w-5 h-5 flex items-center justify-center rounded-md hover:bg-[var(--ax-surface-hover)] transition-all">
                            <X className="w-3 h-3 text-[var(--ax-text-tertiary)]" />
                          </button>
                        </div>
                        <div className="relative" ref={assigneeRef}>
                          <button
                            type="button"
                            onClick={() => setAssignOpen(!assignOpen)}
                            className="w-full flex items-center gap-1.5 bg-[var(--ax-surface-hover)]/50 border border-[var(--ax-border)] rounded-lg px-2 py-1 text-[9px] text-[var(--ax-text-secondary)] outline-none focus:border-primary-500/40 transition-colors"
                          >
                            <User className="w-2.5 h-2.5 text-[var(--ax-text-tertiary)] shrink-0" />
                            <span className="flex-1 text-left truncate">
                              {assignedTo ? participants.find(p => p._id === assignedTo)?.username || participants.find(p => p._id === assignedTo)?.fullname || "Selected" : "Assign to..."}
                            </span>
                            <ChevronDown className={`w-2.5 h-2.5 text-[var(--ax-text-tertiary)] shrink-0 transition-transform duration-200 ${assignOpen ? "rotate-180" : ""}`} />
                          </button>
                          {assignOpen && (
                            <div className="absolute top-full left-0 right-0 mt-1 z-20 bg-[var(--ax-surface)] border border-[var(--ax-border)] rounded-lg shadow-xl overflow-hidden">
                              <div className="relative">
                                <Search className="absolute left-2 top-1/2 -translate-y-1/2 w-2.5 h-2.5 text-[var(--ax-text-tertiary)] pointer-events-none" />
                                <input
                                  value={assignSearch}
                                  onChange={e => setAssignSearch(e.target.value)}
                                  placeholder="Search members..."
                                  className="w-full bg-[var(--ax-surface-hover)] border-b border-[var(--ax-border)] pl-6 pr-2 py-1.5 text-[9px] text-[var(--ax-text-secondary)] outline-none placeholder:text-[var(--ax-text-tertiary)]"
                                  autoFocus
                                />
                              </div>
                              <div className="max-h-28 overflow-y-auto">
                                <button
                                  type="button"
                                  onClick={() => { setAssignedTo(""); setAssignOpen(false); setAssignSearch(""); }}
                                  className={`w-full text-left px-2 py-1.5 text-[9px] transition-colors hover:bg-[var(--ax-surface-hover)] ${!assignedTo ? "text-primary-300 bg-primary-500/10" : "text-[var(--ax-text-secondary)]"}`}
                                >
                                  Unassigned
                                </button>
                                {filteredParticipants.map(p => (
                                  <button
                                    key={p._id}
                                    type="button"
                                    onClick={() => { setAssignedTo(p._id); setAssignOpen(false); setAssignSearch(""); }}
                                    className={`w-full text-left px-2 py-1.5 text-[9px] transition-colors hover:bg-[var(--ax-surface-hover)] ${assignedTo === p._id ? "text-primary-300 bg-primary-500/10" : "text-[var(--ax-text-secondary)]"}`}
                                  >
                                    @{p.username || p.fullname}
                                  </button>
                                ))}
                                {filteredParticipants.length === 0 && (
                                  <div className="px-2 py-3 text-[9px] text-[var(--ax-text-tertiary)] text-center">No matches</div>
                                )}
                              </div>
                            </div>
                          )}
                        </div>
                      </div>
                    )}

                    <div className="overflow-y-auto px-2 py-1 space-y-1 max-h-[180px] custom-scrollbar-sprint">
                      {colTasks.map((task) => (
                        <div
                          key={task._id}
                          draggable
                          onDragStart={(e) => handleDragStart(task, e)}
                          className={`group flex items-start gap-1.5 bg-[var(--ax-surface-hover)] border border-[var(--ax-border)] rounded-lg px-2 py-1.5 hover:bg-[var(--ax-surface-hover)] transition-all cursor-grab active:cursor-grabbing ${draggedTask?._id === task._id ? "opacity-40" : ""}`}
                        >
                          <GripVertical className="w-3 h-3 text-[var(--ax-text-tertiary)] mt-0.5 shrink-0" />
                          <div className="flex-1 min-w-0">
                            <p className="text-xs font-medium text-[var(--ax-text-primary)] leading-tight">{task.title}</p>
                            <div className="flex items-center gap-1.5 mt-0.5">
                              <span className="text-[8px] text-[var(--ax-text-tertiary)]">{task.createdBy?.username || "unknown"}</span>
                              <span className="text-[8px] text-[var(--ax-text-tertiary)]">·</span>
                              <span className="text-[8px] text-[var(--ax-text-tertiary)]">{formatDate(task.updatedAt || task.createdAt)}</span>
                              {task.assignedTo && (
                                <>
                                  <span className="text-[8px] text-[var(--ax-text-tertiary)]">·</span>
                                  <span className="text-[9px] text-purple-400">@{task.assignedTo.username || task.assignedTo.fullname}</span>
                                </>
                              )}
                            </div>
                          </div>
                          <button onClick={() => handleDelete(task._id)}
                            className="w-5 h-5 flex items-center justify-center rounded-md opacity-0 group-hover:opacity-100 hover:bg-rose-500/10 transition-all shrink-0">
                            <X className="w-3 h-3 text-rose-400/60" />
                          </button>
                        </div>
                      ))}
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <style>{`
            .custom-scrollbar-sprint::-webkit-scrollbar { width: 4px; }
            .custom-scrollbar-sprint::-webkit-scrollbar-track { background: transparent; }
            .custom-scrollbar-sprint::-webkit-scrollbar-thumb { background: var(--ax-border-strong); border-radius: 999px; }
            .custom-scrollbar-sprint::-webkit-scrollbar-thumb:hover { background: var(--ax-text-tertiary); }
          `}</style>
        </div>
      )}
    </div>
  );
};