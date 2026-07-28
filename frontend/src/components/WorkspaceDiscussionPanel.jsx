    import { useState, useEffect, useRef, useCallback, memo } from "react";
import { createPortal } from "react-dom";
import {
  ChevronRight, MessageSquare, Megaphone, Users, Send, Bell, X, MessageCircle,
} from "lucide-react";

const renderMentions = (content) => {
  if (!content) return null;
  const parts = content.split(/(@[\w.]+)/g);
  return parts.map((part, i) => {
    if (part.startsWith("@")) {
      return <span key={i} className="text-primary-400 bg-primary-500/10 px-1 rounded text-[11px] font-medium">{part}</span>;
    }
    return <span key={i}>{part}</span>;
  });
};

const CountdownAlerts = ({ countdownAlerts, onDismiss, onActivate }) => {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    if (countdownAlerts.length === 0) return;
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [countdownAlerts.length]);

  if (countdownAlerts.length === 0) return null;

  return createPortal(
    <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[9998] flex flex-col items-center gap-2 pointer-events-none">
      {countdownAlerts.map(a => {
        const remaining = Math.max(0, Math.ceil(((a.removalExpiresAt || 0) - now) / 1000));
        return (
          <div key={a.id}
            onClick={() => onActivate?.(a.songId, a.id)}
            className="pointer-events-auto rounded-2xl px-4 py-3 flex items-center gap-3 min-w-[260px] sm:min-w-[300px] max-w-sm animate-announce-in cursor-pointer hover:border-rose-500/40 transition-all duration-200"
            style={{
              background:"var(--ax-surface)",
              border:"1px solid color-mix(in oklab, var(--ax-danger-500), transparent 75%)",
              boxShadow:"0 12px 40px rgba(0,0,0,0.5)",
            }}
          >
            <div className="w-9 h-9 rounded-xl overflow-hidden shrink-0" style={{ border:"1px solid color-mix(in oklab, var(--ax-danger-500), transparent 80%)" }}>
              <img src={a.thumbnail} alt="" className="w-full h-full object-cover"
                onError={e => { e.currentTarget.style.display = "none"; }} />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[11px] font-bold text-rose-300 truncate flex items-center gap-2">
                <span>Song under removal timer</span>
                <span className="text-[10px] font-mono tabular-nums text-rose-400/80 bg-rose-500/10 px-1.5 py-0.5 rounded-md">
                  {remaining}s
                </span>
              </p>
              <p className="text-[11px] text-text-tertiary mt-0.5 truncate">{a.title}</p>
              <p className="text-[9px] text-rose-500/70 mt-0.5">Added by {a.addedBy}</p>
            </div>
            <button
              onClick={e => { e.stopPropagation(); onDismiss?.(a.id); }}
              className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-colors shrink-0"
            >
              <X className="w-3 h-3 text-text-tertiary" />
            </button>
          </div>
        );
      })}
    </div>,
    document.body
  );
};

export const WorkspaceDiscussionPanel = memo(function WorkspaceDiscussionPanel({
  socket: boardSocket,
  boardId,
  connectedUsers,
  onClose,
  collapsed,
  anyPanelOpen,
  onOpen,
  mongoUserIdRef: mongoUserIdRefProp,
  onCountdownActivate,
}) {
  const [workspaceMessages, setWorkspaceMessages] = useState([]);
  const [announcements, setAnnouncements] = useState([]);
  const [mentionNotifs, setMentionNotifs] = useState([]);
  const [countdownAlerts, setCountdownAlerts] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [highlightedMsgId, setHighlightedMsgId] = useState(null);
  const [broadcastOpen, setBroadcastOpen] = useState(false);
  const [announceInput, setAnnounceInput] = useState("");
  const [messageInput, setMessageInput] = useState("");
  const [mentionPopup, setMentionPopup] = useState(null);
  const messageIdsRef = useRef(new Set());
  const messagesListRef = useRef(null);
  const firstUnreadIdRef = useRef(null);
  const messageInputRef = useRef(null);

  const dockOpen = !collapsed;

  const dockOpenRef = useRef(dockOpen);
  useEffect(() => { dockOpenRef.current = dockOpen; }, [dockOpen]);

  const userIdRef = useRef((() => {
    try {
      const token = localStorage.getItem("token");
      if (token) return JSON.parse(atob(token.split(".")[1]))._id;
    } catch {}
    return null;
  })());

  const mongoUserIdRef = mongoUserIdRefProp ?? userIdRef.current;

  useEffect(() => {
    if (!boardSocket) return;

    const onMessages = ({ messages }) => {
      messageIdsRef.current = new Set(messages.map(m => m._id));
      setWorkspaceMessages(messages);
    };

    const onMessage = (msg) => {
      if (messageIdsRef.current.has(msg._id)) return;
      messageIdsRef.current.add(msg._id);
      setWorkspaceMessages(prev => [...prev, msg]);
      if (!dockOpenRef.current) {
        setUnreadCount(c => c + 1);
        if (!firstUnreadIdRef.current) firstUnreadIdRef.current = msg._id;
      } else {
        setTimeout(() => { if (messagesListRef.current) messagesListRef.current.scrollTop = messagesListRef.current.scrollHeight; }, 50);
      }
    };

    const onAnnouncement = ({ sender, content }) => {
      const id = Date.now() + Math.random();
      setAnnouncements(prev => [...prev, { id, sender, content }]);
      setTimeout(() => setAnnouncements(prev => prev.filter(a => a.id !== id)), 30000);
    };

    const onCountdown = ({ songId, title, thumbnail, addedBy, removalExpiresAt }) => {
      setCountdownAlerts(prev => prev.some(a => a.songId === songId)
        ? prev
        : [...prev, { id: Date.now() + Math.random(), songId, title, thumbnail, addedBy, removalExpiresAt }]
      );
    };

    const onCountdownCancelled = ({ songId }) => {
      setCountdownAlerts(prev => prev.filter(a => a.songId !== songId));
    };

    const onMention = ({ from, content, boardId: mentionBoardId, toUserId, messageId }) => {
      if (mentionBoardId !== boardId || toUserId !== mongoUserIdRef) return;
      const id = Date.now() + Math.random();
      setMentionNotifs(prev => [...prev, { id, from, content, messageId }]);
      setTimeout(() => setMentionNotifs(prev => prev.filter(n => n.id !== id)), 10000);
    };

    const onError = ({ message }) => {
      console.error("Workspace error:", message);
    };

    boardSocket.on("workspace:messages", onMessages);
    boardSocket.on("workspace:message", onMessage);
    boardSocket.on("workspace:announcement", onAnnouncement);
    boardSocket.on("music:countdown", onCountdown);
    boardSocket.on("music:countdown-cancelled", onCountdownCancelled);
    boardSocket.on("workspace:mention", onMention);
    boardSocket.on("workspace:error", onError);
    boardSocket.emit("workspace:fetch", { boardId });

    return () => {
      boardSocket.off("workspace:messages", onMessages);
      boardSocket.off("workspace:message", onMessage);
      boardSocket.off("workspace:announcement", onAnnouncement);
      boardSocket.off("music:countdown", onCountdown);
      boardSocket.off("music:countdown-cancelled", onCountdownCancelled);
      boardSocket.off("workspace:mention", onMention);
      boardSocket.off("workspace:error", onError);
    };
  }, [boardSocket, boardId]);

  useEffect(() => {
    if (!dockOpen) return;
    setUnreadCount(0);
    const targetId = firstUnreadIdRef.current;
    firstUnreadIdRef.current = null;
    setTimeout(() => {
      if (!messagesListRef.current) return;
      if (targetId) {
        const el = messagesListRef.current.querySelector(`[data-msg-id="${targetId}"]`);
        if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
        else messagesListRef.current.scrollTop = messagesListRef.current.scrollHeight;
      } else {
        messagesListRef.current.scrollTop = messagesListRef.current.scrollHeight;
      }
    }, 100);
  }, [dockOpen]);

  const handleSendAnnouncement = useCallback(() => {
    const text = announceInput.trim();
    if (!text || !boardSocket?.connected) return;
    boardSocket.emit("workspace:announce", { boardId, content: text });
    setAnnounceInput("");
  }, [announceInput, boardId, boardSocket]);

  const handleSendMessage = useCallback(() => {
    const text = messageInput.trim();
    if (!text || !boardSocket?.connected) return;
    const mentionRegex = /@([\w.]+)/g;
    const mentionIds = [];
    let match;
    while ((match = mentionRegex.exec(text)) !== null) {
      const user = connectedUsers.find(u => u.username === match[1]);
      if (user) mentionIds.push(user.userId);
    }
    boardSocket.emit("workspace:send", { boardId, content: text, mentions: mentionIds });
    setMessageInput("");
    setMentionPopup(null);
  }, [messageInput, boardId, connectedUsers, boardSocket]);

  const handleMessageInput = useCallback((val) => {
    setMessageInput(val);
    const atIdx = val.lastIndexOf("@");
    if (atIdx !== -1 && (atIdx === 0 || val[atIdx - 1] === " ")) {
      const afterAt = val.slice(atIdx + 1);
      const query = afterAt.split(" ")[0];
      const restAfterQuery = afterAt.slice(query.length);
      if (query !== undefined && restAfterQuery.trim() === "") {
        setMentionPopup({ query, atIdx });
        return;
      }
    }
    setMentionPopup(null);
  }, []);

  const selectMention = useCallback((username) => {
    if (!mentionPopup) return;
    const before = messageInput.slice(0, mentionPopup.atIdx);
    const after = messageInput.slice(mentionPopup.atIdx + mentionPopup.query.length + 1);
    setMessageInput(`${before}@${username} ${after}`);
    setMentionPopup(null);
    messageInputRef.current?.focus();
  }, [mentionPopup, messageInput]);

  const handleMentionToastClick = useCallback((n) => {
    onOpen();
    setUnreadCount(0);
    setMentionNotifs(prev => prev.filter(x => x.id !== n.id));
    const target = workspaceMessages.find(m => m._id === n.messageId);
    if (target) {
      setHighlightedMsgId(target._id);
      setTimeout(() => setHighlightedMsgId(null), 4500);
      setTimeout(() => {
        if (messagesListRef.current) {
          const el = messagesListRef.current.querySelector(`[data-msg-id="${target._id}"]`);
          el?.scrollIntoView({ behavior: "smooth", block: "center" });
        }
      }, 100);
    }
  }, [workspaceMessages, onOpen]);

  return (
    <>
      <div
        className="fixed left-2 sm:left-4 top-1/2 -translate-y-1/2 z-[1002] w-[80vw] max-w-[300px] sm:w-[300px] h-[65vh] max-h-[80vh] sm:max-h-[700px] flex flex-col rounded-2xl overflow-hidden transition-all duration-300 border"
        style={{
          display: dockOpen ? "" : "none",
          background:"var(--ax-surface)",
          borderColor:"var(--ax-border)",
        }}
      >
        <div className="flex items-center justify-center px-4 py-2.5 border-b shrink-0"
          style={{ borderColor: "var(--ax-border)" }}>
          <div className="flex items-center gap-2">
            <MessageSquare className="w-3.5 h-3.5 text-primary-400" />
            <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary-300">
              Team Discussion
            </span>
          </div>
          <button onClick={onClose}
            className="absolute right-3 w-6 h-6 flex items-center justify-center rounded-lg hover:bg-[var(--ax-surface-hover)] transition-all duration-200 active:scale-90">
            <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
          </button>
        </div>

        <div className="shrink-0 border-b border-primary-500/8 relative">
          <button onClick={() => setBroadcastOpen(p => !p)}
            className="flex items-center justify-between w-full px-3 py-1 hover:bg-surface-hover/30 transition-all duration-200">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-md bg-amber-500/10 flex items-center justify-center">
                <Megaphone className="w-3 h-3 text-amber-400" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary">Broadcast</span>
            </div>
            <ChevronRight className={`w-3 h-3 text-text-tertiary transition-all duration-200 ${broadcastOpen ? "rotate-90" : ""}`} />
          </button>
          {broadcastOpen && (
            <div className="px-3 pb-2 pt-0.5 space-y-1.5">
              <textarea value={announceInput} onChange={e => setAnnounceInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendAnnouncement(); } }}
                maxLength={150} rows={1} placeholder="Type announcement..."
                className="w-full bg-bg/80 border border-primary-500/12 focus:border-primary-500/30 text-[var(--ax-text-primary)] text-[12px] rounded-xl px-2.5 py-1.5 outline-none resize-none placeholder:text-text-tertiary transition-all duration-200 overflow-hidden" />
              <div className="flex items-center justify-between">
                <span className="text-[9px] text-text-tertiary">{announceInput.length}/150</span>
                <button onClick={handleSendAnnouncement}
                  disabled={!announceInput.trim() || !boardSocket?.connected}
                  className="px-2.5 py-1 text-[10px] font-bold text-white rounded-lg transition-all duration-200 active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed"
                  style={{ background: announceInput.trim() ? "linear-gradient(135deg,var(--ax-primary-500),var(--ax-primary-500))" : "color-mix(in oklab, var(--ax-primary-500), transparent 80%)", boxShadow: announceInput.trim() ? "0 4px 16px color-mix(in oklab, var(--ax-primary-500), transparent 70%)" : "none" }}>
                  Send
                </button>
              </div>
            </div>
          )}
        </div>

        <div className="flex-1 flex flex-col min-h-0 relative">
          <div className="flex items-center justify-between px-3 py-1 border-b border-primary-500/8 shrink-0">
            <div className="flex items-center gap-2">
              <div className="w-5 h-5 rounded-md bg-primary-500/10 flex items-center justify-center">
                <MessageSquare className="w-3 h-3 text-primary-400" />
              </div>
              <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary">Team Discussion</span>
              {unreadCount > 0 && (
                <span className="text-[9px] font-bold text-white bg-primary-500 px-1.5 py-0.5 rounded-full">{unreadCount > 99 ? "99+" : unreadCount}</span>
              )}
            </div>
            <Users className="w-3 h-3 text-text-tertiary" />
          </div>

          <div ref={messagesListRef} className="flex-1 overflow-y-auto px-2 py-2 space-y-2 min-h-0 custom-scrollbar-talks">
            {workspaceMessages.length === 0 && (
              <div className="flex flex-col items-center justify-center h-full text-center px-4">
                <div className="w-9 h-9 rounded-xl bg-surface-hover/50 flex items-center justify-center mb-2 ring-1 ring-border-strong/30">
                  <MessageSquare className="w-4 h-4 text-text-tertiary" />
                </div>
                <p className="text-[11px] text-text-tertiary font-medium">No messages yet</p>
                <p className="text-[9px] text-text-tertiary mt-0.5">Start the discussion</p>
              </div>
            )}
            {workspaceMessages.map((msg, idx) => {
              const isOwn = msg.sender?._id === mongoUserIdRef;
              return (
                <div key={msg._id || idx} data-msg-id={msg._id} className={`flex items-start gap-2 ${isOwn ? "flex-row-reverse" : ""} ${highlightedMsgId === msg._id ? "msg-highlight rounded-xl px-2 py-1 -mx-2" : ""}`}>
                  <div className="w-6 h-6 rounded-lg flex items-center justify-center text-[9px] font-bold text-white shrink-0 mt-0.5 ring-1 ring-white/10"
                    style={{ backgroundColor: connectedUsers.find(u => u.userId === msg.sender?._id)?.color || "var(--ax-primary-500)", boxShadow: `0 0 10px ${(connectedUsers.find(u => u.userId === msg.sender?._id)?.color || "var(--ax-primary-500)")}40` }}>
                    {msg.sender?.username?.charAt(0)?.toUpperCase() || "?"}
                  </div>
                  <div className={`flex flex-col ${isOwn ? "items-end" : "items-start"} max-w-[80%]`}>
                    <div className="flex items-center gap-1.5 mb-0.5">
                      <span className="text-[10px] font-semibold text-text-tertiary">{msg.sender?.username || "Unknown"}</span>
                      <span className="text-[8px] text-text-tertiary">{msg.createdAt ? new Date(msg.createdAt).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' }) : ""}</span>
                    </div>
                    <div className="rounded-xl px-2 py-1 text-[11px] leading-relaxed break-words max-w-full bg-surface-hover/50 text-text-secondary border border-border-strong/20 transition-colors hover:border-primary-500/10"
                      style={{ overflowWrap:"break-word", wordBreak:"break-word" }}>
                      {renderMentions(msg.content)}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="relative shrink-0 px-3 py-2 border-t border-primary-500/8">
            {mentionPopup && (() => {
              const filtered = connectedUsers.filter(u =>
                u.username?.toLowerCase().includes(mentionPopup.query.toLowerCase()) &&
                u.userId !== mongoUserIdRef
              );
              if (filtered.length === 0) return null;
              return (
                <>
                  <div className="fixed inset-0 z-[1]" onClick={() => setMentionPopup(null)} />
                  <div className="absolute bottom-full left-3 right-3 mb-2 rounded-xl overflow-hidden z-[2]"
                    style={{ background:"color-mix(in oklab, var(--ax-bg-elevated), transparent 3%)", border:"1px solid color-mix(in oklab, var(--ax-primary-500), transparent 80%)", boxShadow:"0 8px 30px rgba(0,0,0,0.8)" }}>
                    <div className="text-[9px] font-bold uppercase tracking-widest text-text-tertiary px-3 py-1.5 border-b border-border/60">Mention</div>
                    {filtered.map(u => (
                      <button key={u.userId} onClick={() => selectMention(u.username)}
                        className="w-full flex items-center gap-2 px-3 py-2 hover:bg-surface-hover/60 transition-colors text-left">
                        <div className="w-5 h-5 rounded-lg flex items-center justify-center text-[8px] font-bold text-white shrink-0"
                          style={{ backgroundColor: u.color || "var(--ax-primary-500)" }}>{u.username?.charAt(0)?.toUpperCase() || "?"}</div>
                        <span className="text-[11px] text-text-secondary">@{u.username}</span>
                      </button>
                    ))}
                  </div>
                </>
              );
            })()}
            <div className="flex items-center gap-2">
              <textarea ref={messageInputRef} value={messageInput} onChange={e => handleMessageInput(e.target.value)}
                onKeyDown={e => { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); handleSendMessage(); } if (e.key === "Escape") setMentionPopup(null); }}
                maxLength={300} rows={1} placeholder="Type a message... @mention"
                className="flex-1 bg-bg/80 border border-primary-500/12 focus:border-primary-500/30 text-[var(--ax-text-primary)] text-[12px] rounded-xl px-3 py-2 outline-none resize-none placeholder:text-text-tertiary transition-all duration-200 overflow-hidden"
                style={{ maxHeight:"80px" }} />
              <button onClick={handleSendMessage}
                disabled={!messageInput.trim() || !boardSocket?.connected}
                className="w-8 h-8 flex items-center justify-center rounded-xl transition-all duration-200 active:scale-90 disabled:opacity-30 disabled:cursor-not-allowed shrink-0"
                style={{ background: messageInput.trim() ? "linear-gradient(135deg,var(--ax-primary-500),var(--ax-primary-500))" : "color-mix(in oklab, var(--ax-primary-500), transparent 85%)", boxShadow: messageInput.trim() ? "0 4px 16px color-mix(in oklab, var(--ax-primary-500), transparent 70%)" : "none" }}>
                <Send className="w-3.5 h-3.5 text-white" />
              </button>
            </div>
          </div>
        </div>

        <style>{`
          .custom-scrollbar-talks::-webkit-scrollbar { width: 4px; }
          .custom-scrollbar-talks::-webkit-scrollbar-track { background: transparent; }
          .custom-scrollbar-talks::-webkit-scrollbar-thumb { background: color-mix(in oklab, var(--ax-primary-500), transparent 85%); border-radius: 999px; }
          .custom-scrollbar-talks::-webkit-scrollbar-thumb:hover { background: color-mix(in oklab, var(--ax-primary-500), transparent 70%); }
        `}</style>
      </div>

      <button
        onClick={() => onOpen()}
        style={{ top: "calc(50% - 96px)", display: !anyPanelOpen ? "" : "none", background:"color-mix(in oklab, #10b981, transparent 65%)", border:"1px solid color-mix(in oklab, #10b981, transparent 65%)" }}
        className="fixed left-2 sm:left-4 z-[1002] w-10 h-10 p-0.5 flex items-center justify-center rounded-2xl transition-all duration-300 hover:scale-105 group"
      >
        <MessageCircle className="w-[18px] h-[18px] text-emerald-400" />
        {unreadCount > 0 && (
          <>
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-primary-500 animate-ping opacity-60" />
            <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-primary-500 flex items-center justify-center text-[8px] font-bold text-white">
              {unreadCount > 99 ? "99+" : unreadCount}
            </span>
          </>
        )}
        <div className="absolute left-full ml-3 top-1/2 -translate-y-1/2 pointer-events-none opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          <span className="text-[11px] font-semibold text-text-secondary bg-surface/90 px-2.5 py-1.5 rounded-xl border border-border-strong/50 whitespace-nowrap">
            Team Discussion
          </span>
        </div>
      </button>

      {announcements.length > 0 && createPortal(
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[9999] flex flex-col items-center gap-2 pointer-events-none">
          {announcements.map(a => (
            <div
              key={a.id}
              className="pointer-events-auto rounded-2xl px-5 py-3 flex items-center gap-3 min-w-[260px] sm:min-w-[280px] max-w-md animate-announce-in"
              style={{
                background:"var(--ax-surface)",
                border:"1px solid color-mix(in oklab, var(--ax-warning-500), transparent 75%)",
                boxShadow:"0 12px 40px rgba(0,0,0,0.5)",
              }}
            >
              <div className="w-8 h-8 rounded-xl flex items-center justify-center shrink-0"
                style={{ background:"color-mix(in oklab, var(--ax-warning-500), transparent 88%)", border:"1px solid color-mix(in oklab, var(--ax-warning-500), transparent 80%)" }}>
                <Megaphone className="w-4 h-4 text-amber-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-bold text-amber-300 truncate">Broadcast from {a.sender}</p>
                <p className="text-xs text-text-secondary mt-0.5 leading-relaxed break-words" style={{ overflowWrap:"break-word", wordBreak:"break-word" }}>{a.content}</p>
              </div>
              <button
                onClick={() => setAnnouncements(prev => prev.filter(x => x.id !== a.id))}
                className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-colors shrink-0"
              >
                <X className="w-3 h-3 text-text-tertiary" />
              </button>
            </div>
          ))}
        </div>,
        document.body
      )}

      {mentionNotifs.length > 0 && createPortal(
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[9999] flex flex-col items-center gap-2 pointer-events-none">
          {mentionNotifs.map(n => (
            <div
              key={n.id}
              onClick={() => handleMentionToastClick(n)}
              className="pointer-events-auto rounded-2xl px-4 py-3 flex items-start gap-3 min-w-[200px] sm:min-w-[220px] max-w-xs animate-mention-in cursor-pointer hover:border-primary-500/40 transition-colors"
              style={{
                background:"var(--ax-surface)",
                border:"1px solid color-mix(in oklab, var(--ax-primary-500), transparent 75%)",
                boxShadow:"0 12px 40px rgba(0,0,0,0.5)",
              }}
            >
              <div className="w-7 h-7 rounded-xl flex items-center justify-center shrink-0"
                style={{ background:"color-mix(in oklab, var(--ax-primary-500), transparent 88%)", border:"1px solid color-mix(in oklab, var(--ax-primary-500), transparent 80%)" }}>
                <Bell className="w-3.5 h-3.5 text-primary-400" />
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-[11px] font-semibold text-primary-300">@{n.from} mentioned you</p>
                <p className="text-[11px] text-text-tertiary mt-0.5 truncate">{n.content}</p>
              </div>
              <button
                onClick={e => { e.stopPropagation(); setMentionNotifs(prev => prev.filter(x => x.id !== n.id)); }}
                className="w-5 h-5 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-colors shrink-0"
              >
                <X className="w-3 h-3 text-text-tertiary" />
              </button>
            </div>
          ))}
        </div>,
        document.body
      )}

      <CountdownAlerts
        countdownAlerts={countdownAlerts}
        onDismiss={(id) => setCountdownAlerts(prev => prev.filter(x => x.id !== id))}
        onActivate={onCountdownActivate}
      />
    </>
  );
});
