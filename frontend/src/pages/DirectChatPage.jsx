import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useGetUser } from "../hooks/useGetUser.js";
import { useSocket } from "../hooks/useSocket.js";
import {
  getChatById,
  getChatMessages,
  sendFileMessage,
  searchMessages,
  semanticSearchMessages,
} from "../lib/api.js";
import {
  Send,
  Search,
  Paperclip,
  ChevronLeft,
  X,
  Download,
  Check,
  CheckCheck,
  Trash2,
  Plus,
  CornerUpLeft,
  CircleX,
  Reply,
  Smile,
  Copy,
  Pencil,
  Trash,
  UserX,
  Sparkles,
  LayoutTemplate,
  Phone,
  Video,
  CalendarPlus,
} from "lucide-react";
import { useCall } from "../context/CallContext.jsx";
import { BoardsPage } from "./BoardsPage.jsx";
import { ScheduleMeetingModal } from "../components/ScheduleMeetingModal.jsx";
import { MeetingBanner } from "../components/MeetingBanner.jsx";
import { getMeetingsForChat } from "../lib/api.js";

/* ─── PIE MENU SLICES ─────────────────────────────────────────────────────── */
/* All 6 slices used for MY messages — aurora gradient segments */
const PIE_SLICES_ME = [
  { id: "reply",     Icon: Reply,  lightColor: "#34d399", darkColor: "#065f46" },
  { id: "react",     Icon: Smile,  lightColor: "#fbbf24", darkColor: "#92400e" },
  { id: "deleteMe",  Icon: UserX,  lightColor: "#a78bfa", darkColor: "#4c1d95" },
  { id: "deleteAll", Icon: Trash,  lightColor: "#fb7185", darkColor: "#881337" },
  { id: "copy",      Icon: Copy,   lightColor: "#22d3ee", darkColor: "#155e75" },
  { id: "edit",      Icon: Pencil, lightColor: "#e879f9", darkColor: "#86198f" },
];

/* Only 4 slices for messages received from OTHER user */
const PIE_SLICES_OTHER = [
  { id: "reply",    Icon: Reply,  lightColor: "#34d399", darkColor: "#065f46" },
  { id: "react",    Icon: Smile,  lightColor: "#fbbf24", darkColor: "#92400e" },
  { id: "copy",     Icon: Copy,   lightColor: "#22d3ee", darkColor: "#155e75" },
  { id: "deleteMe", Icon: UserX,  lightColor: "#a78bfa", darkColor: "#4c1d95" },
];

const REACTION_RING = [
  { emoji: "❤️", color: "#f43f5e" },
  { emoji: "😂", color: "#f59e0b" },
  { emoji: "😮", color: "#06b6d4" },
  { emoji: "😢", color: "#3b82f6" },
  { emoji: "👍", color: "#10b981" },
  { emoji: "👎", color: "#8b5cf6" },
  { emoji: "🔥", color: "#f97316" },
  { emoji: "💯", color: "#a855f7" },
];

/* ─── MAIN COMPONENT ─────────────────────────────────────────────────────── */
export const DirectChatPage = () => {
  const { chatId } = useParams();
  const { authUser, isLoading: userLoading } = useGetUser();
  const socket = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const { startCall, callState, isInCall } = useCall();

  const messagesContainerRef = useRef();
  const userNearBottomRef = useRef(true);
  const fileInputRef = useRef();
  const messageRefs = useRef({});
  const typingTimeoutRef = useRef(null);

  const [showBoards, setShowBoards] = useState(location.state?.openBoards || false);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [typingUser, setTypingUser] = useState(null);
  const [onlineUsers, setOnlineUsers] = useState([]);
  const [lastSeen, setLastSeen] = useState(null);
  const [loadingOlder, setLoadingOlder] = useState(false);
  const [hasMoreMessages, setHasMoreMessages] = useState(true);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [isUploading, setIsUploading] = useState(false);
  const [selectedFile, setSelectedFile] = useState(null);
  const [filePreview, setFilePreview] = useState(null);
  const [openMenuId, setOpenMenuId] = useState(null);
  const [reactionModeId, setReactionModeId] = useState(null);
  const [editingMessage, setEditingMessage] = useState(null);
  const [deletingMessage, setDeletingMessage] = useState(null);
  const [replyingTo, setReplyingTo] = useState(null);
  const [highlightedId, setHighlightedId] = useState(null);
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchType, setSearchType] = useState("exact");
  const [searchRequestId, setSearchRequestId] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [searchHasMore, setSearchHasMore] = useState(true);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [floatingReactions, setFloatingReactions] = useState([]);
  const [showScheduleModal, setShowScheduleModal] = useState(location.state?.openScheduleModal || false);

  const { data: chatDetails, isLoading: chatDetailsLoading } = useQuery({
    queryKey: ["chatDetails", chatId],
    queryFn: () => getChatById(chatId),
    enabled: !!chatId,
  });
  const { data: chatHistory } = useQuery({
    queryKey: ["chatMessages", chatId],
    queryFn: () => getChatMessages(chatId),
    enabled: !!chatId,
  });
  const { data: meetingsData, refetch: refetchMeetings } = useQuery({
    queryKey: ["meetings", chatId],
    queryFn: () => getMeetingsForChat(chatId),
    enabled: !!chatId,
    refetchOnMount: true,
    refetchInterval: 30000,
  });
  const meetings = meetingsData?.data || [];

  const otherUserInfo = useMemo(() => {
    if (!chatDetails?.data || !authUser) return {};
    const other = chatDetails.data.participants.find(
      (p) => p.user?._id?.toString() !== authUser._id?.toString(),
    );
    return other?.user || other || {};
  }, [chatDetails, authUser]);

  const isOtherUserOnline =
    otherUserInfo?._id && onlineUsers.includes(otherUserInfo._id.toString());

  /* Spawn floaters randomly across the full viewport */
  const spawnFloatingReactions = (emoji) => {
    const count = 14;
    const newParticles = Array.from({ length: count }, (_, i) => ({
      emoji,
      id: Date.now() + i + Math.random(),
      x: 2 + Math.random() * 94,
      y: 5 + Math.random() * 80,
    }));
    setFloatingReactions((prev) => [...prev, ...newParticles]);
  };

  const broadcastFloatingReaction = (emoji) => {
    spawnFloatingReactions(emoji);
    if (socket && chatId) {
      socket.emit("floating-reaction", {
        chatId: chatId.trim(),
        emoji
      });
    }
  };

  const handleSendMessage = async (e) => {
    e.preventDefault();

    if (selectedFile) {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (newMessage.trim()) formData.append("text", newMessage);
      if (replyingTo) formData.append("replyTo", replyingTo.id);
      try {
        setIsUploading(true);
        setUploadProgress(0);
        const res = await sendFileMessage(chatId, formData, (p) =>
          setUploadProgress(p),
        );
        if (res.success) {
          setMessages(prev => {
            if (prev.some(m => m._id === res.data._id)) return prev;
            return [...prev, res.data];
          });
          if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
          socket.emit("not-typing", { chatId });
          socket.emit("send-message", { ...res.data, chatId }, (response) => {
            if (!response?.success) console.error("File message broadcast failed:", response?.message);
          });
          setNewMessage("");
          cancelFile();
          setReplyingTo(null);
        }
      } catch (err) {
        console.error(err);
      } finally {
        setTimeout(() => {
          setIsUploading(false);
          setUploadProgress(0);
        }, 600);
      }
      return;
    }

    if (!newMessage.trim()) return;

    const textMessageData = {
      chatId,
      text: newMessage,
      replyTo: replyingTo ? replyingTo.id : null,
    };

    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    socket.emit("not-typing", { chatId });
    socket.emit("send-message", textMessageData, (res) => {
      if (!res?.success) {
        console.error("Message failed to send:", res?.message);
      }
    });

    setNewMessage("");
    setReplyingTo(null);
  };

  const handleMediaLoad = () => {
    const container = messagesContainerRef.current;
    if (container && userNearBottomRef.current)
      container.scrollTop = container.scrollHeight;
  };

  const handleFileSelect = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => setFilePreview(reader.result);
      reader.readAsDataURL(file);
    } else {
      setFilePreview("non-image");
    }
  };

  const cancelFile = () => {
    if (isUploading) return;
    setSelectedFile(null);
    setFilePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const getFileName = (url) =>
    url ? url.split("/").pop().split("?")[0] : "file";

  const handleDownload = async (url, filename) => {
    try {
      const response = await fetch(url);
      const blob = await response.blob();
      const a = document.createElement("a");
      a.href = window.URL.createObjectURL(blob);
      a.download = filename;
      document.body.appendChild(a);
      a.click();
      a.remove();
    } catch (err) {
      console.error(err);
    }
  };

  const onTypingChange = (e) => {
    setNewMessage(e.target.value);
    if (!socket || !chatId) return;
    socket.emit("typing", { chatId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(
      () => socket.emit("not-typing", { chatId }),
      1500,
    );
  };

  const formatMessageTime = (dateString) => {
    if (!dateString) return "";
    return new Date(dateString).toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  const getDateLabel = (dateString) => {
    const date = new Date(dateString);
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString([], {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const deleteMessage = (messageId, type) => {
    socket.emit("delete-message", { messageId, chatId, type }, (res) => {
      if (res.success && type === "me") {
        setMessages((prev) => prev.filter((msg) => msg._id !== messageId));
      }
    });
  };

  const editMessage = (messageId, newText) => {
    socket.emit("edit-message", { messageId, chatId, newText }, (res) => {
      if (!res.success) console.log("Edit failed");
    });
  };

  const reactToMessage = (messageId, emoji) => {
    broadcastFloatingReaction(emoji);
    setMessages((prev) =>
      prev.map((msg) => {
        if (msg._id !== messageId) return msg;
        const reactions = msg.reactions || [];
        const existingIdx = reactions.findIndex(r => r.user?._id?.toString() === authUser._id?.toString());
        let newReactions;
        if (existingIdx !== -1) {
          newReactions = reactions.map((r, i) => i === existingIdx ? { ...r, emoji } : r);
        } else {
          newReactions = [...reactions, { user: { _id: authUser._id }, emoji }];
        }
        return { ...msg, reactions: newReactions };
      }),
    );
    socket.emit("react-message", { messageId, emoji, chatId }, (response) => {
      if (!response.success) console.error(response.message);
    });
  };

  const copyMessage = (text) => {
    if (text) navigator.clipboard.writeText(text).catch(() => {});
  };

  const handleSearch = async (query, page = 1) => {
    setSearchQuery(query);
    if (!query.trim()) { setSearchResults([]); setSearchHasMore(true); setSearchPage(1); return; }
    const requestId = searchRequestId + 1;
    setSearchRequestId(requestId);
    try {
      setSearchLoading(true);
      const res = searchType === "semantic"
        ? await semanticSearchMessages(chatId, query)
        : await searchMessages(chatId, query, page, 20);
      setSearchRequestId(current => {
        if (current === requestId && res?.data?.messages) {
          const msgs = res.data.messages;
          if (searchType === "semantic") {
            setSearchResults(msgs.filter(m => m.score >= 0.3));
            setSearchHasMore(false);
          } else {
            const newResults = page === 1 ? msgs : [...searchResults, ...msgs];
            setSearchResults(newResults);
            setSearchHasMore(res.data.pagination?.hasMore ?? false);
            setSearchPage(page);
          }
        }
        return current;
      });
    } catch (err) {
      console.error(err);
    } finally {
      setSearchRequestId(current => {
        if (current === requestId) setSearchLoading(false);
        return current;
      });
    }
  };

  const loadMoreSearchResults = () => {
    if (searchLoading || !searchHasMore || searchType === "semantic") return;
    handleSearch(searchQuery, searchPage + 1);
  };

  const handleSearchClick = (msg) => {
    setIsSearching(false);
    if (!messages.some((m) => m._id === msg._id)) {
      setMessages((prev) =>
        [...prev, msg].sort(
          (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
        ),
      );
    }
    setTimeout(() => scrollToMessage(msg._id), 100);
  };

  const loadOlderMessages = useCallback(async () => {
    if (loadingOlder || !hasMoreMessages || messages.length === 0) return;
    try {
      setLoadingOlder(true);
      const oldestMessageId = messages[0]._id;
      const res = await getChatMessages(chatId, oldestMessageId);
      const olderMessages = res?.data || [];
      if (!olderMessages.length) { setHasMoreMessages(false); return; }
      const container = messagesContainerRef.current;
      const prevHeight = container.scrollHeight;
      setMessages((prev) => {
        const existingIds = new Set(prev.map((m) => m._id));
        const filtered = olderMessages.filter((m) => !existingIds.has(m._id));
        return [...filtered, ...prev].sort(
          (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
        );
      });
      requestAnimationFrame(() => {
        const newHeight = container.scrollHeight;
        container.scrollTop = newHeight - prevHeight;
      });
    } catch (err) {
      console.error(err);
    } finally {
      setLoadingOlder(false);
    }
  }, [loadingOlder, hasMoreMessages, chatId, messages]);

  const scrollToMessage = (msgId) => {
    const element = messageRefs.current[msgId];
    if (element) {
      element.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedId(msgId);
      setTimeout(() => setHighlightedId(null), 5000);
    }
  };

  useEffect(() => {
    if (!socket || !chatId || !authUser) return;
    if (!socket.connected) socket.connect();
    socket.emit("join-chat", chatId.trim());

    const handleReceiveMessage = (message) => {
      const incomingChatId =
        typeof message.chat === "object" ? message.chat._id : message.chat;
      if (incomingChatId !== chatId) return;
      // Sender stopped typing (they sent a message)
      if (message.sender?._id?.toString() !== authUser?._id?.toString()) {
        setTypingUser(null);
      }
      setMessages((prev) => {
        if (prev.some((m) => m._id === message._id)) return prev;
        return [...prev, message];
      });
    };
    const handleTyping = ({ chatId: typingChatId, username, userId }) => {
      if (typingChatId === chatId && userId !== authUser._id) setTypingUser(username);
    };
    const handleStopTyping = ({ chatId: typingChatId }) => {
      if (typingChatId === chatId) setTypingUser(null);
    };
    const handleOnlineUsers = (users) => setOnlineUsers(users);
    const handleLastSeenUpdate = ({ userId, lastSeen: newLastSeen }) => {
      if (userId === otherUserInfo?._id) setLastSeen(newLastSeen);
    };
    const handleMessagesSeen = ({ chatId: seenChatId, userId }) => {
      if (seenChatId !== chatId) return;
      setMessages((prev) =>
        prev.map((msg) => {
          if (msg.sender === userId || msg.seenBy?.includes(userId)) return msg;
          return { ...msg, seenBy: [...(msg.seenBy || []), userId] };
        }),
      );
    };
    const handleMessageDeleted = ({ messageId }) => {
      setMessages((prev) =>
        prev.map((msg) =>
          msg._id === messageId
            ? { ...msg, type: "text", text: "This message was deleted", fileUrl: null }
            : msg,
        ),
      );
    };
    const handleMessageEdited = (updatedMessage) => {
      setMessages((prev) =>
        prev.map((msg) => msg._id === updatedMessage._id ? updatedMessage : msg),
      );
    };
    const handleReactionUpdate = (updatedMessage) => {
      setMessages((prev) =>
        prev.map((msg) => msg._id === updatedMessage._id ? updatedMessage : msg),
      );
    };
    const handleFloatingReaction = ({ chatId: fChatId, emoji }) => {
      if (fChatId?.trim() === chatId?.trim()) {
        spawnFloatingReactions(emoji);
      }
    };

    const handleCallEnded = ({ chatId: cid }) => {
      if (cid?.toString() === chatId?.toString()) refetchMeetings();
    };

    const handleMeetingScheduled = ({ chatId: cid }) => {
      if (cid?.toString() === chatId?.toString()) refetchMeetings();
    };

    const handleMeetingCanceled = ({ chatId: cid }) => {
      if (cid?.toString() === chatId?.toString()) refetchMeetings();
    };

    socket.on("messagesSeen", handleMessagesSeen);
    socket.on("receive-message", handleReceiveMessage);
    socket.on("user-typing", handleTyping);
    socket.on("stop-typing", handleStopTyping);
    socket.on("onlineUsers", handleOnlineUsers);
    socket.on("lastSeenUpdate", handleLastSeenUpdate);
    socket.on("message-deleted", handleMessageDeleted);
    socket.on("message-edited", handleMessageEdited);
    socket.on("message-reacted", handleReactionUpdate);
    socket.on("floating-reaction", handleFloatingReaction);
    socket.on("call:ended", handleCallEnded);
    socket.on("group-call:ended", handleCallEnded);
    socket.on("meeting:scheduled", handleMeetingScheduled);
    socket.on("meeting:canceled", handleMeetingCanceled);
    socket.emit("get-online-users");
    if (otherUserInfo?._id) {
      socket.emit("get-last-seen", otherUserInfo._id, (res) => {
        if (res.success && res.status === "offline") setLastSeen(res.lastSeen);
      });
    }

    const handleReconnect = () => {
      socket.emit("join-chat", chatId.trim());
      socket.emit("get-online-users");
    };
    socket.on("connect", handleReconnect);

    return () => {
      socket.off("connect", handleReconnect);
      socket.off("receive-message", handleReceiveMessage);
      socket.off("user-typing", handleTyping);
      socket.off("stop-typing", handleStopTyping);
      socket.off("onlineUsers", handleOnlineUsers);
      socket.off("lastSeenUpdate", handleLastSeenUpdate);
      socket.off("messagesSeen", handleMessagesSeen);
      socket.off("message-deleted", handleMessageDeleted);
      socket.off("message-edited", handleMessageEdited);
      socket.off("message-reacted", handleReactionUpdate);
      socket.off("floating-reaction", handleFloatingReaction);
      socket.off("call:ended", handleCallEnded);
      socket.off("group-call:ended", handleCallEnded);
      socket.off("meeting:scheduled", handleMeetingScheduled);
      socket.off("meeting:canceled", handleMeetingCanceled);
    };
  }, [socket, chatId, authUser, otherUserInfo, refetchMeetings]);

  useEffect(() => {
    if (chatHistory?.data) {
      const sortedMessages = [...chatHistory.data].sort(
        (a, b) => new Date(a.createdAt) - new Date(b.createdAt),
      );
      setMessages(sortedMessages);
    }
  }, [chatHistory]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !socket) return;
    const handleScroll = () => {
      const threshold = 120;
      const position =
        container.scrollHeight - container.scrollTop - container.clientHeight;
      userNearBottomRef.current = position < threshold;
      if (position < threshold) socket.emit("mark-seen", { chatId });
      if (container.scrollTop <= 50 && !loadingOlder && hasMoreMessages)
        loadOlderMessages();
    };
    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [loadOlderMessages, socket, chatId, loadingOlder, hasMoreMessages]);

  useEffect(() => {
    if (!socket || !chatId) return;
    socket.emit("mark-seen", { chatId });
  }, [chatId, socket]);

  useEffect(() => {
    const closeMenu = () => { setOpenMenuId(null); setReactionModeId(null); };
    window.addEventListener("click", closeMenu);
    return () => window.removeEventListener("click", closeMenu);
  }, []);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !userNearBottomRef.current) return;
    requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
  }, [messages, typingUser]);

  if (userLoading || chatDetailsLoading) {
    return (
      <div className="h-screen bg-[var(--ax-bg)] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[var(--ax-primary-500)]" />
      </div>
    );
  }

  /* ── Pie geometry helpers ── */
  const toRad = (deg) => (deg * Math.PI) / 180;

  /* Build arc path for N-slice wheel with given radii and centre */
  const makePieArc = (i, N, R1, R2, CX, CY) => {
    const step = 360 / N;
    const a0 = toRad(i * step - 90 - step / 2 + 2);
    const a1 = toRad(i * step - 90 + step / 2 - 2);
    const x0 = CX + R2 * Math.cos(a0), y0 = CY + R2 * Math.sin(a0);
    const x1 = CX + R2 * Math.cos(a1), y1 = CY + R2 * Math.sin(a1);
    const x2 = CX + R1 * Math.cos(a1), y2 = CY + R1 * Math.sin(a1);
    const x3 = CX + R1 * Math.cos(a0), y3 = CY + R1 * Math.sin(a0);
    return `M${x0},${y0} A${R2},${R2} 0 0,1 ${x1},${y1} L${x2},${y2} A${R1},${R1} 0 0,0 ${x3},${y3} Z`;
  };

  const makeIconPos = (i, N, R1, R2, CX, CY) => {
    const step = 360 / N;
    const a = toRad(i * step - 90);
    const r = (R1 + R2) / 2;
    return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
  };

  /* My messages: 6-slice wheel */
  const PIE_ME   = { R1: 20, R2: 60, CX: 80, CY: 80, SIZE: 160 };
  /* Other user messages: 4-slice wheel — slightly smaller */
  const PIE_OTH  = { R1: 18, R2: 50, CX: 66, CY: 66, SIZE: 132 };

  return (
    <div className="flex flex-col h-full bg-[var(--ax-bg)] text-[var(--ax-text-primary)] w-full overflow-hidden relative">
      <style>{`
        @keyframes popIn  { from{opacity:0;transform:scale(0.6)} to{opacity:1;transform:scale(1)} }
        @keyframes floatUp {
          0%  {opacity:0;transform:translateY(0) scale(0.5)}
          12% {opacity:1;transform:translateY(-18px) scale(1.15)}
          80% {opacity:0.8;transform:translateY(-160px) scale(1)}
          100%{opacity:0;transform:translateY(-220px) scale(0.7)}
        }
        @keyframes highlight-pulse {
          0%  {background-color:rgba(139,92,246,0.35)}
          100%{background-color:transparent}
        }
        .message-highlight{animation:highlight-pulse 2s ease-out}
        .scrollbar-none{scrollbar-width:none;-ms-overflow-style:none}
        .scrollbar-none::-webkit-scrollbar{display:none}
        .msg-group:hover .msg-menu-trigger{opacity:1!important}
        .custom-scrollbar::-webkit-scrollbar{width:4px}
        .custom-scrollbar::-webkit-scrollbar-track{background:transparent}
        .custom-scrollbar::-webkit-scrollbar-thumb{background:var(--ax-surface-hover);border-radius:2px}
        .pie-slice{cursor:pointer;transition:opacity 0.15s}
        .pie-slice:hover{opacity:0.55}
      `}</style>

      {/* ── FLOATING REACTIONS — random positions within chat window ── */}
      {floatingReactions.map((r) => (
        <div
          key={r.id}
          style={{
            position: "absolute",
            left: `${r.x}%`,
            top: `${r.y}%`,
            fontSize: "1.8rem",
            zIndex: 200,
            pointerEvents: "none",
            animation: "floatUp 3.2s ease-out forwards",
          }}
          onAnimationEnd={() =>
            setFloatingReactions((prev) => prev.filter((p) => p.id !== r.id))
          }
        >
          {r.emoji}
        </div>
      ))}

      {/* ── HEADER ── */}
      <div className="p-3 sm:p-4 border-b border-[var(--ax-border)] ax-glass flex items-center justify-between sticky top-0 z-10 w-full">
        <div className="flex items-center gap-2 sm:gap-4">
          <Link
            to="/discussions"
            className="p-2 hover:bg-[var(--ax-surface)] rounded-full transition-colors"
          >
            <ChevronLeft className="w-5 h-5 text-[var(--ax-text-tertiary)]" />
          </Link>
          <button
            onClick={() => setIsProfileOpen(true)}
            className="flex items-center gap-3 text-left group"
          >
            <div className="relative">
              {otherUserInfo.profilePhoto ? (
                <img
                  src={otherUserInfo.profilePhoto}
                  className="w-10 h-10 rounded-full object-cover border-2 border-[var(--ax-border-strong)] group-hover:border-[var(--ax-primary-400)] transition-colors"
                  alt=""
                />
              ) : (
                <div className="w-10 h-10 rounded-full bg-linear-to-br from-[var(--ax-gradient-1)] to-[var(--ax-gradient-2)] flex items-center justify-center text-[var(--ax-text-primary)] font-bold text-xs">
                  {otherUserInfo.fullname?.charAt(0).toUpperCase()}
                </div>
              )}
              {isOtherUserOnline && (
                <div className="absolute -bottom-0.5 -right-0.5 w-3 h-3 bg-[var(--ax-success-500)] border-2 border-[var(--ax-bg)] rounded-full shadow-lg shadow-[var(--ax-success-500)]/30" />
              )}
            </div>
            <div className="min-w-0">
              <h2 className="font-display font-bold text-[var(--ax-text-primary)] text-sm truncate group-hover:text-[var(--ax-primary-400)] transition-colors">
                {otherUserInfo.username || "Discussion"}
              </h2>
              <p className="text-[11px] font-black tracking-widest leading-tight uppercase">
                <span className={isOtherUserOnline ? "text-[var(--ax-success-500)]" : "text-[var(--ax-text-tertiary)]"}>
                  {isOtherUserOnline
                    ? "ONLINE"
                    : lastSeen
                    ? `LAST SEEN ${new Date(lastSeen)
                        .toLocaleString([], { month: "short", day: "numeric", hour: "2-digit", minute: "2-digit" })
                        .toUpperCase()}`
                    : "OFFLINE"}
                </span>
              </p>
            </div>
          </button>
        </div>
        <div className="flex items-center gap-0.5 sm:gap-1">
          <button
            onClick={() => setIsSearching(!isSearching)}
            className="p-2 hover:bg-[var(--ax-surface)] rounded-full transition-colors text-[var(--ax-text-tertiary)] hover:text-[var(--ax-gradient-3)]"
            title="Search"
          >
            <Search className="w-5 h-5" />
          </button>
          <button
            onClick={() => startCall(otherUserInfo._id, "audio", otherUserInfo)}
            disabled={!isOtherUserOnline || isInCall}
            className={`p-2 rounded-full transition-colors ${
              !isOtherUserOnline || isInCall
                ? "text-[var(--ax-text-tertiary)]/40 cursor-not-allowed"
                : "hover:bg-[var(--ax-surface)] text-[var(--ax-text-tertiary)] hover:text-[var(--ax-success-500)]"
            }`}
            title={
              !isOtherUserOnline
                ? "User is offline"
                : isInCall
                ? "Already in a meeting"
                : "Voice meeting"
            }
          >
            <Phone className="w-5 h-5" />
          </button>
          <button
            onClick={() => startCall(otherUserInfo._id, "video", otherUserInfo)}
            disabled={!isOtherUserOnline || isInCall}
            className={`p-2 rounded-full transition-colors ${
              !isOtherUserOnline || isInCall
                ? "text-[var(--ax-text-tertiary)]/40 cursor-not-allowed"
                : "hover:bg-[var(--ax-surface)] text-[var(--ax-text-tertiary)] hover:text-[var(--ax-primary-400)]"
            }`}
            title={
              !isOtherUserOnline
                ? "User is offline"
                : isInCall
                ? "Already in a meeting"
                : "Video meeting"
            }
          >
            <Video className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowScheduleModal(true)}
            className="p-2 hover:bg-[var(--ax-surface)] rounded-full transition-colors text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)]"
            title="Schedule Meeting"
          >
            <CalendarPlus className="w-5 h-5" />
          </button>
          <button
            onClick={() => setShowBoards(true)}
            className="p-2 hover:bg-[var(--ax-surface)] rounded-full transition-colors text-[var(--ax-text-tertiary)] hover:text-[var(--ax-warning-500)]"
            title="Boards"
          >
            <LayoutTemplate className="w-5 h-5" />
          </button>
        </div>
      </div>

      {/* ── MEETING BANNER ── */}
      {meetings.map(m => (
        <MeetingBanner key={m._id} meeting={m} authUser={authUser}
          onStartCall={(type) => startCall(otherUserInfo._id, type, otherUserInfo)}
          onRefresh={refetchMeetings} />
      ))}

      {/* ── SEARCH OVERLAY ── */}
      {isSearching && (
        <div className="absolute inset-0 bg-[var(--ax-bg)]/95 backdrop-blur-xl z-50 flex flex-col animate-in fade-in duration-200">
          <div className="p-4 border-b border-[var(--ax-border)] bg-[var(--ax-bg-elevated)]/30 flex flex-col gap-4">
<div className="flex items-center gap-3">
              <button onClick={() => { setIsSearching(false); setSearchResults([]); setSearchQuery(""); }} className="p-2 hover:bg-[var(--ax-surface)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-colors">
                <ChevronLeft size={20} />
              </button>
              <div className="relative flex-1 flex items-center gap-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ax-text-tertiary)]" />
                <input
                  autoFocus value={searchQuery}
                  onChange={e => { const val = e.target.value; setSearchQuery(val); if (searchType === "exact") { handleSearch(val, 1); } else if (!val.trim()) { setSearchResults([]); } }}
                  onKeyDown={e => { if (searchType === "semantic" && e.key === "Enter" && searchQuery.trim()) handleSearch(searchQuery, 1); }}
                  placeholder="Search in conversation..."
                  className="w-full bg-[var(--ax-bg-elevated)]/50 border border-[var(--ax-surface)] text-[var(--ax-text-primary)] pl-10 pr-10 py-2.5 rounded-2xl outline-none focus:border-[var(--ax-primary-500)]/50 focus:ring-1 focus:ring-[var(--ax-primary-500)]/20 transition-all placeholder:text-[var(--ax-text-tertiary)] text-sm"
                />
                {searchType === "semantic" && searchQuery.trim() && (
                  <button
                    onClick={() => { handleSearch(searchQuery, 1); }}
                    className="absolute right-10 top-1/2 -translate-y-1/2 p-1.5 ax-gradient-bg rounded-lg text-white transition-colors flex items-center gap-1 shadow-lg shadow-[var(--ax-primary-500)]/25"
                  >
                    <Sparkles size={14} />
                  </button>
                )}
                {searchQuery && (
                  <button onClick={() => { setSearchQuery(""); setSearchResults([]); }} className="absolute right-3 top-1/2 -translate-y-1/2 text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)]">
                    <X size={16} />
                  </button>
                )}
              </div>
            </div>
            <div className="flex items-center gap-2">
              <span className="text-[10px] font-bold text-[var(--ax-text-tertiary)] uppercase tracking-wider">Search Mode:</span>
              <div className="flex bg-[var(--ax-surface)]/50 border border-[var(--ax-border)] rounded-xl p-1 gap-1">
                <button
                  onClick={() => { setSearchType("exact"); setSearchResults([]); setSearchQuery(""); }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                    searchType === "exact"
                      ? "bg-[var(--ax-primary-600)] text-white shadow-lg shadow-[var(--ax-primary-600)]/25"
                      : "text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] hover:bg-[var(--ax-surface-hover)]"
                  }`}
                >
                  <svg className="w-3.5 h-3.5" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M21 21l-5.197-5.197m0 0A7.5 7.5 0 105.196 5.196a7.5 7.5 0 0010.607 10.607z" />
                  </svg>
                  Exact
                </button>
                <button
                  onClick={() => { setSearchType("semantic"); setSearchResults([]); setSearchQuery(""); }}
                  className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
                    searchType === "semantic"
                      ? "bg-linear-to-r from-[var(--ax-primary-600)] to-[var(--ax-gradient-3)] text-white shadow-lg shadow-[var(--ax-primary-600)]/25"
                      : "text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] hover:bg-[var(--ax-surface-hover)]"
                  }`}
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  Smart
                </button>
              </div>
            </div>
          </div>
          <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar" onScroll={e => {
            const bottom = e.target.scrollHeight - e.target.scrollTop - e.target.clientHeight < 80;
            if (bottom && !searchLoading && searchHasMore && searchType === "exact") loadMoreSearchResults();
          }}>
            {searchLoading && (
              <div className="flex flex-col items-center justify-center py-10 space-y-3">
                <div className="relative">
                  <div className="h-8 w-8 border-2 border-[var(--ax-primary-500)]/30 rounded-full" />
                  <div className="absolute inset-0 animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[var(--ax-primary-500)]" style={{ borderColor: searchType === "semantic" ? "transparent border-[var(--ax-primary-500)]" : undefined }} />
                  {searchType === "semantic" && <div className="absolute inset-0 animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[var(--ax-primary-500)]" style={{ animationDirection: "reverse", animationDuration: "0.8s" }} />}
                </div>
                <span className="text-xs font-bold tracking-widest text-[var(--ax-text-tertiary)] uppercase">
                  {searchType === "semantic" ? "AI Analyzing..." : "Searching Archives"}
                </span>
              </div>
            )}
            {searchQuery && !searchLoading && searchResults.length > 0 && (
              <div className="px-1 pb-1">
                <p className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest">
                  {searchResults.length} {searchType === "semantic" ? "AI-Matched" : ""} Results Found
                </p>
              </div>
            )}
            {searchResults.map((msg, idx) => (
              <div key={`${msg._id}-${searchQuery}`} onClick={() => handleSearchClick(msg)}
                className="group p-4 bg-[var(--ax-bg-elevated)]/40 hover:bg-[var(--ax-bg-elevated)] border border-[var(--ax-border)] hover:border-[var(--ax-primary-500)]/30 rounded-2xl cursor-pointer transition-all duration-200 ax-card-glow">
                <div className="flex justify-between items-start mb-1.5">
                  <div className="flex items-center gap-2">
                    <span className="text-xs font-bold text-[var(--ax-primary-400)]">{msg.sender?.username}</span>
                    {msg.score && (
                      <span className="text-[10px] text-[var(--ax-primary-400)] bg-[var(--ax-primary-500)]/10 px-1.5 py-0.5 rounded-full">
                        {Math.round(msg.score * 100)}% match
                      </span>
                    )}
                  </div>
                  <span className="text-[10px] text-[var(--ax-text-tertiary)]">{new Date(msg.createdAt).toLocaleDateString([], { month:"short", day:"numeric", hour:"2-digit", minute:"2-digit" })}</span>
                </div>
                <p className="text-sm text-[var(--ax-text-primary)] line-clamp-2 leading-relaxed group-hover:text-[var(--ax-text-primary)]">
                  {msg.text || <span className="flex items-center gap-2 text-[var(--ax-text-tertiary)] italic"><Paperclip size={13} /> {msg.type}</span>}
                </p>
              </div>
            ))}
            {searchLoading && searchPage > 1 && (
              <div className="flex items-center justify-center py-3 text-xs text-[var(--ax-text-tertiary)]">
                <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-[var(--ax-primary-500)] mr-2" />
                Loading more...
              </div>
            )}
            {!searchLoading && searchResults.length === 0 && searchQuery && (
              <div className="flex flex-col items-center justify-center py-20 opacity-40">
                <div className="text-4xl mb-3">{searchType === "semantic" ? "✨" : "📂"}</div>
                <p className="text-sm font-bold text-[var(--ax-text-tertiary)]">
                  {searchType === "semantic" ? "No semantically similar messages found" : "No messages found"}
                </p>
                <p className="text-xs text-[var(--ax-text-tertiary)] mt-1">
                  {searchType === "semantic" ? "Try different words with similar meaning" : "Try a different keyword"}
                </p>
              </div>
            )}
            {!searchQuery && !searchLoading && (
              <div className="flex flex-col items-center justify-center py-20 opacity-30">
                <div className="text-4xl mb-3">{searchType === "semantic" ? "✨" : "💬"}</div>
                <p className="text-sm font-black tracking-[0.3em] uppercase text-[var(--ax-text-tertiary)]">
                  {searchType === "semantic" ? "Smart Search Active" : "Enter text to search"}
                </p>
                <p className="text-[15px] text-[var(--ax-text-tertiary)] mt-2 max-w-sm text-center leading-relaxed">
                  {searchType === "semantic"
                    ? "Search by meaning — finds messages with similar intent even with different words"
                    : "Find messages by exact keyword match"}
                </p>
              </div>
            )}
          </div>
        </div>
      )}

      {/* ── MESSAGES AREA ── */}
      <div
        ref={messagesContainerRef}
        className="flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 space-y-2 bg-[var(--ax-bg)] custom-scrollbar"
      >
        {loadingOlder && (
          <div className="text-center text-xs text-[var(--ax-text-tertiary)] py-2">
            Loading older messages...
          </div>
        )}

        {messages.map((message, index) => {
          const isMe = (message.sender?._id || message.sender) === authUser?._id;
          const isSeen = message.seenBy?.includes(otherUserInfo?._id);
          const isDelivered =
            !isSeen &&
            isOtherUserOnline &&
            (message.sender?._id || message.sender) === authUser?._id;
          const currentMessageDate = new Date(message.createdAt).toDateString();
          const prevMessageDate =
            index > 0 ? new Date(messages[index - 1].createdAt).toDateString() : null;
          const showDivider = currentMessageDate !== prevMessageDate;
          const isDeleted = message.text === "This message was deleted";
          const repliedMsg =
            message.replyTo && typeof message.replyTo === "object"
              ? message.replyTo
              : messages.find((m) => m._id === message.replyTo);
          const menuOpen = openMenuId === message._id;
          const inReactionMode = reactionModeId === message._id;

          /* Choose the correct slice set and geometry based on sender */
          const slices = isMe ? PIE_SLICES_ME : PIE_SLICES_OTHER;
          const geo    = isMe ? PIE_ME : PIE_OTH;
          const { R1, R2, CX, CY, SIZE } = geo;
          const Nslices = slices.length;

          return (
            <div
              key={message._id || index}
              className="flex flex-col"
              ref={(el) => (messageRefs.current[message._id] = el)}
            >
              {showDivider && (
                <div className="flex items-center justify-center my-8">
                  <div className="h-px flex-1 bg-[var(--ax-bg-elevated)]" />
                  <span className="px-4 text-[10px] font-bold text-[var(--ax-text-tertiary)] uppercase tracking-[0.2em] bg-[var(--ax-bg)]">
                    {getDateLabel(message.createdAt)}
                  </span>
                  <div className="h-px flex-1 bg-[var(--ax-bg-elevated)]" />
                </div>
              )}

              <div className={`flex flex-col mb-4 ${isMe ? "items-end" : "items-start"}`}>
                <div
                  className={`flex items-center gap-2 max-w-[90%] md:max-w-[75%] msg-group ${
                    isMe ? "flex-row" : "flex-row-reverse"
                  }`}
                >
                  {/* ── PIE TRIGGER + INLINE PIE WHEEL ── */}
                  {!isDeleted && editingMessage?.id !== message._id && (
                    <div className="shrink-0 self-center relative" style={{ zIndex: 50 }}>
                      {/* Trigger */}
                      {/* Only render the trigger if the menu is NOT open */}
                      {!menuOpen && (
                        <button
                          className="msg-menu-trigger w-7 h-7 rounded-full border border-[var(--ax-surface-hover)] flex items-center justify-center cursor-pointer transition-all duration-200 opacity-0 group-hover:opacity-100 bg-[var(--ax-bg-elevated)] text-[var(--ax-text-tertiary)] hover:text-[var(--ax-primary-400)]"
                          onClick={(e) => {
                            e.stopPropagation();
                            setOpenMenuId(message._id);
                            setReactionModeId(null);
                          }}
                        >
                          <Plus size={14} strokeWidth={2.5} />
                        </button>
                      )}

                      {/* ── RADIAL PIE WHEEL ── */}
                      {menuOpen && (
                        <div
                          onClick={(e) => e.stopPropagation()}
                          className="absolute z-50"
                          style={{
                            /*
                              Align the CENTRE of the wheel with the CENTRE of the trigger button.
                              Trigger is 28px (w-7). Wheel centre = CY px from top of wheel div.
                              So offset top = (28/2) - CY = 14 - CY  →  centres them.
                            */
                            top: `${14 - CY}px`,
                            [isMe ? "right" : "left"]: "calc(100% + 6px)",
                            animation: "popIn 0.22s cubic-bezier(0.34,1.56,0.64,1) both",
                            filter: "drop-shadow(0 8px 24px rgba(0,0,0,0.85))",
                          }}
                        >
                          <div style={{ position: "relative", width: SIZE, height: SIZE }}>
                            <svg
                              width={SIZE}
                              height={SIZE}
                              style={{ position: "absolute", inset: 0, overflow: "visible" }}
                            >
                              <defs>
                                {slices.map((s) => (
                                  <radialGradient key={s.id} id={`rg-${s.id}-${message._id}`} cx="50%" cy="50%" r="50%">
                                    <stop offset="0%"   stopColor={s.lightColor} stopOpacity="0.92" />
                                    <stop offset="100%" stopColor={s.darkColor}  stopOpacity="0.75" />
                                  </radialGradient>
                                ))}
                              </defs>

                              {/* outer bg */}
                              <circle cx={CX} cy={CY} r={R2 + 6} fill="var(--ax-bg-elevated)" fillOpacity="0.97" />
                              <circle cx={CX} cy={CY} r={R2 + 6} fill="none" stroke="var(--ax-border-strong)" strokeWidth="1" />

                              {/* arc segments */}
                              {slices.map((s, i) => (
                                <path
                                  key={s.id}
                                  d={makePieArc(i, Nslices, R1, R2, CX, CY)}
                                  fill={`url(#rg-${s.id}-${message._id})`}
                                  stroke="var(--ax-bg)"
                                  strokeWidth="1.5"
                                  className="pie-slice"
                                  onClick={() => {
                                    if (s.id === "react") {
                                      setReactionModeId(message._id);
                                      return;
                                    }
                                    setOpenMenuId(null);
                                    setReactionModeId(null);
                                    if (s.id === "reply") {
                                      setReplyingTo({ id: message._id, text: message.text, sender: message.sender, type: message.type });
                                    } else if (s.id === "copy") {
                                      copyMessage(message.text);
                                    } else if (s.id === "edit") {
                                      setEditingMessage({ id: message._id, text: message.text });
                                    } else if (s.id === "deleteMe") {
                                      setDeletingMessage({ id: message._id, type: "me" });
                                    } else if (s.id === "deleteAll") {
                                      setDeletingMessage({ id: message._id, type: "everyone" });
                                    }
                                  }}
                                />
                              ))}

                              {/* spokes */}
                              {slices.map((_, i) => {
                                const a = toRad(i * (360 / Nslices) - 90 - 180 / Nslices);
                                return (
                                  <line
                                    key={i}
                                    x1={CX + R1 * Math.cos(a)} y1={CY + R1 * Math.sin(a)}
                                    x2={CX + (R2 + 6) * Math.cos(a)} y2={CY + (R2 + 6) * Math.sin(a)}
                                    stroke="var(--ax-bg)" strokeWidth="1.5"
                                  />
                                );
                              })}

                              {/* inner circle */}
                              <circle cx={CX} cy={CY} r={R1 + 1} fill="var(--ax-bg)" fillOpacity="0.97" />
                              <circle cx={CX} cy={CY} r={R1 + 1} fill="none" stroke="var(--ax-border-strong)" strokeWidth="1" />
                            </svg>

                            {/* Lucide icons */}
                            {slices.map((s, i) => {
                              const pos = makeIconPos(i, Nslices, R1, R2, CX, CY);
                              const IconComp = s.Icon;
                              return (
                                <div
                                  key={s.id}
                                  style={{
                                    position: "absolute",
                                    left: pos.x - 8, top: pos.y - 8,
                                    width: 16, height: 16,
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                    pointerEvents: "none",
                                    color: "var(--ax-text-primary)",
                                  }}
                                >
                                  <IconComp size={11} strokeWidth={2} />
                                </div>
                              );
                            })}

                            {/* Centre ✕ — horizontally in line with the trigger (which is horizontally in line with the message bubble top / cross button) */}
                            <button
                              onClick={(e) => { e.stopPropagation(); setOpenMenuId(null); setReactionModeId(null); }}
                              style={{
                                position: "absolute", left: "50%", top: "50%",
                                transform: "translate(-50%,-50%)",
                                width: 22, height: 22, borderRadius: "50%",
                                background: "var(--ax-bg-elevated)",
                                border: "1px solid var(--ax-border-strong)",
                                color: "var(--ax-text-tertiary)", cursor: "pointer",
                                display: "flex", alignItems: "center", justifyContent: "center",
                                fontSize: 10, zIndex: 10, transition: "color 0.15s, border-color 0.15s",
                              }}
                              onMouseEnter={(e) => { e.currentTarget.style.color = "var(--ax-danger-500)"; e.currentTarget.style.borderColor = "var(--ax-danger-500)"; }}
                              onMouseLeave={(e) => { e.currentTarget.style.color = "var(--ax-text-tertiary)"; e.currentTarget.style.borderColor = "var(--ax-border-strong)"; }}
                            >✕</button>

                            {/* Reaction sub-ring */}
                            {inReactionMode && (
                              <div
                                style={{ position: "absolute", inset: 0, animation: "popIn 0.18s ease both" }}
                                onClick={(e) => e.stopPropagation()}
                              >
                                <svg width={SIZE} height={SIZE} style={{ position: "absolute", inset: 0 }}>
                                  <circle cx={CX} cy={CY} r={R2 + 6} fill="var(--ax-bg-elevated)" fillOpacity="0.97" />
                                  <circle cx={CX} cy={CY} r={R2 + 6} fill="none" stroke="var(--ax-border-strong)" strokeWidth="1" />
                                  <circle cx={CX} cy={CY} r={R1} fill="var(--ax-bg)" fillOpacity="0.97" />
                                  <circle cx={CX} cy={CY} r={R1} fill="none" stroke="var(--ax-border-strong)" strokeWidth="1" />
                                </svg>
                                {REACTION_RING.map((r, i) => {
                                  const a = toRad((i / REACTION_RING.length) * 360 - 90);
                                  const rm = (R1 + R2) / 2;
                                  const rx = CX + rm * Math.cos(a);
                                  const ry = CY + rm * Math.sin(a);
                                  return (
                                    <button
                                      key={r.emoji}
                                      onClick={(e) => {
                                        e.stopPropagation();
                                        reactToMessage(message._id, r.emoji);
                                        setOpenMenuId(null);
                                        setReactionModeId(null);
                                      }}
                                      style={{
                                        position: "absolute",
                                        left: rx - 12, top: ry - 12,
                                        width: 24, height: 24,
                                        borderRadius: "50%",
                                        background: `radial-gradient(circle, ${r.color}cc, ${r.color}44)`,
                                        border: `1px solid ${r.color}88`,
                                        boxShadow: `0 0 8px ${r.color}55`,
                                        fontSize: 12, cursor: "pointer",
                                        display: "flex", alignItems: "center", justifyContent: "center",
                                        transition: "transform 0.1s",
                                        animation: `popIn 0.2s ease ${i * 22}ms both`,
                                      }}
                                      onMouseEnter={(e) => { e.currentTarget.style.transform = "scale(1.35)"; }}
                                      onMouseLeave={(e) => { e.currentTarget.style.transform = "scale(1)"; }}
                                    >
                                      {r.emoji}
                                    </button>
                                  );
                                })}
                                <button
                                  onClick={(e) => { e.stopPropagation(); setReactionModeId(null); }}
                                  style={{
                                    position: "absolute", left: "50%", top: "50%",
                                    transform: "translate(-50%,-50%)",
                                    width: 22, height: 22, borderRadius: "50%",
                                    background: "var(--ax-bg-elevated)",
                                    border: "1px solid var(--ax-border-strong)",
                                    color: "var(--ax-text-tertiary)", cursor: "pointer", fontSize: 11,
                                    display: "flex", alignItems: "center", justifyContent: "center",
                                  }}
                                >←</button>
                              </div>
                            )}
                          </div>
                          {/* "select action" label removed as requested */}
                        </div>
                      )}
                    </div>
                  )}

                  {/* ── BUBBLE + METADATA ── */}
<div className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
  <div
    className={`relative overflow-visible transition-all duration-300 w-fit
      ${highlightedId === message._id ? "message-highlight" : ""}
      ${isDeleted
        ? "bg-transparent border border-[var(--ax-surface)]/50 italic text-[var(--ax-text-tertiary)]"
        : isMe
        ? "bg-linear-to-br from-[var(--ax-primary-600)] to-[var(--ax-primary-500)] text-[var(--ax-text-primary)] rounded-2xl rounded-tr-none shadow-lg shadow-[var(--ax-primary-600)]/20"
        : "bg-[var(--ax-bg-elevated)]/80 backdrop-blur-md text-[var(--ax-text-primary)] border border-[var(--ax-surface)] rounded-2xl rounded-tl-none shadow-lg shadow-[var(--ax-bg)]/20"
      }`}
  >
    {/* REPLY BOX */}
    {message.replyTo && (
      <div
        onClick={() =>
          scrollToMessage(
            typeof message.replyTo === "object"
              ? message.replyTo._id
              : message.replyTo,
          )
        }
        className={`cursor-pointer mx-1.5 mt-1.5 mb-1 p-2 border-l-4 rounded-lg flex flex-col gap-0.5 transition-colors
          ${isMe
            ? "bg-[var(--ax-text-primary)]/10 border-[var(--ax-primary-300)] hover:bg-[var(--ax-text-primary)]/15"
            : "bg-[var(--ax-surface)]/70 border-[var(--ax-primary-500)] hover:bg-[var(--ax-surface-hover)]/70"
          }`}
      >
          <span className="text-[10px] font-black uppercase tracking-wider text-[var(--ax-primary-400)]">
          {repliedMsg
            ? (repliedMsg.sender?._id || repliedMsg.sender) === authUser?._id
              ? "You"
              : otherUserInfo.username || "Other"
            : "Message"}
        </span>
        <p className={`text-[11px] truncate opacity-80 ${isMe ? "text-[var(--ax-text-primary)]" : "text-[var(--ax-text-secondary)]"}`}>
          {repliedMsg
            ? repliedMsg.type === "text" ? repliedMsg.text : `[${repliedMsg.type}]`
            : "Original message unavailable"}
        </p>
      </div>
    )}

    {/* IMAGE — hover overlay reveals download button */}
    {message.fileUrl && message.type === "image" && (
      <div className="p-1 relative group/media">
        <img
          src={message.fileUrl}
          className="rounded-xl max-h-80 w-full object-cover"
          onLoad={handleMediaLoad}
          alt=""
        />
        {/* Download button fades in on hover — top-right corner */}
        <button
          onClick={() => handleDownload(message.fileUrl, getFileName(message.fileUrl))}
          className="absolute top-3 right-3 opacity-0 group-hover/media:opacity-100 transition-opacity duration-200 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--ax-bg)]/60 backdrop-blur-sm border border-[var(--ax-text-primary)]/10 text-[var(--ax-text-primary)] text-[10px] font-bold uppercase tracking-wide hover:bg-[var(--ax-bg)]/80 shadow-lg"
        >
          <Download size={11} strokeWidth={3} />
          DOWNLOAD
        </button>
      </div>
    )}

    {/* VIDEO — download button sits below the player */}
    {message.fileUrl && message.type === "video" && (
      <div className="p-1 flex flex-col gap-1">
          <video
          controls
          src={message.fileUrl}
          className="rounded-xl max-h-80 w-full bg-[var(--ax-bg)]"
          onLoadedData={handleMediaLoad}
        />
        <button
          onClick={() => handleDownload(message.fileUrl, getFileName(message.fileUrl))}
          className={`self-end flex items-center gap-1.5 text-[10px] font-black uppercase py-1 px-2.5 rounded-lg transition-all mx-1 mb-0.5 ${
            isMe
              ? "bg-[var(--ax-text-primary)]/10 hover:bg-[var(--ax-text-primary)]/20 text-[var(--ax-text-primary)]"
              : "bg-[var(--ax-primary-600)]/20 hover:bg-[var(--ax-primary-600)]/40 text-[var(--ax-primary-400)]"
          }`}
        >
          <Download size={11} strokeWidth={3} />
          DOWNLOAD
        </button>
      </div>
    )}

    {/* AUDIO — download icon sits inline to the right of the player */}
    {message.fileUrl && message.type === "audio" && (
      <div className={`p-3 flex items-center gap-2 min-w-52 sm:min-w-68 ${isMe ? "bg-[var(--ax-primary-600)]/30" : "bg-[var(--ax-surface)]/30"}`}>
        <audio
          controls
          src={message.fileUrl}
          className="flex-1 h-8 min-w-0"
          onLoadedData={handleMediaLoad}
        />
        <button
          onClick={() => handleDownload(message.fileUrl, getFileName(message.fileUrl))}
          className={`shrink-0 p-2 rounded-xl transition-all ${
            isMe
              ? "bg-[var(--ax-text-primary)]/10 hover:bg-[var(--ax-text-primary)]/20 text-[var(--ax-text-primary)]"
              : "bg-[var(--ax-primary-600)]/20 hover:bg-[var(--ax-primary-600)]/40 text-[var(--ax-primary-400)]"
          }`}
        >
          <Download size={14} strokeWidth={2.5} />
        </button>
      </div>
    )}

    {/* FILE — unchanged, already has download */}
    {message.fileUrl && message.type === "file" && (
      <div className={`p-3 flex items-center gap-4 min-w-44 sm:min-w-60 ${isMe ? "bg-[var(--ax-primary-600)]/40" : "bg-[var(--ax-surface)]/50"}`}>
        <div className="w-12 h-12 shrink-0 flex items-center justify-center bg-[var(--ax-bg)]/20 rounded-xl border border-[var(--ax-text-primary)]/10 text-2xl">📄</div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold truncate leading-tight">
            {getFileName(message.file || message.fileUrl)}
          </p>
          <button
            onClick={() => handleDownload(message.file || message.fileUrl, getFileName(message.file || message.fileUrl))}
            className={`mt-2 flex items-center gap-1.5 text-[10px] font-black uppercase py-1.5 px-3 rounded-lg transition-all
              ${isMe ? "bg-[var(--ax-text-primary)]/10 hover:bg-[var(--ax-text-primary)]/20 text-[var(--ax-text-primary)]" : "bg-[var(--ax-primary-600)]/20 hover:bg-[var(--ax-primary-600)]/40 text-[var(--ax-primary-400)]"}`}
          >
            <Download size={12} strokeWidth={3} /> DOWNLOAD
          </button>
        </div>
      </div>
    )}

    {/* TEXT */}
    {message.text && (
      <div className={`px-3.5 pt-2.5 ${message.text !== "This message was deleted" && message.reactions && message.reactions.length > 0 ? "pb-4" : "pb-2.5"} leading-relaxed relative`}>
        {editingMessage?.id === message._id ? (
          <div className="flex flex-col gap-2 min-w-50">
            <textarea
              autoFocus
              className="bg-[var(--ax-surface)] text-[var(--ax-text-primary)] text-[14.5px] p-2 rounded-lg outline-none border border-[var(--ax-primary-500)] w-full resize-none"
              rows={2}
              value={editingMessage.text}
              onChange={(e) => setEditingMessage({ ...editingMessage, text: e.target.value })}
              onKeyDown={(e) => {
                if (e.key === "Enter" && !e.shiftKey) {
                  e.preventDefault();
                  if (editingMessage.text.trim() && editingMessage.text !== message.text)
                    editMessage(message._id, editingMessage.text);
                  setEditingMessage(null);
                }
                if (e.key === "Escape") setEditingMessage(null);
              }}
            />
            <div className="flex justify-end gap-3">
              <button onClick={() => setEditingMessage(null)} className="text-[10px] font-bold text-[var(--ax-text-tertiary)] uppercase">Cancel</button>
              <button
                onClick={() => {
                  if (editingMessage.text.trim() && editingMessage.text !== message.text)
                    editMessage(message._id, editingMessage.text);
                  setEditingMessage(null);
                }}
                className="text-[10px] font-bold text-[var(--ax-primary-400)] uppercase"
              >Save</button>
            </div>
          </div>
        ) : (
          <>
            <p className={`text-[14.5px] ${isDeleted ? "opacity-75 flex items-center gap-2" : "font-medium"} whitespace-pre-wrap`}>
              {isDeleted && <Trash2 size={12} className="opacity-70" />}
              {message.text}
            </p>
            {message.edited && !isDeleted && (
              <div className={`w-full flex ${isMe ? "justify-start" : "justify-end"}`}>
                <span className="text-[9px] mt-0.5 uppercase tracking-tighter text-[var(--ax-text-tertiary)] font-semibold select-none">
                  Edited
                </span>
              </div>
            )}
          </>
        )}
      </div>
    )}

    {/* REACTIONS DISPLAY */}
    {message.text !== "This message was deleted" && message.reactions && message.reactions.length > 0 && (
      <div className={`absolute -bottom-4 ${isMe ? "right-3" : "left-3"} flex items-center z-10`}>
        <div className="group flex items-center gap-0 bg-[var(--ax-surface)]/95 backdrop-blur-md border border-[var(--ax-border-strong)] rounded-full px-1.5 py-0.5 shadow-lg shadow-[var(--ax-bg)]/20 hover:shadow-[0_0_20px_rgba(139,92,246,0.2)] hover:border-[var(--ax-primary-500)]/30 transition-all duration-200">
          {Object.entries(
            message.reactions.reduce((acc, r) => {
              acc[r.emoji] = (acc[r.emoji] || 0) + 1;
              return acc;
            }, {}),
          ).map(([emoji, count]) => (
            <div key={emoji} className="group-hover:scale-110 transition-transform duration-150 flex items-center gap-0.5 px-0.5">
              <span className="text-[15px] drop-shadow-lg">{emoji}</span>
              {count > 1 && (
                <span className="text-[9px] font-bold text-[var(--ax-text-secondary)] ml-px drop-shadow-md">{count}</span>
              )}
            </div>
          ))}
        </div>
      </div>
    )}
  </div>

  {/* METADATA */}
  <div className={`flex items-center gap-2 px-1 ${message.text !== "This message was deleted" && message.reactions && message.reactions.length > 0 ? "mt-4" : "mt-2"} ${isMe ? "flex-row-reverse" : "flex-row"}`}>
    <span className="text-[10px] font-bold text-[var(--ax-text-tertiary)] tracking-tighter uppercase">
      {formatMessageTime(message.createdAt)}
    </span>
    {isMe && (
      <span className="flex items-center translate-y-px">
        {isSeen ? (
          <CheckCheck size={14} className="text-[var(--ax-primary-400)]" />
        ) : isDelivered ? (
          <CheckCheck size={14} className="text-[var(--ax-text-tertiary)]" />
        ) : (
          <Check size={14} className="text-[var(--ax-text-tertiary)]" />
        )}
      </span>
    )}
  </div>
</div>
                  </div>
                </div>
              </div>
          );
        })}

        {/* TYPING BUBBLE */}
        {typingUser && (
          <div className="flex items-end gap-2.5 mb-6 animate-in slide-in-from-left-2 duration-300">
            {otherUserInfo.profilePhoto ? (
              <img src={otherUserInfo.profilePhoto} className="w-7 h-7 rounded-full object-cover border border-[var(--ax-surface)]" alt="" />
            ) : (
              <div className="w-7 h-7 rounded-full bg-linear-to-r from-[var(--ax-primary-600)] to-[var(--ax-primary-500)] flex items-center justify-center text-[10px] text-[var(--ax-text-primary)] font-bold">
                {typingUser.charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex flex-col gap-1">
              <span className="text-[10px] font-bold text-[var(--ax-primary-400)]/80 px-1">{typingUser} is typing...</span>
              <div className="bg-[var(--ax-bg-elevated)]/80 backdrop-blur-md border border-[var(--ax-border)] px-4 py-3 rounded-2xl rounded-bl-none flex items-center gap-1.5 shadow-lg shadow-[var(--ax-bg)]/20">
                <div className="w-2 h-2 bg-[var(--ax-primary-400)] rounded-full animate-bounce [animation-delay:-0.3s]" />
                <div className="w-2 h-2 bg-[var(--ax-primary-500)] rounded-full animate-bounce [animation-delay:-0.15s]" />
                <div className="w-2 h-2 bg-[var(--ax-primary-600)] rounded-full animate-bounce" />
              </div>
            </div>
          </div>
        )}
      </div>

      {/* ── FILE PREVIEW AREA ── */}
      {(selectedFile || isUploading) && (
  <div className="px-4 py-3 bg-[var(--ax-bg-elevated)]/80 border-t border-[var(--ax-border)] backdrop-blur-md">
    <div className="relative bg-[var(--ax-surface)]/50 p-3 rounded-xl flex items-center gap-4 w-full max-w-md border border-[var(--ax-border)] shadow-2xl">
      {filePreview && filePreview !== "non-image" ? (
        <img src={filePreview} className="w-12 h-12 rounded-lg object-cover" alt="" />
      ) : (
        <div className="w-12 h-12 bg-[var(--ax-surface-hover)] rounded-lg flex items-center justify-center text-xl">📄</div>
      )}
      <div className="flex-1 min-w-0">
        <p className="text-xs font-bold truncate text-[var(--ax-text-primary)] uppercase">
          {isUploading ? `Uploading ${uploadProgress}%` : selectedFile?.name}
        </p>
        <div className="h-1.5 w-full bg-[var(--ax-bg)] rounded-full mt-1.5">
          <div className="h-full bg-linear-to-r from-[var(--ax-primary-500)] to-[var(--ax-primary-400)] transition-all duration-300" style={{ width: `${uploadProgress}%` }} />
        </div>
      </div>
      {!isUploading && (
        <button onClick={cancelFile} className="p-1.5 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-danger-500)] transition-colors">
          <X size={18} />
        </button>
      )}
    </div>
  </div>
)}
      {/* ── REPLY PREVIEW BAR ── */}
      {replyingTo && (
        <div className="px-4 py-3 bg-[var(--ax-bg-elevated)]/80 border-t border-[var(--ax-border)] backdrop-blur-md animate-in slide-in-from-bottom-2 flex items-center gap-4">
          <div className="relative border-l-4 border-[var(--ax-primary-500)] bg-[var(--ax-surface)]/40 rounded-r-xl p-3 flex-1 flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-[var(--ax-primary-400)] font-black uppercase tracking-widest flex items-center gap-1.5">
                <CornerUpLeft size={12} strokeWidth={3} />
                Replying to{" "}
                {(replyingTo.sender?._id || replyingTo.sender) === authUser?._id
                  ? "yourself"
                  : replyingTo.sender?.username || "message"}
              </span>
              <button onClick={() => setReplyingTo(null)} className="p-1 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-danger-500)] transition-colors">
                <X size={14} />
              </button>
            </div>
            <p className="text-xs text-[var(--ax-text-secondary)] truncate leading-relaxed">
              {replyingTo.type === "text" ? replyingTo.text : `Attached ${replyingTo.type}`}
            </p>
          </div>
        </div>
      )}

      {/* ── INPUT BAR ── */}
      <div className="p-2 sm:p-3 border-t border-[var(--ax-border)] bg-[var(--ax-bg-elevated)]/50 backdrop-blur-xl">
        <form
          onSubmit={handleSendMessage}
          className="flex items-center gap-3 bg-[var(--ax-surface)]/50 border border-[var(--ax-border)] p-1.5 rounded-2xl shadow-lg shadow-[var(--ax-bg)]/20"
        >
          <Paperclip
            className={`w-5 h-5 ${isUploading ? "text-[var(--ax-text-tertiary)]/40" : "text-[var(--ax-text-tertiary)] hover:text-[var(--ax-primary-400)] cursor-pointer"}`}
            onClick={() => !isUploading && fileInputRef.current.click()}
          />
          <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect} />
          <input
            type="text"
            value={newMessage}
            onChange={onTypingChange}
            disabled={isUploading}
            placeholder="Write a message..."
            className="flex-1 bg-transparent outline-none text-[var(--ax-text-primary)] text-sm py-1 placeholder:text-[var(--ax-text-tertiary)]"
          />
          <button
            type="submit"
            disabled={isUploading || (!newMessage.trim() && !selectedFile)}
            className="bg-linear-to-r from-[var(--ax-primary-600)] to-[var(--ax-primary-500)] text-white p-2 rounded-xl transition-all active:scale-95 disabled:opacity-40 hover:from-[var(--ax-primary-500)] hover:to-[var(--ax-primary-400)] shadow-lg shadow-[var(--ax-primary-500)]/25"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* ── PROFILE VIEW OVERLAY ── */}
      {isProfileOpen && (
        <div className="absolute inset-0 z-60 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[var(--ax-bg)]/80 backdrop-blur-md" onClick={() => setIsProfileOpen(false)} />
          <div className="relative w-full max-w-sm bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] rounded-3xl overflow-hidden shadow-2xl">
            <button onClick={() => setIsProfileOpen(false)} className="absolute top-4 right-4 p-2 bg-[var(--ax-surface)]/50 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] transition-colors z-10">
              <X size={20} />
            </button>
            <div className="h-32 bg-linear-to-br from-[var(--ax-gradient-1)] via-[var(--ax-primary-600)] to-[var(--ax-gradient-4)]" />
            <div className="px-6 pb-8 flex flex-col items-center -mt-16">
              <div className="relative mb-4">
                {otherUserInfo.profilePhoto ? (
                  <img src={otherUserInfo.profilePhoto} className="w-32 h-32 rounded-3xl object-cover border-4 border-[var(--ax-bg-elevated)] shadow-xl" alt="Profile" />
                ) : (
                  <div className="w-32 h-32 rounded-3xl bg-[var(--ax-surface)] border-4 border-[var(--ax-bg-elevated)] flex items-center justify-center text-4xl font-bold text-[var(--ax-text-primary)] shadow-xl">
                    {otherUserInfo.fullname?.charAt(0).toUpperCase()}
                  </div>
                )}
                {isOtherUserOnline && (
                  <div className="absolute bottom-1 right-1 w-5 h-5 bg-[var(--ax-success-500)] border-4 border-[var(--ax-bg-elevated)] rounded-full shadow-lg shadow-[var(--ax-success-500)]/30" />
                )}
              </div>
              <h3 className="text-xl font-bold text-[var(--ax-text-primary)]">@{otherUserInfo.username}</h3>
              <p className="text-[var(--ax-primary-400)] text-sm font-medium mb-6">{otherUserInfo.fullname}</p>
              <div className="w-full space-y-3">
                <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-surface)]/50">
                  <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-1">LOCATION</span>
                  <p className="text-sm text-[var(--ax-text-secondary)]">{otherUserInfo.location || "—"}</p>
                </div>
                <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-surface)]/50">
                  <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-1">ABOUT</span>
                  <p className="text-sm text-[var(--ax-text-secondary)]">{otherUserInfo.bio || "—"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── DELETE MODAL ── */}
      {deletingMessage && (
        <div className="absolute inset-0 z-100 flex items-center justify-center p-4 bg-[var(--ax-bg)]/70 backdrop-blur-md">
          <div className="bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <h3 className="text-lg font-display font-bold text-[var(--ax-text-primary)] mb-2">Delete Message?</h3>
            <p className="text-[var(--ax-text-tertiary)] text-sm mb-6">
              {deletingMessage.type === "everyone"
                ? "This will remove the message for all participants."
                : "This message will be removed for you."}
            </p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeletingMessage(null)} className="px-4 py-2 text-sm font-semibold text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] hover:bg-[var(--ax-surface)] rounded-xl transition-colors">
                Cancel
              </button>
              <button
                onClick={() => { deleteMessage(deletingMessage.id, deletingMessage.type); setDeletingMessage(null); }}
                className="px-4 py-2 text-sm font-semibold bg-[var(--ax-danger-500)] hover:bg-[var(--ax-danger-500)]/90 text-white rounded-xl transition-colors"
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}

      {showBoards && (
        <div className="absolute inset-0 z-50 bg-[var(--ax-bg)] overflow-hidden">
          <BoardsPage onClose={() => setShowBoards(false)} />
        </div>
      )}

      {showScheduleModal && (
        <ScheduleMeetingModal chatId={chatId} socket={socket}
          onClose={() => { setShowScheduleModal(false); refetchMeetings(); }}
          onMeetingScheduled={refetchMeetings} />
      )}
    </div>
  );
};