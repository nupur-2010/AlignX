import { useState, useEffect, useCallback, useRef } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { Search, ArrowRight, Sparkles, Loader, Bot, AlertCircle, X } from "lucide-react";
import { useGetMyChats, useGetChatWithFriend } from "../hooks/useChats";
import { useSocket } from "../hooks/useSocket";
import { useGetUser } from "../hooks/useGetUser";
import { getUnreadSummary } from "../lib/api.js";
import { Avatar } from "./Avatar";

export const ChatListPanel = () => {
  const { chatId: activeChatId } = useParams();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const { authUser } = useGetUser();
  const socket = useSocket();
  const [searchQuery, setSearchQuery] = useState("");
  const [unreadCounts, setUnreadCounts] = useState({});
  const [localLastMessages, setLocalLastMessages] = useState({});
  const joinedChatsRef = useRef(new Set());
  const [summaryState, setSummaryState] = useState({});
  const [activeSummaryModal, setActiveSummaryModal] = useState(null);

  const { data: chatsResponse, isLoading: chatsLoading } = useGetMyChats();
  const { mutate: getChatMutation, isPending: gettingChat } = useGetChatWithFriend();

  const chats = chatsResponse?.data || [];

  /* ── Seed unread counts ── */
  useEffect(() => {
    const data = chatsResponse?.data;
    if (!data?.length) return;
    setUnreadCounts((prev) => {
      const updated = { ...prev };
      data.forEach((chat) => {
        updated[chat._id] = chat.unreadCount ?? 0;
      });
      return updated;
    });
  }, [chatsResponse]);

  /* ── Socket listeners ── */
  useEffect(() => {
    if (!socket) return;

    const handleReceiveMessage = (message) => {
      const chatId = typeof message.chat === "object" ? message.chat._id : message.chat;
      if (!chatId) return;
      const senderId = message.sender?._id?.toString() ?? message.sender?.toString();
      const isFromMe = senderId === authUser?._id?.toString();
      if (!isFromMe) {
        setUnreadCounts((prev) => ({ ...prev, [chatId]: (prev[chatId] || 0) + 1 }));
      }
      setLocalLastMessages((prev) => ({ ...prev, [chatId]: message }));
    };

    const handleGroupCreated = (payload) => {
      if (!payload?.group) return;
      const group = payload.group;
      queryClient.setQueryData(["myChats"], (old) => {
        if (!old) return { data: [group] };
        const exists = old.data?.some((c) => c._id === group._id);
        if (exists) return old;
        return { ...old, data: [group, ...(old.data || [])] };
      });
    };

    const handleMemberRemoved = () => {
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    };

    const handleMemberAdded = () => {
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    };

    const handleMessagesSeen = ({ chatId, userId }) => {
      if (!chatId || !userId) return;
      if (userId.toString() !== authUser?._id?.toString()) return;
      setUnreadCounts((prev) => ({ ...prev, [chatId]: 0 }));
    };

    const handleGroupUpdated = ({ chatId, updatedGroup }) => {
      if (!updatedGroup) return;
      queryClient.setQueryData(["myChats"], (old) => {
        if (!old?.data) return old;
        return { ...old, data: old.data.map((c) => (c._id === chatId ? { ...c, ...updatedGroup } : c)) };
      });
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
    };

    const handleAdminRemoved = ({ chatId, updatedAdmins }) => {
      queryClient.setQueryData(["myChats"], (old) => {
        if (!old?.data) return old;
        return { ...old, data: old.data.map((c) => (c._id === chatId ? { ...c, admins: updatedAdmins } : c)) };
      });
    };

    socket.on("receive-message", handleReceiveMessage);
    socket.on("group-created", handleGroupCreated);
    socket.on("member-removed", handleMemberRemoved);
    socket.on("member-added", handleMemberAdded);
    socket.on("messagesSeen", handleMessagesSeen);
    socket.on("group-updated", handleGroupUpdated);
    socket.on("admin-removed", handleAdminRemoved);

    const handleReconnect = () => {
      const chatsToJoin = Array.from(joinedChatsRef.current);
      chatsToJoin.forEach((cid) => socket.emit("join-chat", cid));
    };
    socket.on("connect", handleReconnect);

    return () => {
      socket.off("connect", handleReconnect);
      socket.off("receive-message", handleReceiveMessage);
      socket.off("group-created", handleGroupCreated);
      socket.off("member-removed", handleMemberRemoved);
      socket.off("member-added", handleMemberAdded);
      socket.off("messagesSeen", handleMessagesSeen);
      socket.off("group-updated", handleGroupUpdated);
      socket.off("admin-removed", handleAdminRemoved);
    };
  }, [socket, queryClient, authUser]);

  /* ── Join chat rooms ── */
  useEffect(() => {
    if (!socket || !chats.length) return;
    chats.forEach((chat) => {
      if (!joinedChatsRef.current.has(chat._id)) {
        socket.emit("join-chat", chat._id);
        joinedChatsRef.current.add(chat._id);
      }
    });
  }, [socket, chats]);

  const clearUnread = useCallback((chatId) => {
    setUnreadCounts((prev) => ({ ...prev, [chatId]: 0 }));
  }, []);

  /* ── Navigation ── */
  const handleChatClick = (otherUserId, chatId) => {
    clearUnread(chatId);
    getChatMutation(otherUserId, {
      onSuccess: (response) => navigate(`/discussion/${response.data._id}`),
    });
  };

  const handleGroupClick = (chatId) => {
    clearUnread(chatId);
    navigate(`/discussion/${chatId}`);
  };

  /* ── AI Summary ── */
  const fetchAISummary = useCallback(async (chatId, e) => {
    e.stopPropagation();
    if (summaryState[chatId]?.summary) {
      setActiveSummaryModal(chatId);
      return;
    }
    setSummaryState((prev) => ({
      ...prev,
      [chatId]: { loading: true, summary: null, error: null },
    }));
    setActiveSummaryModal(chatId);
    try {
      const resData = await getUnreadSummary(chatId);
      const summary = resData?.data?.summary || resData?.summary || null;
      setSummaryState((prev) => ({
        ...prev,
        [chatId]: { loading: false, summary, error: null },
      }));
    } catch (err) {
      setSummaryState((prev) => ({
        ...prev,
        [chatId]: {
          loading: false,
          summary: null,
          error: err.response?.data?.message || err.message || "Something went wrong",
        },
      }));
    }
  }, [summaryState]);

  const closeSummaryModal = useCallback(() => setActiveSummaryModal(null), []);

  /* ── Filtering & sorting ── */
  const filterChats = (chatList) => {
    if (!searchQuery.trim()) return chatList;
    return chatList.filter((chat) => {
      if (chat.isGroup) return chat.groupName?.toLowerCase().includes(searchQuery.toLowerCase());
      const otherUser = chat.participants.find((p) => p.user?._id !== authUser?._id);
      return (
        otherUser?.user?.username?.toLowerCase().includes(searchQuery.toLowerCase()) ||
        otherUser?.user?.fullname?.toLowerCase().includes(searchQuery.toLowerCase())
      );
    });
  };

  const getFilteredChats = () => {
    const sorted = [...chats].sort((a, b) => {
      const getTime = (chat) => {
        const local = localLastMessages[chat._id];
        if (local?.createdAt) return new Date(local.createdAt).getTime();
        return chat.lastMessage?.createdAt ? new Date(chat.lastMessage.createdAt).getTime() : 0;
      };
      return getTime(b) - getTime(a);
    });
    return filterChats(sorted);
  };

  const formatTime = (date) => {
    if (!date) return "";
    const now = new Date();
    const messageDate = new Date(date);
    const diffInHours = (now - messageDate) / (1000 * 60 * 60);
    if (diffInHours < 24) return messageDate.toLocaleTimeString("en-US", { hour: "2-digit", minute: "2-digit" });
    if (diffInHours < 168) return `${Math.floor(diffInHours / 24)}d ago`;
    return messageDate.toLocaleDateString("en-US", { month: "short", day: "numeric" });
  };

  const filteredChats = getFilteredChats();

  const activeSummaryChat = activeSummaryModal
    ? chats.find((c) => c._id === activeSummaryModal)
    : null;

  const activeSummaryChatName = activeSummaryChat
    ? activeSummaryChat.isGroup
      ? activeSummaryChat.groupName
      : activeSummaryChat.participants.find((p) => p.user?._id !== authUser?._id)?.user?.username
    : null;

  return (
    <div className="w-80 h-full flex flex-col bg-[var(--ax-bg)] border-r border-[var(--ax-border)]">
      {/* Header */}
      <div className="p-3 border-b border-[var(--ax-border)]">
        <div className="relative">
          <Search className="absolute left-2.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)]" />
          <input
            type="text"
            placeholder="Search discussions..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="w-full pl-8 pr-3 py-1.5 text-xs rounded-lg bg-[var(--ax-surface)] border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder-[var(--ax-text-tertiary)] outline-none focus:border-[var(--ax-primary-500)]/50 focus:ring-1 focus:ring-[var(--ax-primary-500)]/20 transition-all"
          />
        </div>
      </div>

      {/* Chat list */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {chatsLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center gap-3 p-2.5 rounded-xl animate-pulse">
              <div className="w-10 h-10 rounded-full bg-[var(--ax-surface-hover)] shrink-0" />
              <div className="flex-1 space-y-2">
                <div className="h-3 bg-[var(--ax-surface-hover)] rounded w-1/3" />
                <div className="h-2 bg-[var(--ax-surface-hover)]/60 rounded w-2/3" />
              </div>
            </div>
          ))
        ) : filteredChats.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-10 text-center">
            <p className="text-xs text-[var(--ax-text-tertiary)]">
              {searchQuery ? "No discussions found" : "No discussions yet"}
            </p>
          </div>
        ) : (
          filteredChats.map((chat) => {
            const isActive = chat._id === activeChatId;
            const isGroup = chat.isGroup;
            const otherUser = !isGroup ? chat.participants.find((p) => p.user?._id !== authUser?._id) : null;
            const displayName = isGroup ? chat.groupName : otherUser?.user?.username;
            const displaySubName = isGroup ? `${chat.participants.length} members` : otherUser?.user?.fullname;
            const displayPhoto = isGroup ? chat.groupPhoto : otherUser?.user?.profilePhoto;
            const lastMsg = localLastMessages[chat._id] || chat.lastMessage;
            const unread = unreadCounts[chat._id] || 0;
            const showSummary = unread > 12;
            const chatSummaryState = summaryState[chat._id];

            const handleClick = () => {
              if (isGroup) handleGroupClick(chat._id);
              else handleChatClick(otherUser?.user?._id, chat._id);
            };

            return (
              <button
                key={chat._id}
                onClick={handleClick}
                disabled={gettingChat}
                className={`w-full flex items-center gap-3 p-2.5 rounded-xl transition-all duration-200 text-left disabled:opacity-50 disabled:cursor-not-allowed ${
                  isActive
                    ? "bg-[var(--ax-surface)] border border-[var(--ax-primary-500)]/25 shadow-sm shadow-[var(--ax-primary-500)]/5"
                    : "hover:bg-[var(--ax-surface-hover)] border border-transparent"
                }`}
              >
                <div className="relative shrink-0">
                  <Avatar
                    src={displayPhoto}
                    name={displayName}
                    type={isGroup ? "group" : "user"}
                    size="md"
                    showOnline={!isGroup}
                    isOnline={otherUser?.user?.isOnline}
                  />
                  {unread > 0 && (
                    <div className="absolute -top-1 -right-1 min-w-4 h-4 flex items-center justify-center px-1 rounded-full bg-[var(--ax-primary-500)] border border-[var(--ax-bg)] text-[8px] font-bold text-white shadow-sm">
                      {unread > 99 ? "99+" : unread}
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <div className="flex items-center justify-between gap-1">
                    <p className={`text-sm truncate ${unread > 0 ? "font-semibold text-[var(--ax-text-primary)]" : "text-[var(--ax-text-primary)]"}`}>
                      {displayName}
                    </p>
                    {lastMsg?.createdAt && (
                      <span className={`text-[9px] shrink-0 ${unread > 0 ? "text-[var(--ax-primary-400)] font-semibold" : "text-[var(--ax-text-tertiary)]"}`}>
                        {formatTime(lastMsg.createdAt)}
                      </span>
                    )}
                  </div>
                  {displaySubName && (
                    <p className="text-[10px] text-[var(--ax-text-tertiary)] truncate mt-0.5">
                      {displaySubName}
                    </p>
                  )}
                  {lastMsg && (
                    <p className={`text-[11px] truncate mt-0.5 ${unread > 0 ? "text-[var(--ax-text-primary)] font-medium" : "text-[var(--ax-text-secondary)]"}`}>
                      {lastMsg.sender?._id === authUser?._id ? "You: " : (lastMsg.sender?.username ? `${lastMsg.sender.username}: ` : "")}
                      {lastMsg.content || lastMsg.text || "[Media]"}
                    </p>
                  )}
                </div>
                {showSummary && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      fetchAISummary(chat._id, e);
                    }}
                    disabled={chatSummaryState?.loading}
                    className={`p-2 rounded-lg border transition-all duration-200 shrink-0 ${
                      chatSummaryState?.loading
                        ? "border-pink-500/30 bg-pink-500/10 text-pink-300"
                        : "border-pink-500/30 bg-pink-500/10 text-pink-300 hover:bg-pink-500 hover:text-white hover:border-pink-500"
                    }`}
                    title="AI Summary"
                  >
                    {chatSummaryState?.loading ? (
                      <Loader className="w-3.5 h-3.5 animate-spin" />
                    ) : (
                      <Sparkles className="w-4 h-4" />
                    )}
                  </button>
                )}
              </button>
            );
          })
        )}
      </div>

      {/* AI Summary Modal */}
      {activeSummaryModal && (
        <div
          className="fixed inset-0 bg-[var(--ax-bg)]/70 backdrop-blur-sm flex items-end sm:items-center justify-center z-50 p-4"
          onClick={closeSummaryModal}
        >
          <div
            className="summary-modal-animate ax-glass border border-white/20 rounded-3xl shadow-2xl w-full max-w-lg max-h-[80vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between px-6 py-5 border-b border-[var(--ax-border)] shrink-0">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl ax-gradient-bg flex items-center justify-center shadow-lg shadow-[var(--ax-primary-500)]/20">
                  <Bot className="w-4 h-4 text-white" />
                </div>
                <div>
                  <p className="text-[10px] font-bold text-[var(--ax-text-tertiary)] uppercase tracking-widest">AI Summary</p>
                  <p className="text-sm font-semibold text-[var(--ax-text-primary)] leading-tight truncate max-w-50">
                    {activeSummaryChatName || "Discussion"}
                  </p>
                </div>
              </div>
              <button
                onClick={closeSummaryModal}
                className="p-2 hover:bg-gradient-to-br from-[var(--ax-card-from)] via-[var(--ax-card-via)] to-[var(--ax-card-to)] rounded-full text-[var(--ax-text-secondary)] hover:text-[var(--ax-text-primary)] transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-none px-6 py-5">
              {summaryState[activeSummaryModal]?.loading && (
                <div className="flex flex-col items-center justify-center py-10 gap-4">
                  <div className="relative w-12 h-12">
                    <div className="absolute inset-0 rounded-full ax-gradient-bg opacity-20 animate-ping" />
                    <div className="relative w-12 h-12 rounded-full ax-gradient-bg opacity-30 flex items-center justify-center border border-[var(--ax-primary-500)]/30">
                      <Sparkles className="w-5 h-5 text-white animate-pulse" />
                    </div>
                  </div>
                  <div className="text-center">
                    <p className="shimmer-text text-sm font-bold">Generating summary…</p>
                    <p className="text-[var(--ax-text-tertiary)] text-xs mt-1">Reading through your unread messages</p>
                  </div>
                </div>
              )}

              {summaryState[activeSummaryModal]?.error && (
                <div className="bg-[var(--ax-danger-500)]/10 border border-[var(--ax-danger-500)]/20 rounded-2xl p-4 flex items-start gap-3">
                  <AlertCircle className="w-4 h-4 text-[var(--ax-danger-500)] shrink-0 mt-0.5" />
                  <div>
                    <p className="text-[var(--ax-danger-500)] text-sm font-semibold">Could not generate summary</p>
                    <p className="text-[var(--ax-text-secondary)] text-xs mt-1">{summaryState[activeSummaryModal].error}</p>
                  </div>
                </div>
              )}

              {summaryState[activeSummaryModal]?.summary && (
                <div className="space-y-4">
                  <div className="flex items-center gap-2">
                    <div className="h-px flex-1 bg-linear-to-r from-transparent via-[var(--ax-primary-500)]/30 to-transparent" />
                    <Sparkles className="w-3 h-3 text-[var(--ax-primary-400)]/60" />
                    <div className="h-px flex-1 bg-linear-to-r from-transparent via-[var(--ax-primary-500)]/30 to-transparent" />
                  </div>
                  <div className="bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] rounded-2xl p-5">
                    <p className="text-[var(--ax-text-primary)] text-sm leading-relaxed whitespace-pre-wrap">
                      {summaryState[activeSummaryModal].summary}
                    </p>
                  </div>
                  <p className="text-[10px] text-[var(--ax-text-tertiary)] text-center flex items-center justify-center gap-1.5">
                    <Bot className="w-3 h-3" />
                    Generated from your unread messages · Not a substitute for reading
                  </p>
                </div>
              )}

              {!summaryState[activeSummaryModal]?.loading &&
                !summaryState[activeSummaryModal]?.error &&
                !summaryState[activeSummaryModal]?.summary && (
                  <div className="text-center py-8 text-[var(--ax-text-secondary)] text-sm">
                    No summary available.
                  </div>
                )}
            </div>

            <div className="px-6 pb-5 pt-3 border-t border-[var(--ax-border)]/60 shrink-0">
              <button
                onClick={closeSummaryModal}
                className="w-full py-2.5 rounded-xl bg-[var(--ax-surface)] hover:bg-gradient-to-br from-[var(--ax-card-from)] via-[var(--ax-card-via)] to-[var(--ax-card-to)] text-[var(--ax-text-secondary)] hover:text-[var(--ax-text-primary)] text-sm font-semibold transition-all"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
