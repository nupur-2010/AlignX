import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useParams, Link, useNavigate, useLocation } from "react-router-dom";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useGetUser } from "../hooks/useGetUser.js";
import { useSocket } from "../hooks/useSocket.js";
import { useCall } from "../context/CallContext.jsx";
import {
  getChatById,
  getChatMessages,
  sendFileMessage,
  searchMessages,
  semanticSearchMessages,
  updateGroupInfo,
  addMemberToGroup,
  makeAdmin,
  removeAdmin,
  leaveGroup,
  removeUserFromGroup,
  getFriends,
  getMeetingsForChat,
} from "../lib/api.js";

import {
  Send, Search, Paperclip, ChevronLeft, X, Download,
  Check, CheckCheck, Trash2, Plus, CornerUpLeft, CircleX, Reply, Smile,
  Copy, Pencil, Trash, UserX, Users, Shield, Crown, Hash, Info, Pin,
  Image as ImageIcon, FileText, MoreVertical, Settings, AtSign,
  UserMinus, LogOut, Edit3, Sparkles, AlertCircle, UserPlus,
  ShieldCheck,
  LayoutTemplate,
  Phone,
  Video,
  CalendarPlus,
} from "lucide-react";
import { BoardsPage } from "./BoardsPage.jsx";
import { ScheduleMeetingModal } from "../components/ScheduleMeetingModal.jsx";
import { MeetingBanner } from "../components/MeetingBanner.jsx";

/* ─── PIE MENU SLICES ────────────────────────────────────────────────────── */
const PIE_SLICES_ME = [
  { id: "reply",     Icon: Reply,  lightColor: "#34d399", darkColor: "#065f46" },
  { id: "react",     Icon: Smile,  lightColor: "#fbbf24", darkColor: "#92400e" },
  { id: "deleteMe",  Icon: UserX,  lightColor: "#a78bfa", darkColor: "#4c1d95" },
  { id: "deleteAll", Icon: Trash,  lightColor: "#fb7185", darkColor: "#881337" },
  { id: "copy",      Icon: Copy,   lightColor: "#22d3ee", darkColor: "#155e75" },
  { id: "edit",      Icon: Pencil, lightColor: "#e879f9", darkColor: "#86198f" },
];
const PIE_SLICES_OTHER = [
  { id: "reply",    Icon: Reply,  lightColor: "#34d399", darkColor: "#065f46" },
  { id: "react",    Icon: Smile,  lightColor: "#fbbf24", darkColor: "#92400e" },
  { id: "copy",     Icon: Copy,   lightColor: "#22d3ee", darkColor: "#155e75" },
  { id: "deleteMe", Icon: UserX,  lightColor: "#a78bfa", darkColor: "#4c1d95" },
];
const REACTION_RING = [
  { emoji: "❤️", color: "#f43f5e" }, { emoji: "😂", color: "#f59e0b" },
  { emoji: "😮", color: "#06b6d4" }, { emoji: "😢", color: "#3b82f6" },
  { emoji: "👍", color: "#10b981" }, { emoji: "👎", color: "#8b5cf6" },
  { emoji: "🔥", color: "#f97316" }, { emoji: "💯", color: "#a855f7" },
];

/* ─── AVATAR COMPONENTS ──────────────────────────────────────────────────── */
const GroupAvatar = ({ photo, name, size = "md" }) => {
  const sz = { sm:"w-8 h-8 text-xs", md:"w-10 h-10 text-sm", lg:"w-14 h-14 text-lg", xl:"w-40 h-40 text-2xl" };
  if (photo) return (
    <div className={`${sz[size]} rounded-full overflow-hidden border border-[var(--ax-border-strong)] shrink-0 shadow-lg`}>
      <img src={photo} alt={name} className="w-full h-full object-cover" />
    </div>
  );
  return (
    <div className={`${sz[size]} rounded-full bg-linear-to-br from-[var(--ax-gradient-1)] to-[var(--ax-gradient-2)] flex items-center justify-center text-[var(--ax-text-primary)] font-bold shrink-0 shadow-lg`}>
      {name?.charAt(0).toUpperCase() || "G"}
    </div>
  );
};

const MemberAvatar = ({ user, onlineUserIds, size = "sm" }) => {
  const isOnline = onlineUserIds.includes(user?._id?.toString());
  const sz = { xs:"w-5 h-5", sm:"w-7 h-7", md:"w-10 h-10" };
  const ind = { xs:"w-2 h-2 -bottom-0.5 -right-0.5", sm:"w-2.5 h-2.5 -bottom-0.5 -right-0.5", md:"w-3 h-3 -bottom-0.5 -right-0.5" };
  return (
    <div className="relative shrink-0">
      {user?.profilePhoto
        ? <div className={`${sz[size]} rounded-full overflow-hidden border border-[var(--ax-border-strong)]`}><img src={user.profilePhoto} alt={user.username} className="w-full h-full object-cover" /></div>
        : <div className={`${sz[size]} rounded-full bg-linear-to-br from-[var(--ax-gradient-1)] to-[var(--ax-gradient-3)] flex items-center justify-center text-[var(--ax-text-primary)] font-bold text-xs`}>{user?.fullname?.charAt(0).toUpperCase() || "?"}</div>
      }
      {isOnline && <div className={`absolute ${ind[size]} bg-[var(--ax-success-500)] border-2 border-[var(--ax-bg)] rounded-full shadow-lg shadow-[var(--ax-success-500)]/30`} />}
    </div>
  );
};

/* ─── CONFIRM MODAL ──────────────────────────────────────────────────────── */
const ConfirmModal = ({ confirm, onCancel, onConfirm }) => {
  if (!confirm) return null;
  return (
    <div className="absolute inset-0 z-[400] flex items-center justify-center p-4 bg-[var(--ax-bg)]/70 backdrop-blur-md">
      <div className="bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] w-full max-w-sm rounded-2xl p-6 shadow-2xl">
        <h3 className="text-base font-display font-bold text-[var(--ax-text-primary)] mb-2">{confirm.title}</h3>
        <p className="text-[var(--ax-text-tertiary)] text-sm mb-6 leading-relaxed">{confirm.message}</p>
        <div className="flex justify-end gap-3">
          <button onClick={onCancel} className="px-4 py-2 text-sm font-semibold text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-colors rounded-xl hover:bg-[var(--ax-surface)]">
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className={`px-4 py-2 text-sm font-bold text-white rounded-xl transition-colors ${confirm.danger ? "bg-[var(--ax-danger-500)] hover:bg-[var(--ax-danger-500)]/90" : "ax-gradient-bg hover:opacity-90"}`}
          >
            {confirm.confirmText || "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
};

/* ─── MAIN COMPONENT ─────────────────────────────────────────────────────── */
export const GroupChatPage = () => {
  const { chatId } = useParams();
  const { authUser, isLoading: userLoading } = useGetUser();
  const socket = useSocket();
  const navigate = useNavigate();
  const location = useLocation();
  const queryClient = useQueryClient();
  const { groupCallState, startGroupCall, isInCall } = useCall();
  const messagesContainerRef = useRef();
  const userNearBottomRef = useRef(true);
  const fileInputRef = useRef();
  const messageRefs = useRef({});
  const dragCounterRef = useRef(0);
  const typingTimeoutRef = useRef(null);

  /* Core state */
  const [showBoards, setShowBoards] = useState(location.state?.openBoards || false);
  const [messages, setMessages] = useState([]);
  const [newMessage, setNewMessage] = useState("");
  const [typingUsers, setTypingUsers] = useState([]);
  const [onlineUsers, setOnlineUsers] = useState([]);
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
  const [groupInfo, setGroupInfo] = useState({});
  const [isSearching, setIsSearching] = useState(false);
  const [searchQuery, setSearchQuery] = useState("");
  const [searchResults, setSearchResults] = useState([]);
  const [searchLoading, setSearchLoading] = useState(false);
  const [searchType, setSearchType] = useState("exact");
  const [searchRequestId, setSearchRequestId] = useState(0);
  const [searchPage, setSearchPage] = useState(1);
  const [searchHasMore, setSearchHasMore] = useState(true);
  const [isGroupInfoOpen, setIsGroupInfoOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isProfileOpen, setIsProfileOpen] = useState(false);
  const [selectedProfileUser, setSelectedProfileUser] = useState(null);
  const [floatingReactions, setFloatingReactions] = useState([]);
  const [showSettingsDropdown, setShowSettingsDropdown] = useState(false);
  const [isDragOver, setIsDragOver] = useState(false);
  const [aiSummary, setAiSummary] = useState(null);
  const [loadingSummary, setLoadingSummary] = useState(false);
  const [confirmModal, setConfirmModal] = useState(null); // { title, message, onConfirm, confirmText, danger }
  const [reactionToolTip, setReactionToolTip] = useState({ visible: false, x: 0, y: 0, reactions: [] });
  const [showScheduleModal, setShowScheduleModal] = useState(location.state?.openScheduleModal || false);

  /* Settings state */
  const [settingsTab, setSettingsTab] = useState("info");
  const [editGroupName, setEditGroupName] = useState("");
  const [editGroupDescription, setEditGroupDescription] = useState("");
  const [editGroupPhoto, setEditGroupPhoto] = useState("");
  const [settingsError, setSettingsError] = useState("");

  /* Friends / add-member state */
  const [addableFriends, setAddableFriends] = useState([]);
  const [loadingFriends, setLoadingFriends] = useState(false);
  const [friendFilter, setFriendFilter] = useState("");
  const [groupPhotoFile, setGroupPhotoFile] = useState(null);
  const [groupPhotoPreview, setGroupPhotoPreview] = useState(null);
  const groupPhotoRef = useRef(null);
  const groupPhotoDragRef = useRef(0);

  /* ─── DATA FETCHING ──────────────────────────────────────────────────────── */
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

  /* ─── GROUP INFO ─────────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!chatDetails?.data) {
      setGroupInfo(null);
      return;
    }
    const data = chatDetails.data;
    setGroupInfo({
      name: data.groupName || data.name || "Group",
      description: data.groupDescription || "",
      members: data.participants?.map(p => ({ ...p.user, joinedat: p.joinedat })) || [],
      avatar: data.groupPhoto || data.avatar,
      admins: data.admins || [],
      isGroup: data.isGroup,
      _id: data._id,
    });
  }, [chatDetails]);

  const onlineCount = useMemo(
    () => groupInfo?.members?.filter(m => onlineUsers.includes(m._id?.toString())).length || 0,
    [groupInfo?.members, onlineUsers],
  );

  const isAdmin = useMemo(
    () => groupInfo?.admins?.some(
      a => a._id?.toString() === authUser?._id?.toString() || a.toString() === authUser?._id?.toString()
    ) || false,
    [groupInfo?.admins, authUser],
  );

  const getMemberRole = useCallback(userId => {
    const yes = groupInfo?.admins?.some(
      a => a._id?.toString() === userId?.toString() || a.toString() === userId?.toString()
    );
    return yes ? "admin" : "member";
  }, [groupInfo?.admins]);

  /* ─── LOAD FRIENDS (for add-member) ─────────────────────────────────────── */
  const loadAddableFriends = useCallback(async () => {
    if (!isAdmin) return;
    setLoadingFriends(true);
    try {
      const raw = await getFriends();
      // getFriends returns result.data — shape may be { friends: [] } or []
      const list = Array.isArray(raw) ? raw : (raw?.friends || raw?.data || []);
      const memberIds = new Set(groupInfo?.members?.map(m => m._id?.toString()));
      setAddableFriends(list.filter(f => !memberIds.has(f._id?.toString())));
    } catch (err) {
      console.error("loadAddableFriends:", err);
    } finally {
      setLoadingFriends(false);
    }
  }, [isAdmin, groupInfo?.members]);

  /* Reload friends list whenever settings modal members tab opens */
  useEffect(() => {
    if (isSettingsModalOpen && settingsTab === "members") loadAddableFriends();
  }, [isSettingsModalOpen, settingsTab, loadAddableFriends]);

  /* ─── FLOATING REACTIONS ─────────────────────────────────────────────────── */
  const spawnFloatingReactions = emoji => {
    const newParticles = Array.from({ length: 14 }, (_, i) => ({
      emoji, id: Date.now() + i + Math.random(),
      x: 2 + Math.random() * 94, y: 5 + Math.random() * 80,
    }));
    setFloatingReactions(prev => [...prev, ...newParticles]);
  };

  const broadcastFloatingReaction = emoji => {
    spawnFloatingReactions(emoji);
    if (socket && chatId) socket.emit("floating-reaction", { chatId: chatId.trim(), emoji });
  };

  /* ─── AI SUMMARY ─────────────────────────────────────────────────────────── */
  const fetchAiSummary = useCallback(async () => {
    setLoadingSummary(true);
    setAiSummary(null);
    try {
      const res = await getUnreadGroupSummary(chatId);
      if (res?.data?.summary) {
        setAiSummary(res.data.summary);
      } else {
        setAiSummary("Not enough unread messages to generate a summary (minimum 12 required).");
      }
    } catch (err) {
      console.error("AI summary:", err);
      setAiSummary("Failed to generate summary. Please try again.");
    } finally {
      setLoadingSummary(false);
    }
  }, [chatId]);

  /* ─── CONFIRM HELPER ─────────────────────────────────────────────────────── */
  const askConfirm = (title, message, onConfirm, confirmText = "Confirm", danger = false) => {
    setConfirmModal({ title, message, onConfirm, confirmText, danger });
  };

  /* ─── GROUP ACTIONS ──────────────────────────────────────────────────────── */
  const handleUpdateGroupInfo = async () => {
    setSettingsError("");
    try {
      const description = editGroupDescription.trim();
      if (groupPhotoFile) {
        const formData = new FormData();
        formData.append("chatId", chatId);
        formData.append("groupName", editGroupName.trim());
        formData.append("groupDescription", description);
        formData.append("groupPhoto", groupPhotoFile);
        await updateGroupInfo(formData);
        removeGroupPhoto();
      } else {
        const updateData = { chatId };
        if (editGroupName.trim()) updateData.groupName = editGroupName.trim();
        if (editGroupPhoto) updateData.groupPhoto = editGroupPhoto;
        if (description) updateData.groupDescription = description;
        await updateGroupInfo(updateData);
      }
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
      socket.emit("group-action", { action: "group-updated", chatId, adminUserId: authUser._id });
    } catch (err) {
      setSettingsError(err.response?.data?.message || "Failed to update group");
    }
  };

  const handleAddMember = async memberId => {
    setSettingsError("");
    try {
      await addMemberToGroup({ chatId, memberId });
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
      socket.emit("group-action", { action: "member-added", chatId, targetUserId: memberId, adminUserId: authUser._id });
      setAddableFriends(prev => prev.filter(f => f._id?.toString() !== memberId?.toString()));
    } catch (err) {
      setSettingsError(err.response?.data?.message || "Failed to add member");
    }
  };

  const handleMakeAdmin = async memberId => {
    setSettingsError("");
    try {
      await makeAdmin({ chatId, memberId });
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
      socket.emit("group-action", { action: "admin-added", chatId, targetUserId: memberId, adminUserId: authUser._id });
    } catch (err) {
      setSettingsError(err.response?.data?.message || "Failed to make admin");
    }
  };

  const handleRemoveAdmin = async memberId => {
    setSettingsError("");
    try {
      await removeAdmin({ chatId, memberId });
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
      socket.emit("group-action", { action: "admin-removed", chatId, targetUserId: memberId, adminUserId: authUser._id });
    } catch (err) {
      setSettingsError(err.response?.data?.message || "Failed to remove admin");
    }
  };

  const handleRemoveMember = async memberId => {
    setSettingsError("");
    try {
      await removeUserFromGroup({ chatId, memberId });
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
      socket.emit("group-action", { action: "member-removed", chatId, targetUserId: memberId, removedBy: authUser._id });
      const removed = groupInfo?.members?.find(m => m._id?.toString() === memberId?.toString());
      setAddableFriends(prev => {
        if (removed && !prev.some(f => f._id?.toString() === memberId?.toString())) {
          return [...prev, removed];
        }
        return prev;
      });
      loadAddableFriends();
    } catch (err) {
      setSettingsError(err.response?.data?.message || "Failed to remove member");
    }
  };

  const handleLeaveGroup = async () => {
    try {
      await leaveGroup(chatId);
      queryClient.invalidateQueries({ queryKey: ["myChats"] });
      window.location.href = "/discussions";
    } catch (err) {
      setSettingsError(err.response?.data?.message || "Failed to leave group");
    }
  };

  /* ─── MESSAGE HANDLERS ───────────────────────────────────────────────────── */
  const handleSendMessage = async e => {
    e.preventDefault();
    if (selectedFile) {
      const formData = new FormData();
      formData.append("file", selectedFile);
      if (newMessage.trim()) formData.append("text", newMessage);
      if (replyingTo) formData.append("replyTo", replyingTo.id);
      try {
        setIsUploading(true); setUploadProgress(0);
        const res = await sendFileMessage(chatId, formData, p => setUploadProgress(p));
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
          setNewMessage(""); cancelFile(); setReplyingTo(null);
        }
      } catch (err) { console.error(err); }
      finally { setTimeout(() => { setIsUploading(false); setUploadProgress(0); }, 600); }
      return;
    }
    if (!newMessage.trim()) return;
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    socket.emit("not-typing", { chatId });
    setTypingUsers([]);
    socket.emit("send-message", { chatId, text: newMessage, replyTo: replyingTo?.id || null }, res => {
      if (!res?.success) console.error("Send failed:", res?.message);
    });
    setNewMessage(""); setReplyingTo(null);
  };

  const handleMediaLoad = () => {
    const c = messagesContainerRef.current;
    if (c && userNearBottomRef.current) c.scrollTop = c.scrollHeight;
  };

  const handleGroupPhotoSelect = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setGroupPhotoFile(file);
    const reader = new FileReader();
    reader.onloadend = () => setGroupPhotoPreview(reader.result);
    reader.readAsDataURL(file);
  };

  const handleGroupPhotoDrop = e => {
    e.preventDefault();
    groupPhotoDragRef.current--;
    if (groupPhotoDragRef.current === 0) {
      const file = e.dataTransfer.files?.[0];
      if (file && file.type.startsWith("image/")) {
        setGroupPhotoFile(file);
        const reader = new FileReader();
        reader.onloadend = () => setGroupPhotoPreview(reader.result);
        reader.readAsDataURL(file);
      }
    }
  };

  const handleGroupPhotoDragEnter = e => {
    e.preventDefault();
    groupPhotoDragRef.current++;
  };

  const removeGroupPhoto = () => {
    setGroupPhotoFile(null);
    setGroupPhotoPreview(null);
    if (groupPhotoRef.current) groupPhotoRef.current.value = "";
  };

  const handleFileSelect = e => {
    const file = e.target.files?.[0];
    if (!file) return;
    setSelectedFile(file);
    if (file.type.startsWith("image/")) {
      const reader = new FileReader();
      reader.onloadend = () => setFilePreview(reader.result);
      reader.readAsDataURL(file);
    } else setFilePreview("non-image");
  };

  const cancelFile = () => {
    if (isUploading) return;
    setSelectedFile(null); setFilePreview(null);
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  /* Drag handlers */
  const handleDragEnter = e => { e.preventDefault(); e.stopPropagation(); dragCounterRef.current++; if (e.dataTransfer.items?.length > 0) setIsDragOver(true); };
  const handleDragLeave = e => { e.preventDefault(); e.stopPropagation(); dragCounterRef.current--; if (dragCounterRef.current === 0) setIsDragOver(false); };
  const handleDragOver = e => { e.preventDefault(); e.stopPropagation(); };
  const handleDrop = e => {
    e.preventDefault(); e.stopPropagation(); setIsDragOver(false); dragCounterRef.current = 0;
    const file = e.dataTransfer.files?.[0];
    if (file) {
      setSelectedFile(file);
      if (file.type.startsWith("image/")) { const r = new FileReader(); r.onloadend = () => setFilePreview(r.result); r.readAsDataURL(file); }
      else setFilePreview("non-image");
    }
  };

  const getFileName = url => url ? url.split("/").pop().split("?")[0] : "file";

  const handleDownload = async (url, filename) => {
    try {
      const blob = await fetch(url).then(r => r.blob());
      const a = document.createElement("a");
      a.href = window.URL.createObjectURL(blob); a.download = filename;
      document.body.appendChild(a); a.click(); a.remove();
    } catch (err) { console.error(err); }
  };

  /* ─── TYPING — EXACTLY matching DirectChatPage ── */
  const onTypingChange = e => {
    setNewMessage(e.target.value);
    if (!socket || !chatId) return;
    socket.emit("typing", { chatId });
    if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
    typingTimeoutRef.current = setTimeout(() => {
      socket.emit("not-typing", { chatId });
    }, 1500);
  };

  const formatMessageTime = d => d ? new Date(d).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }) : "";

  const getDateLabel = d => {
    const date = new Date(d), today = new Date(), yesterday = new Date();
    yesterday.setDate(yesterday.getDate() - 1);
    if (date.toDateString() === today.toDateString()) return "Today";
    if (date.toDateString() === yesterday.toDateString()) return "Yesterday";
    return date.toLocaleDateString([], { month: "short", day: "numeric", year: "numeric" });
  };

  const deleteMessage = (messageId, type) => {
    socket.emit("delete-message", { messageId, chatId, type }, res => {
      if (res.success && type === "me")
        setMessages(prev => prev.filter(msg => msg._id !== messageId));
    });
  };

  const editMessage = (messageId, newText) => {
    socket.emit("edit-message", { messageId, chatId, newText }, res => {
      if (!res.success) console.log("Edit failed");
    });
  };

  const reactToMessage = (messageId, emoji) => {
    broadcastFloatingReaction(emoji);
    setMessages(prev => prev.map(msg => {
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
    }));
    socket.emit("react-message", { messageId, emoji, chatId }, res => {
      if (!res.success) console.error(res.message);
    });
  };

  const copyMessage = text => { if (text) navigator.clipboard.writeText(text).catch(() => {}); };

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
    } catch (err) { console.error(err); }
    finally { setSearchRequestId(current => { if (current === requestId) setSearchLoading(false); return current; }); }
  };

  const loadMoreSearchResults = () => {
    if (searchLoading || !searchHasMore || searchType === "semantic") return;
    handleSearch(searchQuery, searchPage + 1);
  };

  const handleSearchClick = msg => {
    setIsSearching(false);
    if (!messages.some(m => m._id === msg._id))
      setMessages(prev => [...prev, msg].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
    setTimeout(() => scrollToMessage(msg._id), 100);
  };

  const loadOlderMessages = useCallback(async () => {
    if (loadingOlder || !hasMoreMessages || messages.length === 0) return;
    try {
      setLoadingOlder(true);
      const res = await getChatMessages(chatId, messages[0]._id);
      const older = res?.data || [];
      if (!older.length) { setHasMoreMessages(false); return; }
      const container = messagesContainerRef.current;
      const prevHeight = container.scrollHeight;
      setMessages(prev => {
        const ids = new Set(prev.map(m => m._id));
        return [...older.filter(m => !ids.has(m._id)), ...prev]
          .sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt));
      });
      requestAnimationFrame(() => { container.scrollTop = container.scrollHeight - prevHeight; });
    } catch (err) { console.error(err); }
    finally { setLoadingOlder(false); }
  }, [loadingOlder, hasMoreMessages, chatId, messages]);

  const scrollToMessage = msgId => {
    const el = messageRefs.current[msgId];
    if (el) {
      el.scrollIntoView({ behavior: "smooth", block: "center" });
      setHighlightedId(msgId);
      setTimeout(() => setHighlightedId(null), 5000);
    }
  };

  const openMemberProfile = user => { setSelectedProfileUser(user); setIsProfileOpen(true); };

  /* ─── SOCKET EVENTS ──────────────────────────────────────────────────────── */
  useEffect(() => {
    if (!socket || !chatId || !authUser) return;
    if (!socket.connected) socket.connect();
    socket.emit("join-chat", chatId.trim());
    socket.emit("mark-seen", { chatId });
    socket.emit("get-online-users");

    const handleReceiveMessage = message => {
      const incomingChatId = typeof message.chat === "object" ? message.chat._id : message.chat;
      if (incomingChatId !== chatId) return;
      setMessages(prev => {
        if (prev.some(m => m._id === message._id)) {
          return prev.map(m => m._id === message._id ? message : m);
        }
        return [...prev, message];
      });
      if (message.sender?._id?.toString() !== authUser?._id?.toString()) {
        setTypingUsers(prev => prev.filter(u => u !== message.sender?.username));
      }
      setAiSummary(null);
    };

    const handleTyping = ({ chatId: cid, username, userId }) => {
      if (cid === chatId && userId?.toString() !== authUser._id?.toString()) {
        setTypingUsers(prev => {
          if (prev.some(u => u === username)) return prev;
          return [...prev, username];
        });
      }
    };

    const handleStopTyping = ({ chatId: cid, username }) => {
      if (cid !== chatId || !username) return;
      setTypingUsers(prev => prev.filter(u => u !== username));
    };

    const handleOnlineUsers = users => setOnlineUsers(users);

    const handleMessagesSeen = ({ chatId: cid, userId }) => {
      if (cid !== chatId || !userId) return;
      setMessages(prev => prev.map(msg => {
        const seen = msg.seenBy?.map(id => id?.toString()) || [];
        if (seen.includes(userId?.toString())) return msg;
        return { ...msg, seenBy: [...seen, userId] };
      }));
    };

    const handleMessageDeleted = ({ messageId }) => {
      setMessages(prev => prev.map(msg =>
        msg._id === messageId
          ? { ...msg, type: "text", text: "This message was deleted", fileUrl: null }
          : msg
      ));
    };

    const handleMessageEdited = updated => {
      setMessages(prev => prev.map(msg => msg._id === updated._id ? updated : msg));
    };

    const handleReactionUpdate = updated => {
      setMessages(prev => prev.map(msg => msg._id === updated._id ? updated : msg));
    };

    const handleFloatingReaction = ({ chatId: cid, emoji }) => {
      if (cid?.trim() === chatId?.trim()) spawnFloatingReactions(emoji);
    };

    const handleMemberRemoved = ({ chatId: cid, removedUserId, updatedMembers, memberCount }) => {
      if (cid !== chatId) return;
      // Update groupInfo with new members and count
      if (updatedMembers) {
        setGroupInfo(prev => ({
          ...prev,
          members: updatedMembers?.map(p => ({ ...p.user, joinedat: p.joinedat })),
          participants: updatedMembers,
        }));
      }
      // If current user was removed, redirect to MyChatsPage
      if (removedUserId === authUser?._id?.toString()) {
        navigate("/discussions");
        return;
      }
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
    };

    const handleRemovedFromGroup = ({ chatId: cid, groupName }) => {
      if (cid !== chatId) return;
      // Redirect removed user to MyChatsPage
      navigate("/discussions");
    };

    const handleMemberAdded = ({ chatId: cid, updatedMembers, memberCount }) => {
      if (cid !== chatId) return;
      if (updatedMembers) {
        setGroupInfo(prev => ({
          ...prev,
          members: updatedMembers?.map(p => ({ ...p.user, joinedat: p.joinedat })),
          participants: updatedMembers,
        }));
      }
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
    };

    const handleAdminAdded = ({ chatId: cid }) => {
      if (cid !== chatId) return;
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
    };

    const handleAdminRemoved = ({ chatId: cid, updatedAdmins, updatedMembers }) => {
      if (cid !== chatId) return;
      if (updatedMembers) {
        setGroupInfo(prev => ({
          ...prev,
          admins: updatedAdmins,
          members: updatedMembers?.map(p => ({ ...p.user, joinedat: p.joinedat })),
          participants: updatedMembers,
        }));
      }
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
    };

    const handleGroupUpdated = ({ chatId: cid, updatedGroup }) => {
      if (cid !== chatId) return;
      if (updatedGroup) {
        const transformed = {
          ...updatedGroup,
          members: updatedGroup.participants?.map(p => ({ ...p.user, joinedat: p.joinedat })) || [],
        };
        setGroupInfo(transformed);
        queryClient.setQueryData(["chatDetails", chatId], updatedGroup);
      }
      queryClient.invalidateQueries({ queryKey: ["chatDetails", chatId] });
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

    socket.on("receive-message", handleReceiveMessage);
    socket.on("user-typing", handleTyping);
    socket.on("stop-typing", handleStopTyping);
    socket.on("onlineUsers", handleOnlineUsers);
    socket.on("messagesSeen", handleMessagesSeen);
    socket.on("message-deleted", handleMessageDeleted);
    socket.on("message-edited", handleMessageEdited);
    socket.on("message-reacted", handleReactionUpdate);
    socket.on("floating-reaction", handleFloatingReaction);
    socket.on("member-removed", handleMemberRemoved);
    socket.on("removed-from-group", handleRemovedFromGroup);
    socket.on("member-added", handleMemberAdded);
    socket.on("admin-added", handleAdminAdded);
    socket.on("admin-removed", handleAdminRemoved);
    socket.on("group-updated", handleGroupUpdated);
    socket.on("call:ended", handleCallEnded);
    socket.on("group-call:ended", handleCallEnded);
    socket.on("meeting:scheduled", handleMeetingScheduled);
    socket.on("meeting:canceled", handleMeetingCanceled);
    socket.emit("get-online-users");

    const handleReconnect = () => {
      socket.emit("join-chat", chatId.trim());
      socket.emit("mark-seen", { chatId });
      socket.emit("get-online-users");
    };
    socket.on("connect", handleReconnect);

    return () => {
      socket.off("connect", handleReconnect);
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      socket.emit("not-typing", { chatId });
      socket.off("receive-message", handleReceiveMessage);
      socket.off("user-typing", handleTyping);
      socket.off("stop-typing", handleStopTyping);
      socket.off("onlineUsers", handleOnlineUsers);
      socket.off("messagesSeen", handleMessagesSeen);
      socket.off("message-deleted", handleMessageDeleted);
      socket.off("message-edited", handleMessageEdited);
      socket.off("message-reacted", handleReactionUpdate);
      socket.off("floating-reaction", handleFloatingReaction);
      socket.off("member-removed", handleMemberRemoved);
      socket.off("removed-from-group", handleRemovedFromGroup);
      socket.off("member-added", handleMemberAdded);
      socket.off("admin-added", handleAdminAdded);
      socket.off("admin-removed", handleAdminRemoved);
      socket.off("group-updated", handleGroupUpdated);
      socket.off("call:ended", handleCallEnded);
      socket.off("group-call:ended", handleCallEnded);
      socket.off("meeting:scheduled", handleMeetingScheduled);
      socket.off("meeting:canceled", handleMeetingCanceled);
    };
  }, [socket, chatId, authUser, refetchMeetings]);

  useEffect(() => {
    if (chatHistory?.data) {
      setMessages([...chatHistory.data].sort((a, b) => new Date(a.createdAt) - new Date(b.createdAt)));
    }
  }, [chatHistory]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !socket) return;
    const handleScroll = () => {
      const position = container.scrollHeight - container.scrollTop - container.clientHeight;
      userNearBottomRef.current = position < 120;
      if (position < 120) socket.emit("mark-seen", { chatId });
      if (container.scrollTop <= 50 && !loadingOlder && hasMoreMessages) loadOlderMessages();
    };
    container.addEventListener("scroll", handleScroll);
    return () => container.removeEventListener("scroll", handleScroll);
  }, [loadOlderMessages, socket, chatId, loadingOlder, hasMoreMessages]);

  useEffect(() => {
    if (!socket || !chatId) return;
    socket.emit("mark-seen", { chatId });
  }, [chatId, socket]);

  useEffect(() => {
    const close = () => { setOpenMenuId(null); setReactionModeId(null); setReactionToolTip(t => ({ ...t, visible: false })); };
    window.addEventListener("click", close);
    return () => window.removeEventListener("click", close);
  }, []);

  /* Close settings dropdown on outside click */
  useEffect(() => {
    const close = () => setShowSettingsDropdown(false);
    if (showSettingsDropdown) { setTimeout(() => window.addEventListener("click", close), 0); }
    return () => window.removeEventListener("click", close);
  }, [showSettingsDropdown]);

  useEffect(() => {
    const container = messagesContainerRef.current;
    if (!container || !userNearBottomRef.current) return;
    requestAnimationFrame(() => { container.scrollTop = container.scrollHeight; });
  }, [messages, typingUsers]);

  useEffect(() => {
    if (isSettingsModalOpen) {
      setEditGroupName(groupInfo.name || "");
      setEditGroupDescription(groupInfo.description || "");
      setEditGroupPhoto(groupInfo.avatar || "");
      setSettingsTab("info");
      setSettingsError("");
      setFriendFilter("");
    }
  }, [isSettingsModalOpen, groupInfo.name, groupInfo.avatar, groupInfo.description]);

  /* ─── PIE GEOMETRY ───────────────────────────────────────────────────────── */
  const toRad = deg => deg * Math.PI / 180;
  const makePieArc = (i, N, R1, R2, CX, CY) => {
    const s = 360 / N;
    const a0 = toRad(i * s - 90 - s / 2 + 2), a1 = toRad(i * s - 90 + s / 2 - 2);
    const x0 = CX + R2 * Math.cos(a0), y0 = CY + R2 * Math.sin(a0);
    const x1 = CX + R2 * Math.cos(a1), y1 = CY + R2 * Math.sin(a1);
    const x2 = CX + R1 * Math.cos(a1), y2 = CY + R1 * Math.sin(a1);
    const x3 = CX + R1 * Math.cos(a0), y3 = CY + R1 * Math.sin(a0);
    return `M${x0},${y0} A${R2},${R2} 0 0,1 ${x1},${y1} L${x2},${y2} A${R1},${R1} 0 0,0 ${x3},${y3} Z`;
  };
  const makeIconPos = (i, N, R1, R2, CX, CY) => {
    const a = toRad(i * (360 / N) - 90);
    const r = (R1 + R2) / 2;
    return { x: CX + r * Math.cos(a), y: CY + r * Math.sin(a) };
  };
  const PIE_ME  = { R1: 20, R2: 60, CX: 80, CY: 80, SIZE: 160 };
  const PIE_OTH = { R1: 18, R2: 50, CX: 66, CY: 66, SIZE: 132 };

  /* Filtered friends for add-member search */
  const filteredFriends = useMemo(() => {
    if (!friendFilter.trim()) return addableFriends;
    const q = friendFilter.toLowerCase();
    return addableFriends.filter(f =>
      f.username?.toLowerCase().includes(q) || f.fullname?.toLowerCase().includes(q)
    );
  }, [addableFriends, friendFilter]);

  if (userLoading || chatDetailsLoading) {
    return (
      <div className="h-screen bg-[var(--ax-bg)] flex items-center justify-center">
        <div className="animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[var(--ax-primary-500)]" />
      </div>
    );
  }

  return (
    <div
      className="flex flex-col h-full bg-[var(--ax-bg)] text-[var(--ax-text-primary)] w-full overflow-hidden relative"
      onDragEnter={handleDragEnter} onDragLeave={handleDragLeave} onDragOver={handleDragOver} onDrop={handleDrop}
    >
      <style>{`
        @keyframes popIn { from{opacity:0;transform:scale(0.6)} to{opacity:1;transform:scale(1)} }
        @keyframes floatUp {
          0%{opacity:0;transform:translateY(0) scale(0.5)} 12%{opacity:1;transform:translateY(-18px) scale(1.15)}
          80%{opacity:0.8;transform:translateY(-160px) scale(1)} 100%{opacity:0;transform:translateY(-220px) scale(0.7)}
        }
        @keyframes highlight-pulse { 0%{background-color:rgba(139,92,246,0.35)} 100%{background-color:transparent} }
        @keyframes slideInRight { from{transform:translateX(100%)} to{transform:translateX(0)} }
        .message-highlight{animation:highlight-pulse 2s ease-out}
        .scrollbar-none{scrollbar-width:none;-ms-overflow-style:none}
        .scrollbar-none::-webkit-scrollbar{display:none}
        .msg-group:hover .msg-menu-trigger{opacity:1!important}
        .custom-scrollbar::-webkit-scrollbar{width:4px}
        .custom-scrollbar::-webkit-scrollbar-track{background:transparent}
        .custom-scrollbar::-webkit-scrollbar-thumb{background:var(--ax-surface-hover);border-radius:2px}
        .pie-slice{cursor:pointer;transition:opacity 0.15s}
        .pie-slice:hover{opacity:0.55}
        .slide-in-right{animation:slideInRight 0.28s ease-out forwards}
      `}</style>

      {/* ── SCHEDULE MEETING MODAL ── */}
      {showScheduleModal && (
        <ScheduleMeetingModal chatId={chatId} socket={socket}
          onClose={() => { setShowScheduleModal(false); refetchMeetings(); }}
          onMeetingScheduled={refetchMeetings} />
      )}

      {/* ── GLOBAL CONFIRM MODAL ── */}
      <ConfirmModal
        confirm={confirmModal}
        onCancel={() => setConfirmModal(null)}
        onConfirm={() => { confirmModal?.onConfirm(); setConfirmModal(null); }}
      />

      {/* ── DRAG OVERLAY ── */}
      {isDragOver && (
        <div className="absolute inset-0 z-[100] bg-[var(--ax-bg)]/80 backdrop-blur-md flex items-center justify-center">
          <div className="border-2 border-dashed border-[var(--ax-primary-500)] rounded-3xl p-12 flex flex-col items-center gap-4 bg-[var(--ax-bg-elevated)]/50">
            <Paperclip className="w-12 h-12 text-[var(--ax-primary-400)]" />
            <p className="text-xl font-bold text-[var(--ax-text-primary)]">Drop file to upload</p>
          </div>
        </div>
      )}

      {/* ── FLOATING REACTIONS ── */}
      {floatingReactions.map(r => (
        <div key={r.id} style={{ position:"absolute", left:`${r.x}%`, top:`${r.y}%`, fontSize:"1.8rem", zIndex:200, pointerEvents:"none", animation:"floatUp 3.2s ease-out forwards" }}
          onAnimationEnd={() => setFloatingReactions(prev => prev.filter(p => p.id !== r.id))}>
          {r.emoji}
        </div>
      ))}

      {/* ════════════════════════════════════════════════════════════════
          HEADER
      ════════════════════════════════════════════════════════════════ */}
      <div className="p-3 sm:p-4 border-b border-[var(--ax-border)] ax-glass flex items-center justify-between sticky top-0 z-10 w-full">
        <div className="flex items-center gap-2 sm:gap-3">
          <Link to="/discussions" className="p-2 hover:bg-[var(--ax-surface)] rounded-full transition-colors">
            <ChevronLeft className="w-5 h-5 text-[var(--ax-text-tertiary)]" />
          </Link>
          <button onClick={() => setIsGroupInfoOpen(true)} className="flex items-center gap-3 text-left group">
            <GroupAvatar photo={groupInfo.avatar} name={groupInfo.name} size="md" />
            <div className="min-w-0">
              <h2 className="font-display font-bold text-[var(--ax-text-primary)] text-md truncate">{groupInfo.name || "Group Discussion"}</h2>
              <p className="text-[10px] font-black tracking-widest leading-tight uppercase text-[var(--ax-text-tertiary)] flex items-center gap-2 justify-center mt-1">
                <span className="text-[var(--ax-success-500)] font-bold">{onlineCount} online</span>
                <span>·</span>
                <span className="text-[var(--ax-primary-500)] font-bold">{groupInfo.members?.length || 0} members</span>
              </p>
            </div>
          </button>
        </div>

        <div className="flex items-center gap-0.5 sm:gap-1">
          <button onClick={() => setIsSearching(!isSearching)} className="p-2 hover:bg-[var(--ax-surface)] rounded-full transition-colors text-[var(--ax-text-tertiary)] hover:text-[var(--ax-gradient-3)]" title="Search">
            <Search className="w-5 h-5" />
          </button>

          <button
            onClick={() => startGroupCall(chatId, "audio")}
            disabled={isInCall}
            className={`p-2 rounded-full transition-colors ${
              isInCall
                ? "text-[var(--ax-text-tertiary)]/40 cursor-not-allowed"
                : "hover:bg-[var(--ax-surface)] text-[var(--ax-text-tertiary)] hover:text-[var(--ax-success-500)]"
            }`}
            title={isInCall ? "Already in a meeting" : "Voice meeting"}
          >
            <Phone className="w-5 h-5" />
          </button>
          <button
            onClick={() => startGroupCall(chatId, "video")}
            disabled={isInCall}
            className={`p-2 rounded-full transition-colors ${
              isInCall
                ? "text-[var(--ax-text-tertiary)]/40 cursor-not-allowed"
                : "hover:bg-[var(--ax-surface)] text-[var(--ax-text-tertiary)] hover:text-[var(--ax-primary-400)]"
            }`}
            title={isInCall ? "Already in a meeting" : "Video meeting"}
          >
            <Video className="w-5 h-5" />
          </button>

          <button
            onClick={() => setShowBoards(true)}
            className="p-2 hover:bg-[var(--ax-surface)] rounded-full transition-colors text-[var(--ax-text-tertiary)] hover:text-[var(--ax-warning-500)]"
            title="Boards"
          >
            <LayoutTemplate className="w-5 h-5" />
          </button>
          <div className="relative">
            <button
              onClick={e => { e.stopPropagation(); setShowSettingsDropdown(p => !p); }}
              className="p-2 hover:bg-[var(--ax-surface)] rounded-full transition-colors text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)]"
            >
              <MoreVertical className="w-5 h-5" />
            </button>
            {showSettingsDropdown && (
              <div className="absolute right-0 top-full mt-2 w-56 bg-[var(--ax-bg-elevated)] border border-[var(--ax-border)] rounded-xl shadow-2xl overflow-hidden z-50" onClick={e => e.stopPropagation()}>
                <button
                  onClick={() => { setShowScheduleModal(true); setShowSettingsDropdown(false); }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm text-[var(--ax-text-secondary)] hover:bg-[var(--ax-surface)] hover:text-[var(--ax-text-primary)] transition-colors"
                >
                  <CalendarPlus className="w-4 h-4 text-[var(--ax-text-secondary)]" /> Schedule Meeting
                </button>
                {isAdmin && (
                  <button
                    onClick={() => { setIsSettingsModalOpen(true); setShowSettingsDropdown(false); }}
                    className="w-full flex items-center gap-3 px-4 py-3 text-sm text-[var(--ax-text-secondary)] hover:bg-[var(--ax-surface)] hover:text-[var(--ax-text-primary)] transition-colors"
                  >
                    <Settings className="w-4 h-4" /> Discussion Settings
                  </button>
                )}
                <button
                  onClick={() => {
                    setShowSettingsDropdown(false);
                    askConfirm(
                      "Leave Discussion?",
                      `You'll no longer receive messages from "${groupInfo.name}".`,
                      handleLeaveGroup, "Leave", true
                    );
                  }}
                  className="w-full flex items-center gap-3 px-4 py-3 text-sm text-[var(--ax-danger-500)] hover:bg-[var(--ax-danger-500)]/10 transition-colors"
                >
                  <LogOut className="w-4 h-4" /> Leave Discussion
                </button>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* ── MEETING BANNER ── */}
      {meetings.map(m => (
        <MeetingBanner key={m._id} meeting={m} authUser={authUser}
          onStartCall={(type) => startGroupCall(chatId, type)}
          onRefresh={refetchMeetings} />
      ))}

      {/* ════════════════════════════════════════════════════════════════
          SEARCH OVERLAY
      ════════════════════════════════════════════════════════════════ */}
      {isSearching && (
        <div className="absolute inset-0 bg-[var(--ax-bg)]/95 backdrop-blur-xl z-50 flex flex-col">
          <div className="p-4 border-b border-[var(--ax-border)] bg-[var(--ax-bg-elevated)]/30 flex flex-col gap-4">
            <div className="flex items-center gap-3">
              <button onClick={() => { setIsSearching(false); setSearchResults([]); setSearchQuery(""); }} className="p-2 hover:bg-[var(--ax-surface)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-colors">
                <ChevronLeft size={20} />
              </button>
              <div className="relative flex-1 flex items-center gap-2">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ax-text-tertiary)]" />
                <input
                  autoFocus value={searchQuery} onChange={e => { const val = e.target.value; setSearchQuery(val); if (searchType === "exact") { handleSearch(val, 1); } else if (!val.trim()) { setSearchResults([]); } }}
                  onKeyDown={e => { if (searchType === "semantic" && e.key === "Enter" && searchQuery.trim()) handleSearch(searchQuery, 1); }}
                  placeholder="Search in group discussion..."
                  className="w-full bg-[var(--ax-surface)]/50 border border-[var(--ax-border)] text-[var(--ax-text-primary)] pl-10 pr-10 py-2.5 rounded-2xl outline-none focus:border-[var(--ax-primary-500)]/50 focus:ring-1 focus:ring-[var(--ax-primary-500)]/20 transition-all placeholder:text-[var(--ax-text-tertiary)] text-sm"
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
                  onClick={() => { const newType = "exact"; setSearchType(newType); setSearchResults([]); setSearchQuery(""); }}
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
                  onClick={() => { const newType = "semantic"; setSearchType(newType); setSearchResults([]); setSearchQuery(""); }}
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
                  <div className="absolute inset-0 animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[var(--ax-primary-500)]" />
                  {searchType === "semantic" && <div className="absolute inset-0 animate-spin rounded-full h-8 w-8 border-t-2 border-b-2 border-[var(--ax-gradient-2)]" style={{ animationDirection: "reverse", animationDuration: "0.8s" }} />}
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

      {/* ════════════════════════════════════════════════════════════════
          GROUP INFO PANEL (Members + Settings)
      ════════════════════════════════════════════════════════════════ */}
{isGroupInfoOpen && (
  <div className="absolute inset-0 w-full h-full z-50 bg-[var(--ax-bg)]/95 backdrop-blur-xl slide-in-right flex flex-col overflow-hidden">
    <div className="h-16 shrink-0 p-4 border-b border-[var(--ax-border)] flex items-center justify-between gap-3 bg-[var(--ax-bg-elevated)]/50">
      <div className="flex items-center gap-3 min-w-0">
        <button
          onClick={() => setIsGroupInfoOpen(false)}
          className="p-2 hover:bg-[var(--ax-surface)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-colors cursor-pointer z-50"
          aria-label="Close group info"
        >
          <X size={20} className="block" />
        </button>
        <h3 className="text-sm font-display font-bold text-[var(--ax-text-primary)] flex items-center gap-2 truncate">
          <Info className="w-4 h-4 text-[var(--ax-primary-400)] shrink-0" />
          <span className="truncate">Discussion Info</span>
        </h3>
      </div>
    </div>

    <div className="flex-1 overflow-y-auto custom-scrollbar flex flex-col">
      <div className="shrink-0 p-6 flex flex-col items-center text-center border-b border-[var(--ax-border)] bg-[var(--ax-bg-elevated)]/20">
        <div className="mb-4 relative shadow-2xl rounded-full ax-animate-float">
          <GroupAvatar
            photo={groupInfo.avatar}
            name={groupInfo.name}
            size="xl"
          />
        </div>
        <h2 className="text-2xl font-display font-black text-[var(--ax-text-primary)] tracking-tight max-w-full px-2 wrap-break-word">
          {groupInfo.name}
        </h2>
        {groupInfo.description && (
          <p className="mt-2 text-sm text-[var(--ax-text-secondary)] max-w-xs leading-relaxed wrap-break-word">
            {groupInfo.description}
          </p>
        )}
      </div>

      <div className="px-6 pt-4 pb-2 shrink-0">
        <h4 className="text-[13px] font-black tracking-widest text-[var(--ax-text-tertiary)] uppercase flex items-center gap-2">
          <Users className="w-3 h-3 text-[var(--ax-primary-400)]" />
          Members ({groupInfo.members?.length || 0})
        </h4>
      </div>

      <div className="p-4 pt-0 space-y-1">
  {groupInfo.members
    ?.sort((a, b) => {
      const aId = a._id?.toString();
      const bId = b._id?.toString();
      const myId = authUser?._id?.toString();
      const isMeA = aId === myId;
      const isMeB = bId === myId;
      if (isMeA && !isMeB) return -1;
      if (!isMeA && isMeB) return 1;
      const isAdminA = getMemberRole(a._id) === "admin";
      const isAdminB = getMemberRole(b._id) === "admin";
      if (isAdminA && !isAdminB) return -1;
      if (!isAdminA && isAdminB) return 1;
      const isOnlineA = onlineUsers.includes(aId);
      const isOnlineB = onlineUsers.includes(bId);
      return isOnlineB - isOnlineA;
    })
    .map(member => {
      const isOnline = onlineUsers.includes(member._id?.toString());
      const role = getMemberRole(member._id);
      const isMe = member._id?.toString() === authUser?._id?.toString();

      return (
        <button
          key={member._id}
          onClick={() => {
            setSelectedProfileUser(member);
            setIsProfileOpen(true);
          }}
          className="w-full text-left flex items-center gap-3 p-3 rounded-xl hover:bg-[var(--ax-surface)]/50 transition-colors group cursor-pointer"
        >
          <MemberAvatar user={member} onlineUserIds={onlineUsers} size="md" />
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <p className="text-sm font-semibold text-[var(--ax-text-primary)] truncate group-hover:text-[var(--ax-primary-400)] transition-colors">
                {member.fullname || member.username}
                {isMe && <span className="text-[10px] text-[var(--ax-text-tertiary)] font-normal ml-1">(You)</span>}
              </p>
              {role === "admin" && (
                <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--ax-warning-500)]/10 border border-[var(--ax-warning-500)]/20 shrink-0">
                  <Crown className="w-2.5 h-2.5 text-[var(--ax-warning-500)]" />
                  <span className="text-[9px] font-bold text-[var(--ax-warning-500)] uppercase">Admin</span>
                </span>
              )}
            </div>
            <p className="text-[10px] text-[var(--ax-text-tertiary)] tracking-wide">@{member.username}</p>
          </div>
          <span className={`text-[10px] font-bold uppercase shrink-0 ${isOnline ? "text-[var(--ax-success-500)]" : "text-[var(--ax-text-tertiary)]"}`}>
            {isOnline ? "Online" : "Offline"}
          </span>
        </button>
      );
    })}
</div>
    </div>
  </div>
)}
      {/* ════════════════════════════════════════════════════════════════
          PROFILE MODAL
      ════════════════════════════════════════════════════════════════ */}
      {isProfileOpen && selectedProfileUser && (
        <div className="absolute inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[var(--ax-bg)]/80 backdrop-blur-md" onClick={() => setIsProfileOpen(false)} />
          <div className="relative w-full max-w-sm bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] rounded-3xl overflow-hidden shadow-2xl">
            <button onClick={() => setIsProfileOpen(false)}
              className="absolute top-4 right-4 p-2 bg-[var(--ax-surface)]/50 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] transition-colors z-10">
              <X size={20} />
            </button>
            <div className="h-32 bg-linear-to-br from-[var(--ax-gradient-1)] via-[var(--ax-primary-600)] to-[var(--ax-gradient-2)]" />
            <div className="px-6 pb-8 flex flex-col items-center -mt-12">
              <div className="relative mb-4">
                {selectedProfileUser.profilePhoto
                  ? <img src={selectedProfileUser.profilePhoto} className="w-24 h-24 rounded-3xl object-cover border-4 border-[var(--ax-bg-elevated)] shadow-xl" alt="Profile" />
                  : <div className="w-24 h-24 rounded-3xl bg-[var(--ax-surface)] border-4 border-[var(--ax-bg-elevated)] flex items-center justify-center text-3xl font-bold text-[var(--ax-text-primary)] shadow-xl">{selectedProfileUser.fullname?.charAt(0).toUpperCase() || "?"}</div>
                }
                {onlineUsers.includes(selectedProfileUser._id?.toString()) && (
                  <div className="absolute bottom-1 right-1 w-5 h-5 bg-[var(--ax-success-500)] border-4 border-[var(--ax-bg-elevated)] rounded-full shadow-lg shadow-[var(--ax-success-500)]/30" />
                )}
              </div>
              <h3 className="text-xl font-display font-bold text-[var(--ax-text-primary)]">@{selectedProfileUser.username}</h3>
              <p className="text-[var(--ax-primary-400)] text-sm font-medium mb-2">{selectedProfileUser.fullname}</p>
              {getMemberRole(selectedProfileUser._id) === "admin" && (
                <span className="mb-4 flex items-center gap-1 px-2 py-1 rounded-lg bg-[var(--ax-warning-500)]/10 border border-[var(--ax-warning-500)]/20">
                  <Crown className="w-3 h-3 text-[var(--ax-warning-500)]" />
                  <span className="text-[10px] font-bold text-[var(--ax-warning-500)] uppercase">Admin</span>
                </span>
              )}
              <div className="w-full space-y-3">
                <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-border)]">
                  <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-1">About</span>
                  <p className="text-sm text-[var(--ax-text-secondary)]">{selectedProfileUser.bio || "—"}</p>
                </div>
                <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-border)]">
                  <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-1">Location</span>
                  <p className="text-sm text-[var(--ax-text-secondary)]">{selectedProfileUser.location || "—"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          GROUP SETTINGS MODAL
      ════════════════════════════════════════════════════════════════ */}
      {isSettingsModalOpen && (
        <div className="absolute inset-0 z-[200] flex items-center justify-center p-4 bg-[var(--ax-bg)]/80 backdrop-blur-md"
          onClick={() => setIsSettingsModalOpen(false)}>
          <div className="bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] rounded-3xl shadow-2xl max-w-lg w-full max-h-[90vh] overflow-hidden"
            onClick={e => e.stopPropagation()}>
            {/* Header */}
            <div className="p-5 border-b border-[var(--ax-border)] flex items-center gap-3">
              <button onClick={() => setIsSettingsModalOpen(false)} className="p-2 hover:bg-[var(--ax-surface)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-colors">
                <X size={20} />
              </button>
              <h2 className="text-lg font-display font-black text-[var(--ax-text-primary)] flex-1">
                DISCUSSION <span className="ax-gradient-text">SETTINGS</span>
              </h2>
            </div>

            {/* Tabs */}
            <div className="flex border-b border-[var(--ax-border)]">
              {[{ id:"info", label:"Info", icon:Info }, { id:"members", label:"Members", icon:Users }].map(tab => (
                <button key={tab.id} onClick={() => setSettingsTab(tab.id)}
                  className={`flex-1 flex items-center justify-center gap-2 py-3 text-sm font-semibold transition-colors ${settingsTab === tab.id ? "text-[var(--ax-primary-400)] border-b-2 border-[var(--ax-primary-500)] bg-[var(--ax-primary-500)]/5" : "text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)]"}`}>
                  <tab.icon className="w-4 h-4" /> {tab.label}
                </button>
              ))}
            </div>

            {/* Content */}
            <div className="p-5 overflow-y-auto max-h-[65vh] custom-scrollbar space-y-4">
              {/* Error / Success banners */}
              {settingsError && (
                <div className="bg-[var(--ax-danger-500)]/10 border border-[var(--ax-danger-500)]/30 rounded-xl p-3 flex items-center gap-3">
                  <AlertCircle className="w-4 h-4 text-[var(--ax-danger-400)] shrink-0" />
                  <p className="text-sm text-[var(--ax-danger-400)] flex-1">{settingsError}</p>
                  <button onClick={() => setSettingsError("")}><X size={14} className="text-[var(--ax-danger-400)]" /></button>
                </div>
              )}

              {/* ── INFO TAB ── */}
              {settingsTab === "info" && (
                <div className="space-y-5">
                  <div>
                    <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Discussion Name</label>
                    <input type="text" value={editGroupName} onChange={e => setEditGroupName(e.target.value)}
                      placeholder="Enter discussion name"
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:border-[var(--ax-primary-500)]/50 transition-all" />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Discussion Photo</label>
                    {groupPhotoPreview || editGroupPhoto ? (
                      <div className="relative w-20 h-20">
                        <img src={groupPhotoPreview || editGroupPhoto} alt="Group" className="w-20 h-20 rounded-2xl object-cover border-2 border-[var(--ax-border-strong)]" />
                        <button
                          type="button"
                          onClick={removeGroupPhoto}
                          className="absolute -top-2 -right-2 w-6 h-6 bg-[var(--ax-danger-500)] rounded-full flex items-center justify-center text-white hover:bg-[var(--ax-danger-500)]/90 transition-colors shadow-lg"
                        >
                          <X size={10} />
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => groupPhotoRef.current?.click()}
                        onDrop={handleGroupPhotoDrop}
                        onDragEnter={handleGroupPhotoDragEnter}
                        onDragLeave={e => { e.preventDefault(); groupPhotoDragRef.current--; }}
                        onDragOver={e => e.preventDefault()}
                        className="w-full py-6 rounded-2xl border-2 border-dashed border-[var(--ax-border-strong)] hover:border-[var(--ax-primary-500)]/50 bg-[var(--ax-bg)]/30 hover:bg-[var(--ax-bg)]/50 transition-all flex flex-col items-center gap-2 group"
                      >
                        <ImageIcon className="w-7 h-7 text-[var(--ax-text-tertiary)] group-hover:text-[var(--ax-primary-400)] transition-colors" />
                        <span className="text-xs text-[var(--ax-text-tertiary)] group-hover:text-[var(--ax-text-secondary)] transition-colors">Click or drag image here</span>
                      </button>
                    )}
                    <input
                      type="file"
                      ref={groupPhotoRef}
                      accept="image/*"
                      onChange={handleGroupPhotoSelect}
                      className="hidden"
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Discussion Description</label>
                    <input type="text" value={editGroupDescription} onChange={e => setEditGroupDescription(e.target.value)}
                      placeholder="Enter discussion description"
                      className="w-full px-4 py-2.5 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:border-[var(--ax-primary-500)]/50 transition-all" />
                  </div>
                  <button onClick={handleUpdateGroupInfo}
                    className="w-full py-2.5 rounded-xl bg-linear-to-r from-[var(--ax-primary-600)] to-[var(--ax-primary-500)] text-white font-semibold text-sm hover:from-[var(--ax-primary-500)] hover:to-[var(--ax-primary-400)] transition-all flex items-center justify-center gap-2 shadow-lg shadow-[var(--ax-primary-500)]/20">
                    <Edit3 className="w-4 h-4" /> Update Discussion Info
                  </button>
                </div>
              )}

              {/* ── MEMBERS TAB ── */}
              {settingsTab === "members" && (
                <div className="space-y-5">
                  {/* Add friends not in group */}
                  {isAdmin && (
                    <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-border)] space-y-3">
                      <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest flex items-center gap-2">
                        <UserPlus className="w-3.5 h-3.5 text-[var(--ax-success-500)]" /> Add Friends to Discussion
                      </span>
                      <div className="relative">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)]" />
                        <input type="text" value={friendFilter} onChange={e => setFriendFilter(e.target.value)}
                          placeholder="Filter friends..."
                          className="w-full pl-9 pr-8 py-2 rounded-xl bg-[var(--ax-surface)] border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] text-sm focus:outline-none focus:border-[var(--ax-primary-500)]/50 transition-all" />
                        {friendFilter && (
                          <button onClick={() => setFriendFilter("")} className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)]">
                            <X size={13} />
                          </button>
                        )}
                      </div>

                      {loadingFriends ? (
                        <div className="flex items-center justify-center gap-2 py-4">
                          <div className="animate-spin rounded-full h-4 w-4 border-t-2 border-[var(--ax-primary-500)]" />
                          <span className="text-xs text-[var(--ax-text-tertiary)]">Loading friends...</span>
                        </div>
                      ) : filteredFriends.length > 0 ? (
                        <div className="space-y-1.5 max-h-48 overflow-y-auto custom-scrollbar">
                          {filteredFriends.map(friend => (
                            <div key={friend._id} className="flex items-center gap-3 p-2 rounded-lg hover:bg-[var(--ax-surface)]/50 transition-colors">
                              <MemberAvatar user={friend} onlineUserIds={onlineUsers} size="sm" />
                              <div className="flex-1 min-w-0">
                                <p className="text-sm font-semibold text-[var(--ax-text-primary)] truncate">{friend.fullname || friend.username}</p>
                                <p className="text-[10px] text-[var(--ax-text-tertiary)]">@{friend.username}</p>
                              </div>
                              <button
                                onClick={() => askConfirm(
                                  "Add Member?",
                                  `Add ${friend.fullname || friend.username} to "${groupInfo.name}"?`,
                                  () => handleAddMember(friend._id), "Add", false
                                )}
                                className="flex items-center gap-1 px-3 py-1.5 rounded-lg bg-[var(--ax-success-500)]/10 hover:bg-[var(--ax-success-500)]/20 border border-[var(--ax-success-500)]/20 text-[var(--ax-success-500)] text-xs font-bold transition-colors shrink-0">
                                <UserPlus size={12} /> Add
                              </button>
                            </div>
                          ))}
                        </div>
                      ) : (
                        <p className="text-xs text-[var(--ax-text-tertiary)] text-center py-3">
                          {addableFriends.length === 0 ? "All your friends are already in this discussion" : "No friends match your search"}
                        </p>
                      )}
                    </div>
                  )}

                  {/* Current members */}
                  <div>
                    <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-3">
                      Current Members {groupInfo.members ? `(${groupInfo.members.length - 1})` : "(0)"}
                    </span>
                    <div className="space-y-2">
                      {groupInfo.members
                        ?.filter(member => member._id?.toString() !== authUser?._id?.toString())
                        ?.sort((a, b) => {
                          const isAdminA = getMemberRole(a._id) === "admin";
                          const isAdminB = getMemberRole(b._id) === "admin";
                          if (isAdminA && !isAdminB) return -1;
                          if (!isAdminA && isAdminB) return 1;
                          const isOnlineA = onlineUsers.includes(a._id?.toString());
                          const isOnlineB = onlineUsers.includes(b._id?.toString());
                          return isOnlineB - isOnlineA;
                        })
                        ?.map(member => {
                          const isOnline = onlineUsers.includes(member._id?.toString());
                          const role = getMemberRole(member._id);

                          return (
                            <div key={member._id} className="flex items-center gap-3 p-3 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)]">
                              <MemberAvatar user={member} onlineUserIds={onlineUsers} size="md" />
                              <div className="flex-1 min-w-0">
                                <div className="flex items-center gap-2">
                                  <p className="text-sm font-semibold text-[var(--ax-text-primary)] truncate">
                                    {member.fullname || member.username}
                                  </p>
                                  {role === "admin" && (
                                    <span className="flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-[var(--ax-warning-500)]/10 border border-[var(--ax-warning-500)]/20 shrink-0">
                                      <Crown className="w-2.5 h-2.5 text-[var(--ax-warning-500)]" />
                                    </span>
                                  )}
                                </div>
                                <p className="text-[10px] text-[var(--ax-text-tertiary)]">@{member.username}</p>
                              </div>
                              <div className="flex items-center gap-2 shrink-0">
                                {isAdmin && (
                                  <div className="flex gap-0.5">
                                    {role !== "admin" && (
                                      <button
                                        onClick={() => askConfirm(
                                          "Make Admin?",
                                          `Give admin permissions to ${member.fullname || member.username}?`,
                                          () => handleMakeAdmin(member._id), "Make Admin", false
                                        )}
                                        className="p-1.5 hover:bg-[var(--ax-warning-500)]/10 rounded-lg text-[var(--ax-text-tertiary)] hover:text-[var(--ax-warning-500)] transition-colors">
                                        <Crown size={14} />
                                      </button>
                                    )}
                                    {role === "admin" && member._id?.toString() !== authUser?._id?.toString() && (
                                      <button
                                        onClick={() => askConfirm(
                                          "Remove from Admin?",
                                          `Remove admin permissions from ${member.fullname || member.username}?`,
                                          () => handleRemoveAdmin(member._id), "Remove Admin", false
                                        )}
                                        className="p-1.5 hover:bg-[var(--ax-warning-500)]/10 rounded-lg text-[var(--ax-text-tertiary)] hover:text-[var(--ax-warning-500)] transition-colors">
                                        <Shield size={14} />
                                      </button>
                                    )}
                                    <button
                                      onClick={() => askConfirm(
                                        "Remove Member?",
                                        `Remove ${member.fullname || member.username} from "${groupInfo.name}"?`,
                                        () => handleRemoveMember(member._id), "Remove", true
                                      )}
                                      className="p-1.5 hover:bg-[var(--ax-danger-500)]/10 rounded-lg text-[var(--ax-text-tertiary)] hover:text-[var(--ax-danger-500)] transition-colors">
                                      <UserMinus size={14} />
                                    </button>
                                  </div>
                                )}
                              </div>
                            </div>
                          );
                        })}
                    </div>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ════════════════════════════════════════════════════════════════
          MESSAGES AREA
      ════════════════════════════════════════════════════════════════ */}
      <div ref={messagesContainerRef}
        className="flex-1 overflow-x-hidden overflow-y-auto p-4 sm:p-6 space-y-2 bg-[var(--ax-bg)] custom-scrollbar">
        {loadingOlder && <div className="text-center text-xs text-[var(--ax-text-tertiary)] py-2">Loading older messages...</div>}

        {messages.map((message, index) => {
          const senderId = message.sender?._id?.toString() || message.sender?.toString();
          const isMe = senderId === authUser?._id?.toString();
          const isDeleted = message.text === "This message was deleted";
          const seenByOthers = message.seenBy?.filter(id => id?.toString() !== authUser?._id?.toString()) || [];
          const currentMembers = chatDetails?.data?.participants || [];
          const otherMemberIds = currentMembers
            .map(m => m.user?._id?.toString())
            .filter(id => id && id !== authUser?._id?.toString());
          const allOthersReceived = otherMemberIds.length > 0 && otherMemberIds.every(id => onlineUsers.includes(id));
          const allOthersRead = otherMemberIds.length > 0 && otherMemberIds.every(id => seenByOthers.some(s => s?.toString() === id));
          const repliedMsg = message.replyTo && typeof message.replyTo === "object"
            ? message.replyTo : messages.find(m => m._id === message.replyTo);
          const menuOpen = openMenuId === message._id;
          const inReactionMode = reactionModeId === message._id;
          const showDivider = new Date(message.createdAt).toDateString() !== (index > 0 ? new Date(messages[index-1].createdAt).toDateString() : null);
          const mentionsMe = message.text?.includes(`@${authUser?.username}`);
          const slices = isMe ? PIE_SLICES_ME : PIE_SLICES_OTHER;
          const geo = isMe ? PIE_ME : PIE_OTH;
          const { R1, R2, CX, CY, SIZE } = geo;
          const Nslices = slices.length;

          return (
            <div key={message._id || index} className="flex flex-col" ref={el => messageRefs.current[message._id] = el}>
              {showDivider && (
                <div className="flex items-center justify-center my-8">
                  <div className="h-px flex-1 bg-[var(--ax-border-strong)]" />
                  <span className="px-4 text-[10px] font-bold text-[var(--ax-text-tertiary)] uppercase tracking-[0.2em] bg-[var(--ax-bg)]">{getDateLabel(message.createdAt)}</span>
                  <div className="h-px flex-1 bg-[var(--ax-border-strong)]" />
                </div>
              )}

              <div className={`flex flex-col mb-4 ${isMe ? "items-end" : "items-start"}`}>
                <div className={`flex items-start gap-2 max-w-[90%] md:max-w-[75%] msg-group ${isMe ? "flex-row" : "flex-row-reverse"}`}>
                  {/* PIE MENU */}
                  {!isDeleted && editingMessage?.id !== message._id && (
                    <div className="shrink-0 self-center relative" style={{ zIndex:50 }}>
                      {!menuOpen && (
                        <button
                          className="msg-menu-trigger w-7 h-7 rounded-full border border-[var(--ax-border-strong)] flex items-center justify-center cursor-pointer transition-all duration-200 opacity-0 bg-[var(--ax-surface)] text-[var(--ax-text-tertiary)] hover:text-[var(--ax-primary-400)] hover:border-[var(--ax-primary-500)]/50 hover:shadow-[0_0_12px_rgba(139,92,246,0.25)]"
                          onClick={e => { e.stopPropagation(); setOpenMenuId(message._id); setReactionModeId(null); }}>
                          <Plus size={14} strokeWidth={2.5} />
                        </button>
                      )}
                      {menuOpen && (
                        <div onClick={e => e.stopPropagation()} className="absolute z-50"
                          style={{ top:`${14-CY}px`, [isMe?"right":"left"]:"calc(100% + 6px)", animation:"popIn 0.22s cubic-bezier(0.34,1.56,0.64,1) both", filter:"drop-shadow(0 8px 24px rgba(0,0,0,0.85))" }}>
                          <div style={{ position:"relative", width:SIZE, height:SIZE }}>
                            <svg width={SIZE} height={SIZE} style={{ position:"absolute", inset:0, overflow:"visible" }}>
                              <defs>
                                {slices.map(s => (
                                  <radialGradient key={s.id} id={`rg-${s.id}-${message._id}`} cx="50%" cy="50%" r="50%">
                                    <stop offset="0%" stopColor={s.lightColor} stopOpacity="0.92" />
                                    <stop offset="100%" stopColor={s.darkColor} stopOpacity="0.75" />
                                  </radialGradient>
                                ))}
                              </defs>
                              <circle cx={CX} cy={CY} r={R2+6} fill="var(--ax-bg-elevated)" fillOpacity="0.97" />
                              <circle cx={CX} cy={CY} r={R2+6} fill="none" stroke="var(--ax-border-strong)" strokeWidth="1" />
                              {slices.map((s,i) => (
                                <path key={s.id} d={makePieArc(i,Nslices,R1,R2,CX,CY)}
                                  fill={`url(#rg-${s.id}-${message._id})`} stroke="var(--ax-bg)" strokeWidth="1.5" className="pie-slice"
                                  onClick={() => {
                                    if (s.id === "react") { setReactionModeId(message._id); return; }
                                    setOpenMenuId(null); setReactionModeId(null);
                                    if (s.id === "reply") setReplyingTo({ id:message._id, text:message.text, sender:message.sender, type:message.type });
                                    else if (s.id === "copy") copyMessage(message.text);
                                    else if (s.id === "edit") setEditingMessage({ id:message._id, text:message.text });
                                    else if (s.id === "deleteMe") setDeletingMessage({ id:message._id, type:"me" });
                                    else if (s.id === "deleteAll") setDeletingMessage({ id:message._id, type:"everyone" });
                                  }} />
                              ))}
                              {slices.map((_,i) => {
                                const a = toRad(i*(360/Nslices)-90-180/Nslices);
                                return <line key={i} x1={CX+R1*Math.cos(a)} y1={CY+R1*Math.sin(a)} x2={CX+(R2+6)*Math.cos(a)} y2={CY+(R2+6)*Math.sin(a)} stroke="var(--ax-bg)" strokeWidth="1.5" />;
                              })}
                              <circle cx={CX} cy={CY} r={R1+1} fill="var(--ax-bg)" fillOpacity="0.97" />
                              <circle cx={CX} cy={CY} r={R1+1} fill="none" stroke="var(--ax-border-strong)" strokeWidth="1" />
                            </svg>
                            {slices.map((s,i) => {
                              const pos = makeIconPos(i,Nslices,R1,R2,CX,CY);
                              const IconComp = s.Icon;
                              return (
                                <div key={s.id} style={{ position:"absolute", left:pos.x-8, top:pos.y-8, width:16, height:16, display:"flex", alignItems:"center", justifyContent:"center", pointerEvents:"none", color:"var(--ax-text-primary)" }}>
                                  <IconComp size={11} strokeWidth={2} />
                                </div>
                              );
                            })}
                            <button onClick={e => { e.stopPropagation(); setOpenMenuId(null); setReactionModeId(null); }}
                              style={{ position:"absolute", left:"50%", top:"50%", transform:"translate(-50%,-50%)", width:22, height:22, borderRadius:"50%", background:"var(--ax-bg-elevated)", border:"1px solid var(--ax-border-strong)", color:"var(--ax-text-tertiary)", cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", fontSize:10, zIndex:10, transition:"color 0.15s, border-color 0.15s" }}
                              onMouseEnter={e => { e.currentTarget.style.color="var(--ax-danger-500)"; e.currentTarget.style.borderColor="var(--ax-danger-500)"; }} onMouseLeave={e => { e.currentTarget.style.color="var(--ax-text-tertiary)"; e.currentTarget.style.borderColor="var(--ax-border-strong)"; }}>✕</button>

                            {inReactionMode && (
                              <div style={{ position:"absolute", inset:0, animation:"popIn 0.18s ease both" }} onClick={e => e.stopPropagation()}>
                                <svg width={SIZE} height={SIZE} style={{ position:"absolute", inset:0 }}>
                                  <circle cx={CX} cy={CY} r={R2+6} fill="var(--ax-bg-elevated)" fillOpacity="0.97" />
                                  <circle cx={CX} cy={CY} r={R2+6} fill="none" stroke="var(--ax-border-strong)" strokeWidth="1" />
                                  <circle cx={CX} cy={CY} r={R1} fill="var(--ax-bg)" fillOpacity="0.97" />
                                  <circle cx={CX} cy={CY} r={R1} fill="none" stroke="var(--ax-border-strong)" strokeWidth="1" />
                                </svg>
                                {REACTION_RING.map((r,i) => {
                                  const a = toRad((i/REACTION_RING.length)*360-90);
                                  const rm = (R1+R2)/2;
                                  return (
                                    <button key={r.emoji}
                                      onClick={e => { e.stopPropagation(); reactToMessage(message._id,r.emoji); setOpenMenuId(null); setReactionModeId(null); }}
                                      style={{ position:"absolute", left:CX+rm*Math.cos(a)-12, top:CY+rm*Math.sin(a)-12, width:24, height:24, borderRadius:"50%", background:`radial-gradient(circle,${r.color}cc,${r.color}44)`, border:`1px solid ${r.color}88`, boxShadow:`0 0 8px ${r.color}55`, fontSize:12, cursor:"pointer", display:"flex", alignItems:"center", justifyContent:"center", transition:"transform 0.1s", animation:`popIn 0.2s ease ${i*22}ms both` }}
                                      onMouseEnter={e => { e.currentTarget.style.transform="scale(1.35)"; }} onMouseLeave={e => { e.currentTarget.style.transform="scale(1)"; }}>
                                      {r.emoji}
                                    </button>
                                  );
                                })}
                                <button onClick={e => { e.stopPropagation(); setReactionModeId(null); }}
                                  style={{ position:"absolute", left:"50%", top:"50%", transform:"translate(-50%,-50%)", width:22, height:22, borderRadius:"50%", background:"var(--ax-bg-elevated)", border:"1px solid var(--ax-border-strong)", color:"var(--ax-text-tertiary)", cursor:"pointer", fontSize:11, display:"flex", alignItems:"center", justifyContent:"center" }}>←</button>
                              </div>
                            )}
                          </div>
                        </div>
                      )}
                    </div>
                  )}

{/* BUBBLE */}
<div className={`flex flex-col ${isMe ? "items-end" : "items-start"}`}>
  {!isMe && message.sender && (
    <button onClick={() => openMemberProfile(message.sender)} className="flex items-center gap-1.5 mb-1 px-1 hover:opacity-80 transition-opacity">
      <span className="text-xs font-bold text-[var(--ax-primary-400)]">{message.sender.username || message.sender.fullname}</span>
      {getMemberRole(message.sender._id) === "admin" && <Crown className="w-2.5 h-2.5 text-[var(--ax-warning-500)]" />}
    </button>
  )}

  <div className={`relative overflow-visible shadow-xl transition-all duration-300
    ${highlightedId === message._id ? "message-highlight" : ""}
    ${mentionsMe && !isMe ? "ring-1 ring-[var(--ax-primary-500)]/30" : ""}
    ${isDeleted
      ? "bg-transparent border border-[var(--ax-surface)]/50 italic text-[var(--ax-text-tertiary)]"
      : isMe ? "bg-linear-to-br from-[var(--ax-primary-600)] to-[var(--ax-primary-500)] text-white rounded-2xl rounded-tr-none"
      : "bg-[var(--ax-bg-elevated)]/80 backdrop-blur-md text-[var(--ax-text-primary)] border border-[var(--ax-surface)] rounded-2xl rounded-tl-none"}`}>

    {/* Reply box */}
    {message.replyTo && (
      <div onClick={() => scrollToMessage(typeof message.replyTo === "object" ? message.replyTo._id : message.replyTo)}
        className={`cursor-pointer mx-1.5 mt-1.5 mb-1 p-2 border-l-4 rounded-lg flex flex-col gap-0.5 transition-colors ${isMe ? "bg-white/10 border-[var(--ax-primary-300)] hover:bg-white/15" : "bg-[var(--ax-surface)]/70 border-[var(--ax-primary-500)] hover:bg-[var(--ax-surface-hover)]/70"}`}>
        <span className="text-[10px] font-black tracking-wider text-[var(--ax-primary-400)]">
          {(() => {
            const sender = repliedMsg?.sender || message.replyTo?.sender;
            const id = sender?._id?.toString() || sender?.toString();
            if (id === authUser?._id?.toString()) return "You";
            if (sender?.username) return sender.username;
            const member = groupInfo?.members?.find(m => m._id?.toString() === id);
            return member?.username || member?.fullname || "Message";
          })()}
        </span>
        <p className={`text-[11px] truncate opacity-80 ${isMe ? "text-[var(--ax-text-primary)]" : "text-[var(--ax-text-secondary)]"}`}>
          {repliedMsg?.type === "text" ? repliedMsg.text : repliedMsg ? `[${repliedMsg.type}]` : message.replyTo?.text || "Original message unavailable"}
        </p>
      </div>
    )}

    {/* Image — hover overlay reveals download button */}
    {message.fileUrl && message.type === "image" && (
      <div className="p-1 relative group/media">
        <img
          src={message.fileUrl}
          className="rounded-xl max-h-80 w-full object-cover"
          onLoad={handleMediaLoad}
          alt=""
        />
        <button
          onClick={() => handleDownload(message.fileUrl, getFileName(message.fileUrl))}
          className="absolute top-3 right-3 opacity-0 group-hover/media:opacity-100 transition-opacity duration-200 flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-[var(--ax-bg)]/60 backdrop-blur-sm border border-[var(--ax-text-primary)]/10 text-[var(--ax-text-primary)] text-[10px] font-bold uppercase tracking-wide hover:bg-[var(--ax-bg)]/80 shadow-lg"
        >
          <Download size={11} strokeWidth={3} />
          DOWNLOAD
        </button>
      </div>
    )}

    {/* Video */}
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

    {/* Audio */}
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

    {/* File */}
    {message.fileUrl && message.type === "file" && (
      <div className={`p-3 flex items-center gap-4 min-w-44 sm:min-w-60 ${isMe ? "bg-[var(--ax-primary-600)]/40" : "bg-[var(--ax-surface)]/50"}`}>
        <div className="w-12 h-12 shrink-0 flex items-center justify-center bg-[var(--ax-bg)]/20 rounded-xl border border-[var(--ax-text-primary)]/10 text-2xl">📄</div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-bold truncate text-[var(--ax-text-primary)]">{getFileName(message.file || message.fileUrl)}</p>
          <button onClick={() => handleDownload(message.file || message.fileUrl, getFileName(message.file || message.fileUrl))}
            className={`mt-2 flex items-center gap-1.5 text-[10px] font-black uppercase py-1.5 px-3 rounded-lg transition-all ${isMe ? "bg-[var(--ax-text-primary)]/10 hover:bg-[var(--ax-text-primary)]/20 text-[var(--ax-text-primary)]" : "bg-[var(--ax-primary-600)]/20 hover:bg-[var(--ax-primary-600)]/40 text-[var(--ax-primary-400)]"}`}>
            <Download size={12} strokeWidth={3} /> DOWNLOAD
          </button>
        </div>
      </div>
    )}

    {/* Text */}
    {message.text && (
      <div className={`px-3.5 pt-2.5 ${(!isDeleted && message.reactions?.length > 0) ? "pb-4" : "pb-2.5"} leading-relaxed relative`}>
        {editingMessage?.id === message._id ? (
          <div className="flex flex-col gap-2 min-w-48">
            <textarea autoFocus className="bg-[var(--ax-surface)] text-[var(--ax-text-primary)] text-[14.5px] p-2 rounded-lg outline-none border border-[var(--ax-primary-500)] w-full resize-none" rows={2}
              value={editingMessage.text} onChange={e => setEditingMessage({ ...editingMessage, text:e.target.value })}
              onKeyDown={e => {
                if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); if (editingMessage.text.trim() && editingMessage.text !== message.text) editMessage(message._id, editingMessage.text); setEditingMessage(null); }
                if (e.key === "Escape") setEditingMessage(null);
              }} />
            <div className="flex justify-end gap-3">
              <button onClick={() => setEditingMessage(null)} className="text-[10px] font-bold text-[var(--ax-text-tertiary)] uppercase">Cancel</button>
              <button onClick={() => { if (editingMessage.text.trim() && editingMessage.text !== message.text) editMessage(message._id, editingMessage.text); setEditingMessage(null); }} className="text-[10px] font-bold text-[var(--ax-primary-400)] uppercase">Save</button>
            </div>
          </div>
        ) : (
          <>
            <p className={`text-[14.5px] ${isDeleted ? "opacity-75 flex items-center gap-2" : "font-medium"} whitespace-pre-wrap`}>
              {isDeleted && <Trash2 size={12} className="opacity-70" />}
              {mentionsMe && !isMe
                ? message.text.split(/(@\w+)/g).map((part, i) => part === `@${authUser?.username}`
                  ? <span key={i} className="bg-[var(--ax-primary-500)]/20 text-[var(--ax-primary-300)] px-1 rounded font-bold">{part}</span>
                  : <span key={i}>{part}</span>)
                : message.text}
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

    {/* Reactions */}
    {!isDeleted && message.reactions?.length > 0 && (
      <div className={`absolute -bottom-4 ${isMe ? "right-3" : "left-3"} z-10`}>
        <div className="group flex items-center gap-0 bg-[var(--ax-surface)]/95 backdrop-blur-md border border-[var(--ax-border-strong)] rounded-full px-1.5 py-0.5 shadow-lg shadow-[var(--ax-bg)]/20 hover:shadow-[0_0_20px_rgba(139,92,246,0.2)] hover:border-[var(--ax-primary-500)]/30 transition-all duration-200">
          {Object.entries(message.reactions.reduce((acc,r) => { acc[r.emoji]=(acc[r.emoji]||0)+1; return acc; }, {})).map(([emoji,count]) => (
            <div key={emoji} className="group-hover:scale-110 transition-transform duration-150 flex items-center gap-0.5 px-0.5">
              <span className="text-[15px] drop-shadow-lg">{emoji}</span>
              {count > 1 && <span className="text-[9px] font-bold text-[var(--ax-text-secondary)] ml-px drop-shadow-md">{count}</span>}
            </div>
          ))}
        </div>
      </div>
    )}
  </div>

  {/* Metadata + read receipt */}
  <div className={`flex items-center gap-2 px-1 ${(!isDeleted && message.reactions?.length > 0) ? "mt-4" : "mt-2"} ${isMe ? "flex-row-reverse" : "flex-row"}`}>
    <span className="text-[10px] font-bold text-[var(--ax-text-tertiary)] tracking-tighter uppercase">{formatMessageTime(message.createdAt)}</span>
    {isMe && (
      <span className="flex items-center translate-y-px">
        {allOthersRead
          ? <CheckCheck size={14} className="text-[var(--ax-primary-400)]" />
          : allOthersReceived
          ? <CheckCheck size={14} className="text-[var(--ax-text-tertiary)]" />
          : <Check size={14} className="text-[var(--ax-text-tertiary)]" />}
      </span>
    )}
  </div>
</div>
                </div>
              </div>
            </div>
          );
        })}

        {/* Typing indicator */}
        {typingUsers.length > 0 && (() => {
  // Look up the first typing user's full object to get their photo
  const typingMember = groupInfo?.members?.find(
    m => m.username === typingUsers[0]
  );
  return (
    <div className="flex items-end gap-2.5 mb-6">
      <div className="w-7 h-7 rounded-full shrink-0 overflow-hidden border border-[var(--ax-border-strong)]">
        {typingMember?.profilePhoto ? (
          <img
            src={typingMember.profilePhoto}
            alt={typingUsers[0]}
            className="w-full h-full object-cover"
          />
        ) : (
          <div className="w-full h-full bg-linear-to-br from-[var(--ax-gradient-1)] to-[var(--ax-gradient-2)] flex items-center justify-center text-[9px] text-[var(--ax-text-primary)] font-bold">
            {typingUsers[0]?.charAt(0).toUpperCase()}
          </div>
        )}
      </div>

      <div className="flex flex-col gap-1">
        <span className="text-[10px] font-bold text-[var(--ax-primary-400)]/80 px-1">
          {typingUsers.length === 1
            ? `${typingUsers[0]} is typing...`
            : typingUsers.length === 2
            ? `${typingUsers[0]} and ${typingUsers[1]} are typing...`
            : `${typingUsers[0]} and ${typingUsers.length - 1} others are typing...`}
        </span>
        <div className="bg-[var(--ax-bg-elevated)]/80 backdrop-blur-md border border-[var(--ax-border)] px-3 py-2.5 rounded-2xl rounded-bl-none flex items-center gap-1 shadow-lg shadow-[var(--ax-bg)]/20">
          <div className="w-1.5 h-1.5 bg-[var(--ax-primary-400)] rounded-full animate-bounce [animation-delay:-0.3s]" />
          <div className="w-1.5 h-1.5 bg-[var(--ax-primary-500)] rounded-full animate-bounce [animation-delay:-0.15s]" />
          <div className="w-1.5 h-1.5 bg-[var(--ax-primary-600)] rounded-full animate-bounce" />
        </div>
      </div>
    </div>
  );
})()}
      </div>

      {/* ── FILE PREVIEW ── */}
      {(selectedFile || isUploading) && (
        <div className="px-4 py-3 bg-[var(--ax-bg-elevated)]/80 border-t border-[var(--ax-border)] backdrop-blur-md">
          <div className="relative bg-[var(--ax-surface)]/50 p-3 rounded-xl flex items-center gap-4 w-full max-w-md border border-[var(--ax-border)] shadow-2xl">
            {filePreview && filePreview !== "non-image"
              ? <img src={filePreview} className="w-12 h-12 rounded-lg object-cover" alt="" />
              : <div className="w-12 h-12 bg-[var(--ax-surface-hover)] rounded-lg flex items-center justify-center text-xl">📄</div>
            }
            <div className="flex-1 min-w-0">
              <p className="text-xs font-bold truncate text-[var(--ax-text-primary)] uppercase">{isUploading ? `Uploading ${uploadProgress}%` : selectedFile?.name}</p>
              <div className="h-1.5 w-full bg-[var(--ax-bg)] rounded-full mt-1.5">
                <div className="h-full bg-linear-to-r from-[var(--ax-primary-500)] to-[var(--ax-primary-400)] transition-all duration-300" style={{ width:`${uploadProgress}%` }} />
              </div>
            </div>
            {!isUploading && <button onClick={cancelFile} className="p-1.5 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-danger-500)] transition-colors"><X size={18} /></button>}
          </div>
        </div>
      )}

      {/* ── REPLY BAR ── */}
      {replyingTo && (
        <div className="px-4 py-3 bg-[var(--ax-bg-elevated)]/80 border-t border-[var(--ax-border)] backdrop-blur-md flex items-center gap-3">
          <div className="border-l-4 border-[var(--ax-primary-500)] bg-[var(--ax-surface)]/40 rounded-r-xl p-3 flex-1 flex flex-col min-w-0">
            <div className="flex items-center justify-between mb-1">
              <span className="text-[11px] text-[var(--ax-primary-400)] font-black uppercase tracking-widest flex items-center gap-1.5">
                <CornerUpLeft size={12} strokeWidth={3} />
                Replying to {(replyingTo.sender?._id || replyingTo.sender)?.toString() === authUser?._id?.toString() ? "yourself" : replyingTo.sender?.username || "message"}
              </span>
              <button onClick={() => setReplyingTo(null)} className="p-1 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-danger-500)] transition-colors"><X size={14} /></button>
            </div>
            <p className="text-xs text-[var(--ax-text-secondary)] truncate">{replyingTo.type === "text" ? replyingTo.text : `Attached ${replyingTo.type}`}</p>
          </div>
        </div>
      )}

      {/* ── INPUT BAR ── */}
      <div className="p-2 sm:p-3 border-t border-[var(--ax-border)] bg-[var(--ax-bg-elevated)]/50 backdrop-blur-xl">
        <form onSubmit={handleSendMessage} className="flex items-center gap-3 bg-[var(--ax-surface)]/50 border border-[var(--ax-border)] p-1.5 rounded-2xl">
          <Paperclip className={`w-5 h-5 shrink-0 ${isUploading ? "text-[var(--ax-text-tertiary)]/40" : "text-[var(--ax-text-tertiary)] hover:text-[var(--ax-primary-400)] cursor-pointer"}`}
            onClick={() => !isUploading && fileInputRef.current.click()} />
          <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileSelect} />
          <input type="text" value={newMessage} onChange={onTypingChange} disabled={isUploading}
            placeholder="Message discussion..." className="flex-1 bg-transparent outline-none text-[var(--ax-text-primary)] text-sm py-1 placeholder:text-[var(--ax-text-tertiary)]" />
          <button type="submit" disabled={isUploading || (!newMessage.trim() && !selectedFile)}
            className="bg-linear-to-r from-[var(--ax-primary-600)] to-[var(--ax-primary-500)] text-white p-2 rounded-xl transition-all active:scale-95 disabled:opacity-40 hover:from-[var(--ax-primary-500)] hover:to-[var(--ax-primary-400)] shrink-0 shadow-lg shadow-[var(--ax-primary-500)]/25">
            <Send className="w-4 h-4" />
          </button>
        </form>
      </div>

      {/* ── DELETE MODAL ── */}
      {deletingMessage && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-[var(--ax-bg)]/70 backdrop-blur-md" onClick={() => setDeletingMessage(null)}>
          <div className="bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] w-full max-w-sm rounded-2xl p-6 shadow-2xl">
            <div className="flex items-center justify-between mb-2">
              <h3 className="text-lg font-display font-bold text-[var(--ax-text-primary)]">Delete Message?</h3>
              <button onClick={() => setDeletingMessage(null)} className="p-1.5 hover:bg-[var(--ax-surface)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-colors"><X size={16} /></button>
            </div>
            <p className="text-[var(--ax-text-tertiary)] text-sm mb-6">{deletingMessage.type === "everyone" ? "This will remove the message for everyone." : "This message will be removed for you only."}</p>
            <div className="flex justify-end gap-3">
              <button onClick={() => setDeletingMessage(null)} className="px-4 py-2 text-sm font-semibold text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] rounded-xl hover:bg-[var(--ax-surface)] transition-colors">Cancel</button>
              <button onClick={() => { deleteMessage(deletingMessage.id, deletingMessage.type); setDeletingMessage(null); }}
                className="px-4 py-2 text-sm font-bold bg-[var(--ax-danger-500)] hover:bg-[var(--ax-danger-500)]/90 text-white rounded-xl transition-colors">Delete</button>
            </div>
          </div>
        </div>
      )}

      {reactionToolTip.visible && (
        <div className="absolute inset-0 z-[99]" onClick={() => setReactionToolTip({ ...reactionToolTip, visible: false })} />
      )}

      {showBoards && (
        <div className="absolute inset-0 z-50 bg-[var(--ax-bg)] overflow-hidden">
          <BoardsPage onClose={() => setShowBoards(false)} />
        </div>
      )}
    </div>
  );
};