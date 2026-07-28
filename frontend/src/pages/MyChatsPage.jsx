import { useState, useRef, useEffect, useCallback, useMemo } from "react"
import { useNavigate } from "react-router-dom"
import { useQueryClient, useQuery, useMutation } from "@tanstack/react-query"
import {
  Plus,
  X,
  AlertCircle,
  Loader,
  Sparkles,
  Bot,
  Search,
  Check,
  Camera,
  Image as ImageIcon,
  Users2,
  MessageSquare,
  Phone,
  Video,
  LayoutTemplate,
  CalendarPlus,
  UserPlus,
  Users,
  CheckCircle,
  MapPin,
  Compass,
  Folder,
} from "lucide-react"
import { useGetUser } from "../hooks/useGetUser"
import {
  useGetMyChats,
  useGetChatWithFriend,
  useGetFriendsForGroup,
  useCreateGroup,
} from "../hooks/useChats"
import { useSocket } from "../hooks/useSocket"
import { getUnreadSummary, getRecommendedUsers, sendRequest, getOutgoingRequests, getChat } from "../lib/api.js"
import { useCall } from "../context/CallContext.jsx"
import { Avatar } from "../components/Avatar"

export const MyChatsPage = () => {
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { authUser } = useGetUser()
  const socket = useSocket()
  const [showCreateGroupModal, setShowCreateGroupModal] = useState(false)
  const [selectedFriends, setSelectedFriends] = useState([])
  const [groupSearch, setGroupSearch] = useState("")
  const [groupName, setGroupName] = useState("")
  const [groupDescription, setGroupDescription] = useState("")
  const [groupPhoto, setGroupPhoto] = useState(null)
  const [groupPhotoPreview, setGroupPhotoPreview] = useState(null)
  const [modalError, setModalError] = useState("")
  const [unreadCounts, setUnreadCounts] = useState({})
  const [localLastMessages, setLocalLastMessages] = useState({})
  const fileInputRef = useRef()

  // FIX: Keep groupPhoto in a ref so the submit handler always reads
  // the latest file even if React batched the state update late.
  const groupPhotoRef = useRef(null)

  // AI Summary state
  const [summaryState, setSummaryState] = useState({})
  const [activeSummaryModal, setActiveSummaryModal] = useState(null)

  const joinedChatsRef = useRef(new Set())

  const {
    data: chatsResponse,
    isLoading: chatsLoading,
    error: chatsError,
    data: chatsData,
  } = useGetMyChats()

  const { data: friendsResponse, isLoading: friendsLoading } = useGetFriendsForGroup()
  const { mutate: getChatMutation, isPending: gettingChat } = useGetChatWithFriend()
  const {
    mutate: createGroupMutation,
    isPending: groupCreating,
    error: groupError,
  } = useCreateGroup()

  const chats = chatsResponse?.data || []
  const friends = friendsResponse?.data || []

  // ── Connection requests & recommendations ──
  const { data: recommendedUsersData = [], isLoading: loadingRecommendedUsers } = useQuery({
    queryKey: ["recommendedUsers"],
    queryFn: getRecommendedUsers,
  })
  const recommendedUsers = recommendedUsersData?.data || []

  const { data: outgoingRequestsData = [] } = useQuery({
    queryKey: ["outgoingRequests"],
    queryFn: getOutgoingRequests,
  })
  const outgoingRequests = outgoingRequestsData?.data || []

  const { mutate: sendRequestMutation, isPending: isReqPending } = useMutation({
    mutationFn: sendRequest,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: ["outgoingRequests"] }),
  })

  const { mutate: getChatForBoards } = useMutation({
    mutationFn: (otherUserId) => getChat(otherUserId),
    onSuccess: (res) => navigate(`/discussions/${res.data._id}/boards`),
  })

  const { startCall, startGroupCall } = useCall()

  const [outgoingRequestIds, setOutgoingRequestIds] = useState(new Set())
  const [showNewConnections, setShowNewConnections] = useState(false)
  const [connectionSearch, setConnectionSearch] = useState("")
  const [profileUser, setProfileUser] = useState(null)

  useEffect(() => {
    const ids = new Set()
    if (Array.isArray(outgoingRequests)) {
      outgoingRequests.forEach((request) => {
        const receiverId = request?.receiver?._id
        if (receiverId) ids.add(receiverId.toString())
      })
    }
    setOutgoingRequestIds(ids)
  }, [outgoingRequests])

  /* ── Seed unread counts on first load from fresh query data ── */
  useEffect(() => {
    const data = chatsResponse?.data
    if (!data?.length) return

    setUnreadCounts((prev) => {
      const updated = { ...prev }
      data.forEach((chat) => {
        updated[chat._id] = chat.unreadCount ?? 0
      })
      return updated
    })
  }, [chatsResponse])

  /* ── Socket ── */
  useEffect(() => {
    if (!socket) return

    const handleReceiveMessage = (message) => {
      const chatId =
        typeof message.chat === "object" ? message.chat._id : message.chat
      if (!chatId) return

      const senderId =
        message.sender?._id?.toString() ?? message.sender?.toString()
      const isFromMe = senderId === authUser?._id?.toString()

      // Only increment for messages from other people
      if (!isFromMe) {
        setUnreadCounts((prev) => ({
          ...prev,
          [chatId]: (prev[chatId] || 0) + 1,
        }))
      }

      setLocalLastMessages((prev) => ({ ...prev, [chatId]: message }))
    }

    const handleGroupCreated = (payload) => {
      console.log("🔔 group-created event received:", payload)
      console.log("🔔 group._id:", payload?.group?._id)
      console.log("🔔 queryClient:", !!queryClient)
      if (!payload?.group) return
      const group = payload.group
      queryClient.setQueryData(["myChats"], (old) => {
        console.log("🔔 Updating cache with new group:", group?._id)
        if (!old) return { data: [group] }
        const exists = old.data?.some(c => c._id === group._id)
        if (exists) return old
        return { ...old, data: [group, ...(old.data || [])] }
      })
    }

    const handleMemberRemoved = ({ chatId, removedUserId, memberCount }) => {
      console.log("🔔 member-removed event:", chatId, removedUserId, memberCount)
      // Invalidate to refetch fresh data with updated member list
      queryClient.invalidateQueries({ queryKey: ["myChats"] })
    }

    const handleMemberAdded = ({ chatId, addedUserId, memberCount }) => {
      console.log("🔔 member-added event:", chatId, addedUserId, memberCount)
      // Invalidate to refetch fresh data with updated member list
      queryClient.invalidateQueries({ queryKey: ["myChats"] })
    }

    const handleMessagesSeen = ({ chatId, userId }) => {
      if (!chatId) return
      if (!userId) return
      if (userId.toString() !== authUser?._id?.toString()) return
      setUnreadCounts((prev) => ({ ...prev, [chatId]: 0 }))
    }

    const handleGroupUpdated = ({ chatId, updatedGroup }) => {
      if (!updatedGroup) return
      queryClient.setQueryData(["myChats"], (old) => {
        if (!old?.data) return old
        return {
          ...old,
          data: old.data.map(c => c._id === chatId ? { ...c, ...updatedGroup } : c)
        }
      })
      queryClient.invalidateQueries({ queryKey: ["myChats"] })
    }

    const handleAdminRemoved = ({ chatId, updatedAdmins }) => {
      queryClient.setQueryData(["myChats"], (old) => {
        if (!old?.data) return old
        return {
          ...old,
          data: old.data.map(c => c._id === chatId ? { ...c, admins: updatedAdmins } : c)
        }
      })
    }

    socket.on("receive-message", handleReceiveMessage)
    socket.on("group-created", handleGroupCreated)
    socket.on("member-removed", handleMemberRemoved)
    socket.on("member-added", handleMemberAdded)
    socket.on("messagesSeen", handleMessagesSeen)
    socket.on("group-updated", handleGroupUpdated)
    socket.on("admin-removed", handleAdminRemoved)

    const handleReconnect = () => {
      const chatsToJoin = Array.from(joinedChatsRef.current)
      chatsToJoin.forEach((cid) => socket.emit("join-chat", cid))
    }
    socket.on("connect", handleReconnect)

    return () => {
      socket.off("connect", handleReconnect)
      socket.off("receive-message", handleReceiveMessage)
      socket.off("group-created", handleGroupCreated)
      socket.off("member-removed", handleMemberRemoved)
      socket.off("member-added", handleMemberAdded)
      socket.off("messagesSeen", handleMessagesSeen)
      socket.off("group-updated", handleGroupUpdated)
      socket.off("admin-removed", handleAdminRemoved)
    }
  }, [socket, queryClient, authUser])

  /* ── Join chat rooms ── */
  useEffect(() => {
    if (!socket || !chats.length) return
    chats.forEach((chat) => {
      if (!joinedChatsRef.current.has(chat._id)) {
        socket.emit("join-chat", chat._id)
        joinedChatsRef.current.add(chat._id)
      }
    })
  }, [socket, chats])

  const clearUnread = useCallback((chatId) => {
    setUnreadCounts((prev) => ({ ...prev, [chatId]: 0 }))
  }, [])

  /* ── AI Summary ── */
  const fetchAISummary = useCallback(
    async (chatId, e) => {
      e.stopPropagation()
      if (summaryState[chatId]?.summary) {
        setActiveSummaryModal(chatId)
        return
      }
      setSummaryState((prev) => ({
        ...prev,
        [chatId]: { loading: true, summary: null, error: null },
      }))
      setActiveSummaryModal(chatId)
      try {
        const resData = await getUnreadSummary(chatId)
        const summary = resData?.data?.summary || resData?.summary || null
        setSummaryState((prev) => ({
          ...prev,
          [chatId]: { loading: false, summary, error: null },
        }))
      } catch (err) {
        setSummaryState((prev) => ({
          ...prev,
          [chatId]: {
            loading: false,
            summary: null,
            error:
              err.response?.data?.message || err.message || "Something went wrong",
          },
        }))
      }
    },
    [summaryState],
  )

  const closeSummaryModal = useCallback(() => setActiveSummaryModal(null), [])

  /* ── Group creation ── */
  const setGroupPhotoWithRef = (file) => {
    groupPhotoRef.current = file
    setGroupPhoto(file)
  }

  const handleCreateGroup = (e) => {
    e.preventDefault()
    setModalError("")

    if (!groupName.trim()) {
      setModalError("Group name is required")
      return
    }
    if (selectedFriends.length < 2) {
      setModalError("Select at least 2 connections")
      return
    }

    // FIX: Read the file from the ref — always the latest value regardless
    // of React batching. This is the root cause of the drag-and-drop failure.
    const photo = groupPhotoRef.current
    const description = groupDescription.trim()

    let groupData
    if (photo && (photo instanceof File)) {
      groupData = new FormData()
      groupData.append("groupName", groupName.trim())
      groupData.append("groupDescription", description)
      groupData.append("members", JSON.stringify(selectedFriends))
      groupData.append("groupPhoto", photo)
    } else {
      groupData = { groupName: groupName.trim(), groupDescription: description, members: selectedFriends }
    }

    createGroupMutation(groupData, {
      onSuccess: () => closeGroupModal(),
      onError: (error) => {
        setModalError(error.response?.data?.message || "Failed to create group")
      },
    })
  }

  const handleGroupPhotoSelect = (e) => {
    const file = e.target.files?.[0]
    if (!file) return
    setGroupPhotoWithRef(file)
    const reader = new FileReader()
    reader.onloadend = () => setGroupPhotoPreview(reader.result)
    reader.readAsDataURL(file)
  }

  const handleGroupPhotoDrop = (e) => {
    e.preventDefault()
    e.stopPropagation()
    const file = e.dataTransfer.files?.[0]
    if (!file) return
    // Accept any image; fall back gracefully for dragged web images with no type
    if (file.type && !file.type.startsWith("image/")) return
    setGroupPhotoWithRef(file)
    const reader = new FileReader()
    reader.onloadend = () => setGroupPhotoPreview(reader.result)
    reader.readAsDataURL(file)
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.stopPropagation()
  }

  const removeGroupPhoto = () => {
    setGroupPhotoWithRef(null)
    setGroupPhotoPreview(null)
    if (fileInputRef.current) fileInputRef.current.value = ""
  }

  const closeGroupModal = () => {
    setShowCreateGroupModal(false)
    setGroupName("")
    setGroupDescription("")
    setGroupPhotoWithRef(null)
    setGroupPhotoPreview(null)
    setSelectedFriends([])
    setModalError("")
  }

  /* ── Chat navigation ── */
  const handleChatClick = (otherUserId, chatId) => {
    clearUnread(chatId)
    getChatMutation(otherUserId, {
      onSuccess: (response) => navigate(`/discussion/${response.data._id}`),
      onError: () => alert("Failed to open discussion"),
    })
  }

  const handleGroupClick = (chatId) => {
    clearUnread(chatId)
    navigate(`/discussion/${chatId}`)
  }

  /* ── Filtering ── */
  const directMessages = chats.filter((chat) => !chat.isGroup)
  const groups = chats.filter((chat) => chat.isGroup)

  // Map friend IDs → their DM chat for unread tracking
  const friendChatMap = useMemo(() => {
    const map = {}
    directMessages.forEach((chat) => {
      const otherUser = chat.participants.find((p) => p.user?._id !== authUser?._id)
      if (otherUser?.user?._id) {
        map[otherUser.user._id.toString()] = chat
      }
    })
    return map
  }, [directMessages, authUser])

  const filteredRecommended = connectionSearch.trim()
    ? recommendedUsers.filter((u) =>
        u.fullname?.toLowerCase().includes(connectionSearch.toLowerCase()) ||
        u.username?.toLowerCase().includes(connectionSearch.toLowerCase())
      )
    : recommendedUsers

  const filteredGroupFriends = groupSearch.trim()
    ? friends.filter((f) =>
        f.fullname?.toLowerCase().includes(groupSearch.toLowerCase()) ||
        f.username?.toLowerCase().includes(groupSearch.toLowerCase())
      )
    : friends

  const activeSummaryChat = activeSummaryModal
    ? chats.find((c) => c._id === activeSummaryModal)
    : null

  const activeSummaryChatName = activeSummaryChat
    ? activeSummaryChat.isGroup
      ? activeSummaryChat.groupName
      : activeSummaryChat.participants.find((p) => p.user?._id !== authUser?._id)?.user?.username
    : null

  return (
    <div className="flex-1 bg-(--ax-bg) min-h-screen relative text-(--ax-text-primary) selection:bg-[var(--ax-primary-500)]/30 selection:text-[var(--ax-primary-400)]">
      <div className="ax-ambient-bg" />
      <style>{`
        @keyframes summaryFadeIn {
          from { opacity: 0; transform: translateY(16px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        @keyframes shimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        .summary-modal-animate { animation: summaryFadeIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) both; }
        .shimmer-text {
          background: linear-gradient(90deg, var(--ax-primary-400) 0%, var(--ax-primary-500) 40%, var(--ax-primary-400) 80%);
          background-size: 200% auto;
          -webkit-background-clip: text;
          -webkit-text-fill-color: transparent;
          background-clip: text;
          animation: shimmer 2s linear infinite;
        }
        .scrollbar-none::-webkit-scrollbar { display: none; }
        .scrollbar-none { -ms-overflow-style: none; scrollbar-width: none; }
      `}</style>

      <div className="relative z-10 max-w-7xl mx-auto p-4">
        <div className="space-y-14">

          {/* ── My Connections ── */}
          <section className="ax-animate-fade-in-up" style={{ animationDelay: "80ms" }}>
            <div className="flex flex-row items-center justify-between gap-2 mb-5 group">
              <div className="relative w-fit overflow-hidden">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ax-text-primary)] tracking-tight uppercase whitespace-nowrap">
                  My{" "}
                  <span className="ax-gradient-text">Connections</span>
                </h2>
                <div className="h-1 w-8 bg-gradient-to-r from-[var(--ax-primary-500)] to-[var(--ax-gradient-4)] rounded-full mt-1 transition-all duration-500 group-hover:w-full" />
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--ax-surface)] border border-[var(--ax-border)] w-fit shadow-inner">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--ax-primary-400)] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--ax-primary-500)]" />
                  </span>
                  <span className="text-[10px] font-bold text-[var(--ax-text-tertiary)] uppercase tracking-widest">
                    {Array.isArray(friends) ? friends.length : 0} Total
                  </span>
                </div>
                <button
                  onClick={() => setShowNewConnections(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--ax-primary-500)]/30 bg-gradient-to-r from-[var(--ax-primary-500)]/10 to-[var(--ax-gradient-4)]/10 text-[var(--ax-primary-300)] hover:bg-gradient-to-r hover:from-[var(--ax-primary-500)] hover:to-[var(--ax-gradient-4)] hover:text-white hover:border-transparent hover:shadow-lg hover:shadow-[var(--ax-primary-500)]/20 transition-all duration-300 text-xs font-bold uppercase tracking-wider"
                >
                  <UserPlus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {friendsLoading ? (
              <div className="flex justify-center py-20">
                <div className="w-10 h-10 border-2 border-[var(--ax-primary-500)]/20 border-t-[var(--ax-primary-500)] rounded-full animate-spin" />
              </div>
             ) : !Array.isArray(friends) || friends.length === 0 ? (
              <div className="ax-glass border border-[var(--ax-border)] border-dashed p-12 rounded-3xl text-center flex flex-col items-center justify-center">
                <div className="ax-icon-pill mx-auto mb-4">
                  <Users className="text-[var(--ax-text-tertiary)]" />
                </div>
                <h3 className="font-display font-bold text-xl text-[var(--ax-text-primary)] mb-2">
                  No connections yet
                </h3>
                <p className="text-[var(--ax-text-secondary)] text-sm max-w-xs mx-auto">
                  Click "Build Connections" above to find people!
                </p>
              </div>
             ) : (
              <div className="max-h-[34rem] overflow-y-auto scrollbar-none px-3 pb-3 pt-11">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
                  {friends.map((friend) => {
                    const chat = friendChatMap[friend._id.toString()]
                    const chatId = chat?._id
                    const unread = chatId ? (unreadCounts[chatId] ?? chat?.unreadCount ?? 0) : 0
                    const showSummary = unread > 12
                    const chatSummaryState = summaryState[chatId]
                    return (
                      <div
                        key={friend._id}
                        className="group relative bg-[var(--ax-surface)] border rounded-2xl cursor-pointer hover:-translate-y-1 hover:shadow-[0_8px_25px_rgba(0,0,0,0.35)] transition-all duration-200"
                        onClick={() => handleChatClick(friend._id, chatId)}
                        style={{ borderColor: 'var(--ax-border)' }}
                      >
                        <div className="px-3 sm:px-4 lg:px-6 pb-3 pt-3 rounded-2xl flex flex-col items-center">
                          <div className="-mt-11 w-18 h-18 rounded-full border border-[var(--ax-border)] shadow-[0_0_12px_rgba(0,0,0,0.4)] overflow-hidden shrink-0">
                            <img
                              src={friend.profilePhoto || ""}
                              alt={friend.username}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="text-center mt-4">
                            <h3 className="text-base font-extrabold text-[var(--ax-text-primary)] group-hover:text-[var(--ax-primary-400)] transition-colors truncate leading-tight">
                              {friend.fullname}
                            </h3>
                            <p className={`text-[12px] font-medium text-[var(--ax-text-secondary)] truncate ${showSummary ? "mt-0.5" : "mt-2"}`}>
                              @{friend.username}
                            </p>
                            {friend.location && (
                              <div className={`flex items-center justify-center gap-1 ${showSummary ? "mt-0.5" : "mt-2"}`}>
                                <MapPin className="w-2.5 h-2.5 text-[var(--ax-danger-500)]" />
                                <p className="text-[11px] font-normal text-[var(--ax-text-tertiary)] truncate">
                                  {friend.location}
                                </p>
                              </div>
                            )}
                            {chatId && (
                              <div className={`flex items-center justify-center gap-1.5 ${showSummary ? "mt-1.5" : "mt-2"}`}>
                                <Folder className="w-3 h-3 text-amber-400/70" />
                                <span className="text-xs font-medium text-[var(--ax-text-secondary)]">
                                  {chat?.boardCount ?? 0} Ongoing Project{(chat?.boardCount ?? 0) !== 1 ? 's' : ''}
                                </span>
                              </div>
                            )}
                          </div>
                           <div className={`${showSummary ? "mt-4 grid grid-cols-3 gap-2 justify-items-center" : "mt-8 flex items-center justify-center gap-1 sm:gap-1.5"}`}>
                             <button
                               onClick={(e) => { e.stopPropagation(); handleChatClick(friend._id, chatId) }}
                              disabled={gettingChat}
                              className="relative p-2 rounded-xl border border-[var(--ax-primary-500)]/30 bg-[var(--ax-primary-500)]/10 text-[var(--ax-primary-300)] hover:bg-[var(--ax-primary-500)] hover:text-white hover:border-[var(--ax-primary-500)] transition-all duration-200"
                              title="Chat"
                            >
                              <MessageSquare className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                              {unread > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full bg-[var(--ax-danger-500)] text-white font-bold text-[9px] border-2 border-[var(--ax-bg-elevated)]">
                                  {unread > 99 ? "99+" : unread}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); startCall(friend._id, "audio", friend) }}
                              className="p-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 transition-all duration-200"
                              title="Voice Call"
                            >
                              <Phone className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); startCall(friend._id, "video", friend) }}
                              className="p-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500 hover:text-white hover:border-cyan-500 transition-all duration-200"
                              title="Video Call"
                            >
                              <Video className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                getChatMutation(friend._id, {
                                  onSuccess: (response) => navigate(`/discussion/${response.data._id}`, { state: { openScheduleModal: true } }),
                                  onError: () => alert("Failed to open discussion"),
                                })
                              }}
                              className="p-2 rounded-xl border border-slate-500/30 bg-slate-500/10 text-slate-300 hover:bg-slate-500 hover:text-white hover:border-slate-500 transition-all duration-200"
                              title="Schedule Meeting"
                            >
                              <CalendarPlus className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                getChatMutation(friend._id, {
                                  onSuccess: (response) => navigate(`/discussion/${response.data._id}`, { state: { openBoards: true } }),
                                  onError: () => alert("Failed to open discussion"),
                                })
                              }}
                              className="p-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 transition-all duration-200"
                              title="Boards"
                            >
                              <LayoutTemplate className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                            </button>
                            {showSummary && (
                              <button
                                onClick={(e) => fetchAISummary(chatId, e)}
                                disabled={chatSummaryState?.loading}
                                className={`p-2 rounded-xl border transition-all duration-200 ${
                                  chatSummaryState?.loading
                                    ? "border-pink-500/30 bg-pink-500/10 text-pink-300"
                                    : "border-pink-500/30 bg-pink-500/10 text-pink-300 hover:bg-pink-500 hover:text-white hover:border-pink-500"
                                }`}
                                title="AI Summary"
                              >
                                {chatSummaryState?.loading ? (
                                  <Loader className="w-3.5 sm:w-4 h-3.5 sm:h-4 animate-spin" />
                                ) : (
                                  <Sparkles className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>

          {/* ── My Teams ── */}
          <section className="ax-animate-fade-in-up" style={{ animationDelay: "160ms" }}>
            <div className="flex flex-row items-center justify-between gap-2 mb-5 group">
              <div className="relative w-fit overflow-hidden">
                <h2 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ax-text-primary)] tracking-tight uppercase whitespace-nowrap">
                  My{" "}
                  <span className="ax-gradient-text">Teams</span>
                </h2>
                <div className="h-1 w-8 bg-gradient-to-r from-[var(--ax-primary-500)] to-[var(--ax-gradient-4)] rounded-full mt-1 transition-all duration-500 group-hover:w-full" />
              </div>
              <div className="flex items-center gap-3 shrink-0">
                <div className="flex items-center gap-2 px-3 py-1.5 rounded-full bg-[var(--ax-surface)] border border-[var(--ax-border)] w-fit shadow-inner">
                  <span className="relative flex h-2 w-2">
                    <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[var(--ax-primary-400)] opacity-75" />
                    <span className="relative inline-flex rounded-full h-2 w-2 bg-[var(--ax-primary-500)]" />
                  </span>
                  <span className="text-[10px] font-bold text-[var(--ax-text-tertiary)] uppercase tracking-widest">
                    {Array.isArray(groups) ? groups.length : 0} Total
                  </span>
                </div>
                <button
                  onClick={() => setShowCreateGroupModal(true)}
                  className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--ax-primary-500)]/30 bg-gradient-to-r from-[var(--ax-primary-500)]/10 to-[var(--ax-gradient-4)]/10 text-[var(--ax-primary-300)] hover:bg-gradient-to-r hover:from-[var(--ax-primary-500)] hover:to-[var(--ax-gradient-4)] hover:text-white hover:border-transparent hover:shadow-lg hover:shadow-[var(--ax-primary-500)]/20 transition-all duration-300 text-xs font-bold uppercase tracking-wider"
                >
                  <Plus className="w-4 h-4" />
                </button>
              </div>
            </div>

            {chatsLoading ? (
              <div className="flex justify-center py-20">
                <div className="w-10 h-10 border-2 border-[var(--ax-primary-500)]/20 border-t-[var(--ax-primary-500)] rounded-full animate-spin" />
              </div>
            ) : chatsError ? (
              <div className="bg-[var(--ax-danger-500)]/5 border border-[var(--ax-danger-500)]/10 rounded-2xl p-6 flex items-center gap-4">
                <AlertCircle className="w-5 h-5 text-[var(--ax-danger-500)] shrink-0" />
                <div>
                  <p className="text-[var(--ax-danger-500)] font-semibold">Error loading teams</p>
                  <p className="text-[var(--ax-text-secondary)] text-sm mt-0.5">{chatsError?.message || "Please try again later"}</p>
                </div>
              </div>
            ) : groups.length === 0 ? (
              <div className="ax-glass border border-[var(--ax-border)] border-dashed p-12 rounded-3xl text-center flex flex-col items-center justify-center">
                <div className="ax-icon-pill mx-auto mb-4">
                  <Users2 className="text-[var(--ax-text-tertiary)]" />
                </div>
                <h3 className="font-display font-bold text-xl text-[var(--ax-text-primary)] mb-2">
                  No teams yet
                </h3>
                <p className="text-[var(--ax-text-secondary)] text-sm max-w-xs mx-auto">
                  Create your first team to collaborate!
                </p>
              </div>
            ) : (
              <div className="max-h-[34rem] overflow-y-auto scrollbar-none px-3 pb-3 pt-11">
                <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-x-5 gap-y-10">
                  {groups.map((chat) => {
                    const unread = unreadCounts[chat._id] ?? chat?.unreadCount ?? 0
                    const showSummary = unread > 12
                    const chatSummaryState = summaryState[chat._id]
                    return (
                      <div
                        key={chat._id}
                        className="group relative bg-[var(--ax-surface)] border rounded-2xl cursor-pointer hover:-translate-y-1 hover:shadow-[0_8px_25px_rgba(0,0,0,0.35)] transition-all duration-200"
                        onClick={() => navigate(`/discussion/${chat._id}`)}
                        style={{ borderColor: 'var(--ax-border)' }}
                      >
                        <div className="px-3 sm:px-4 lg:px-6 pb-3 pt-3 rounded-2xl flex flex-col items-center">
                          <div className="-mt-11 w-18 h-18 rounded-full border border-[var(--ax-border)] shadow-[0_0_12px_rgba(0,0,0,0.4)] overflow-hidden shrink-0">
                            <img
                              src={chat.groupPhoto || ""}
                              alt={chat.groupName}
                              className="w-full h-full object-cover"
                            />
                          </div>
                          <div className="text-center mt-4">
                            <h3 className="text-base font-extrabold text-[var(--ax-text-primary)] group-hover:text-[var(--ax-primary-400)] transition-colors truncate leading-tight">
                              {chat.groupName}
                            </h3>
                            {chat.groupDescription && (
                              <p className={`text-[12px] font-medium text-[var(--ax-text-secondary)] line-clamp-1 ${showSummary ? "mt-0.5" : "mt-2"} leading-relaxed`}>
                                {chat.groupDescription}
                              </p>
                            )}
                            <div className={`flex items-center justify-center gap-1 ${showSummary ? "mt-0.5" : "mt-2"}`}>
                              <Users className="w-2.5 h-2.5 text-[var(--ax-primary-400)]" />
                              <span className="text-[11px] font-medium text-[var(--ax-text-tertiary)]">
                                {chat.participants?.length || 0} {chat.participants?.length === 1 ? 'member' : 'members'}
                              </span>
                            </div>
                            <div className={`flex items-center justify-center gap-1.5 ${showSummary ? "mt-1.5" : "mt-2"}`}>
                              <Folder className="w-3 h-3 text-amber-400/70" />
                                <span className="text-xs font-medium text-[var(--ax-text-secondary)]">
                                  {chat.boardCount ?? 0} Ongoing Project{(chat.boardCount ?? 0) !== 1 ? 's' : ''}
                                </span>
                            </div>
                          </div>
                            <div className={`${showSummary ? "mt-4 grid grid-cols-3 gap-2 justify-items-center" : "mt-8 flex items-center justify-center gap-1 sm:gap-1.5"}`}>
                             <button
                               onClick={(e) => { e.stopPropagation(); handleGroupClick(chat._id) }}
                              className="relative p-2 rounded-xl border border-[var(--ax-primary-500)]/30 bg-[var(--ax-primary-500)]/10 text-[var(--ax-primary-300)] hover:bg-[var(--ax-primary-500)] hover:text-white hover:border-[var(--ax-primary-500)] transition-all duration-200"
                              title="Chat"
                            >
                              <MessageSquare className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                              {unread > 0 && (
                                <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] flex items-center justify-center px-1 rounded-full bg-[var(--ax-danger-500)] text-white font-bold text-[9px] border-2 border-[var(--ax-bg-elevated)]">
                                  {unread > 99 ? "99+" : unread}
                                </span>
                              )}
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); startGroupCall(chat._id, "audio") }}
                              className="p-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 text-emerald-300 hover:bg-emerald-500 hover:text-white hover:border-emerald-500 transition-all duration-200"
                              title="Voice Call"
                            >
                              <Phone className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); startGroupCall(chat._id, "video") }}
                              className="p-2 rounded-xl border border-cyan-500/30 bg-cyan-500/10 text-cyan-300 hover:bg-cyan-500 hover:text-white hover:border-cyan-500 transition-all duration-200"
                              title="Video Call"
                            >
                              <Video className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); clearUnread(chat._id); navigate(`/discussion/${chat._id}`, { state: { openScheduleModal: true } }) }}
                              className="p-2 rounded-xl border border-slate-500/30 bg-slate-500/10 text-slate-300 hover:bg-slate-500 hover:text-white hover:border-slate-500 transition-all duration-200"
                              title="Schedule Meeting"
                            >
                              <CalendarPlus className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                            </button>
                            <button
                              onClick={(e) => { e.stopPropagation(); clearUnread(chat._id); navigate(`/discussion/${chat._id}`, { state: { openBoards: true } }) }}
                              className="p-2 rounded-xl border border-amber-500/30 bg-amber-500/10 text-amber-300 hover:bg-amber-500 hover:text-white hover:border-amber-500 transition-all duration-200"
                              title="Boards"
                            >
                              <LayoutTemplate className="w-3.5 sm:w-4 h-3.5 sm:h-4" />
                            </button>
                            {showSummary && (
                              <button
                                onClick={(e) => fetchAISummary(chat._id, e)}
                                disabled={chatSummaryState?.loading}
                                className={`p-2 rounded-xl border transition-all duration-200 ${
                                  chatSummaryState?.loading
                                    ? "border-pink-500/30 bg-pink-500/10 text-pink-300"
                                    : "border-pink-500/30 bg-pink-500/10 text-pink-300 hover:bg-pink-500 hover:text-white hover:border-pink-500"
                                }`}
                                title="AI Summary"
                              >
                                {chatSummaryState?.loading ? (
                                  <Loader className="w-3.5 sm:w-4 h-3.5 sm:h-4 animate-spin" />
                                ) : (
                                  <Sparkles className="w-3.5 h-3.5" />
                                )}
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}
          </section>

      </div>
      </div>

      {/* ── New Connections Modal ── */}
      {showNewConnections && (
        <div className="fixed inset-0 bg-[var(--ax-bg)]/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <div
            className="relative ax-glass border border-white/20 rounded-3xl shadow-2xl w-full max-w-lg max-h-[85vh] flex flex-col overflow-hidden"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Decorative gradient orb */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-[var(--ax-gradient-1)]/20 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-[var(--ax-gradient-4)]/15 rounded-full blur-[80px] pointer-events-none" />

            {/* Header */}
            <div className="relative flex items-center justify-between px-6 py-4.5 border-b border-[var(--ax-border)] shrink-0">
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-[var(--ax-primary-500)]/10 border border-[var(--ax-primary-500)]/20">
                  <UserPlus className="w-6 h-6 text-[var(--ax-primary-400)]" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold text-[var(--ax-text-primary)]">
                    BUILD <span className="ax-gradient-text">CONNECTIONS</span>
                  </h2>
                  <p className="text-sm text-[var(--ax-text-tertiary)] mt-0.5">Discover and connect with new people</p>
                </div>
              </div>
              <button
                onClick={() => setShowNewConnections(false)}
                className="p-2 hover:bg-gradient-to-br from-[var(--ax-card-from)] via-[var(--ax-card-via)] to-[var(--ax-card-to)] rounded-full transition-colors text-[var(--ax-text-secondary)] hover:text-[var(--ax-text-primary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Search */}
            <div className="relative px-6 py-2.5 border-b border-[var(--ax-border)]/60">
              <div className="relative group">
                <div className="absolute -inset-0.5 ax-gradient-bg rounded-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 blur-[2px]" />
                <div className="relative flex items-center">
                  <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-400)] transition-colors" />
                  <input
                    type="text"
                    placeholder="Search users..."
                    value={connectionSearch}
                    onChange={(e) => setConnectionSearch(e.target.value)}
                    className="w-full pl-9 pr-3.5 py-1.5 rounded-xl bg-[var(--ax-bg)]/60 border border-[var(--ax-border)] text-sm text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:border-transparent focus:bg-[var(--ax-bg)] transition-all"
                  />
                </div>
              </div>
            </div>

            {/* User list */}
            <div className="relative flex-1 overflow-y-auto scrollbar-none px-6 py-2.5">
              {loadingRecommendedUsers ? (
                <div className="flex flex-col items-center justify-center py-16 gap-3">
                  <div className="relative">
                    <div className="w-10 h-10 border-2 border-[var(--ax-primary-500)]/30 border-t-[var(--ax-primary-500)] rounded-full animate-spin" />
                  </div>
                  <p className="text-sm text-[var(--ax-text-tertiary)] font-medium">Finding people...</p>
                </div>
              ) : filteredRecommended.length === 0 ? (
                <div className="text-center py-16">
                  <div className="relative w-16 h-16 mx-auto mb-4">
                    <Compass className="w-16 h-16 text-[var(--ax-text-tertiary)] opacity-40" />
                  </div>
                  <p className="text-[var(--ax-text-primary)] font-bold text-lg">No users found</p>
                  <p className="text-[var(--ax-text-tertiary)] text-sm mt-1 max-w-xs mx-auto">We couldn't find anyone matching your search. Try a different name or username.</p>
                </div>
              ) : (
                <div className="space-y-2">
                  {filteredRecommended.map((user) => {
                    const hasSent = outgoingRequestIds.has(user._id.toString())
                    return (
                      <div
                        key={user._id}
                        onClick={() => setProfileUser(user)}
                        className="group relative flex items-center gap-3 p-2 rounded-2xl bg-[var(--ax-surface)]/30 hover:bg-[var(--ax-surface)]/60 border border-transparent hover:border-[var(--ax-border)] transition-all duration-200 cursor-pointer"
                      >
                        {/* Gradient left accent on hover */}
                        <div className="absolute left-0 top-2 bottom-2 w-0.5 ax-gradient-bg rounded-full opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                        {/* Avatar with glow */}
                        <div className="relative shrink-0">
                          <div className="absolute -inset-0.5 bg-gradient-to-br from-[var(--ax-primary-500)]/20 to-[var(--ax-gradient-4)]/20 rounded-full blur-sm opacity-0 group-hover:opacity-100 transition-opacity duration-300" />
                          <div className="relative w-12 h-12 rounded-full overflow-hidden border-2 border-[var(--ax-border)] group-hover:border-[var(--ax-primary-500)]/40 transition-colors duration-300">
                            <img src={user.profilePhoto || ""} alt={user.username} className="w-full h-full object-cover" />
                          </div>
                        </div>
                        {/* Info */}
                        <div className="flex-1 min-w-0">
                          <p className="text-sm font-bold text-[var(--ax-text-primary)] truncate group-hover:text-[var(--ax-primary-400)] transition-colors">
                            {user.fullname || user.username}
                          </p>
                          <p className="text-xs text-[var(--ax-text-tertiary)] truncate">@{user.username}</p>
                        </div>
                        {/* Connect button */}
                        <button
                          onClick={(e) => { e.stopPropagation(); if (!hasSent) sendRequestMutation(user._id) }}
                          disabled={hasSent || isReqPending}
                          className={`relative flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 shrink-0 overflow-hidden ${
                            hasSent
                              ? "bg-[var(--ax-surface)] border border-[var(--ax-border)] text-[var(--ax-text-tertiary)] cursor-not-allowed"
                              : "border border-[var(--ax-primary-500)]/30 bg-[var(--ax-primary-500)]/10 text-[var(--ax-primary-300)] hover:text-white group/btn"
                          }`}
                        >
                          {!hasSent && (
                            <div className="absolute inset-0 ax-gradient-bg opacity-0 group-hover/btn:opacity-100 transition-opacity duration-300" />
                          )}
                          <span className="relative z-10 flex items-center gap-2">
                            {hasSent ? (
                              <><CheckCircle className="w-3.5 h-3.5" /> Request Sent</>
                            ) : (
                              <><UserPlus className="w-3.5 h-3.5" /> Connect</>
                            )}
                          </span>
                        </button>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ── BUILD CONNECTIONS PROFILE MODAL ── */}
      {profileUser && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-[var(--ax-bg)]/80 backdrop-blur-md" onClick={() => setProfileUser(null)} />
          <div className="relative w-full max-w-sm bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] rounded-3xl overflow-hidden shadow-2xl">
            <button onClick={() => setProfileUser(null)} className="absolute top-4 right-4 p-2 bg-[var(--ax-surface)]/50 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] transition-colors z-10">
              <X size={20} />
            </button>
            <div className="h-32 bg-linear-to-br from-[var(--ax-gradient-1)] via-[var(--ax-primary-600)] to-[var(--ax-gradient-4)]" />
            <div className="px-6 pb-8 flex flex-col items-center -mt-16">
              <div className="relative mb-4">
                {profileUser.profilePhoto ? (
                  <img src={profileUser.profilePhoto} className="w-32 h-32 rounded-3xl object-cover border-4 border-[var(--ax-bg-elevated)] shadow-xl" alt="Profile" />
                ) : (
                  <div className="w-32 h-32 rounded-3xl bg-[var(--ax-surface)] border-4 border-[var(--ax-bg-elevated)] flex items-center justify-center text-4xl font-bold text-[var(--ax-text-primary)] shadow-xl">
                    {profileUser.fullname?.charAt(0).toUpperCase()}
                  </div>
                )}
              </div>
              <h3 className="text-xl font-bold text-[var(--ax-text-primary)]">@{profileUser.username}</h3>
              <p className="text-[var(--ax-primary-400)] text-sm font-medium mb-6">{profileUser.fullname}</p>
              <div className="w-full space-y-3">
                <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-surface)]/50">
                  <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-1">LOCATION</span>
                  <p className="text-sm text-[var(--ax-text-secondary)]">{profileUser.location || "—"}</p>
                </div>
                <div className="p-4 bg-[var(--ax-bg)]/50 rounded-2xl border border-[var(--ax-surface)]/50">
                  <span className="text-[10px] font-black text-[var(--ax-text-tertiary)] uppercase tracking-widest block mb-1">ABOUT</span>
                  <p className="text-sm text-[var(--ax-text-secondary)]">{profileUser.bio || "—"}</p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* ── AI Summary Modal ── */}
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

      {/* ── Create Group Modal ── */}
      {showCreateGroupModal && (
        <div className="fixed inset-0 bg-[var(--ax-bg)]/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
          <div className="relative ax-glass border border-white/20 rounded-3xl shadow-2xl max-w-2xl w-full max-h-[85vh] flex flex-col overflow-hidden">
            {/* Decorative gradient orbs */}
            <div className="absolute -top-24 -right-24 w-48 h-48 bg-[var(--ax-gradient-1)]/20 rounded-full blur-[80px] pointer-events-none" />
            <div className="absolute -bottom-24 -left-24 w-48 h-48 bg-[var(--ax-gradient-4)]/15 rounded-full blur-[80px] pointer-events-none" />

            {/* Header */}
            <div className="relative flex items-center justify-between px-6 py-4.5 border-b border-[var(--ax-border)] shrink-0">
              <div className="flex items-center gap-4">
                <div className="flex items-center justify-center w-12 h-12 rounded-xl bg-[var(--ax-primary-500)]/10 border border-[var(--ax-primary-500)]/20">
                  <Users className="w-6 h-6 text-[var(--ax-primary-400)]" />
                </div>
                <div>
                  <h2 className="font-display text-2xl font-bold text-[var(--ax-text-primary)]">
                    CREATE <span className="ax-gradient-text">TEAM</span>
                  </h2>
                  <p className="text-sm text-[var(--ax-text-tertiary)] mt-0.5">Start a new discussion and collaborate with connections</p>
                </div>
              </div>
              <button
                onClick={closeGroupModal}
                className="p-2 hover:bg-gradient-to-br from-[var(--ax-card-from)] via-[var(--ax-card-via)] to-[var(--ax-card-to)] rounded-full transition-colors text-[var(--ax-text-secondary)] hover:text-[var(--ax-text-primary)]"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleCreateGroup} className="flex flex-col flex-1 overflow-hidden">
              {/* Error */}
              {(modalError || groupError) && (
                <div className="bg-[var(--ax-danger-500)]/10 border-b border-[var(--ax-danger-500)]/30 px-6 py-3 flex items-center gap-3">
                  <AlertCircle className="w-4 h-4 text-[var(--ax-danger-500)] shrink-0" />
                  <p className="text-sm text-[var(--ax-danger-500)]">{modalError || groupError?.response?.data?.message}</p>
                </div>
              )}

              {/* Horizontal split */}
              <div className="flex flex-col md:flex-row flex-1 overflow-y-auto md:overflow-hidden">
                {/* Left: Name, Photo, Description */}
                <div className="flex-none md:flex-1 p-5 space-y-4 overflow-visible md:overflow-y-auto md:scrollbar-none border-b md:border-b-0 border-[var(--ax-border)]">
                  {/* Group name */}
                  <div>
                    <label className="block text-xs font-bold text-[var(--ax-text-secondary)] mb-2 uppercase tracking-wider">
                      Group Name <span className="text-[var(--ax-danger-500)]">*</span>
                    </label>
                    <div className="relative group">
                      <div className="absolute -inset-0.5 ax-gradient-bg rounded-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 blur-[2px]" />
                      <input
                        type="text"
                        value={groupName}
                        onChange={(e) => setGroupName(e.target.value)}
                        placeholder="Enter group name"
                        className="relative w-full px-4 py-2.5 rounded-xl bg-[var(--ax-bg)]/60 border border-[var(--ax-border)] text-sm text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:border-transparent focus:bg-[var(--ax-bg)] transition-all"
                        required
                      />
                    </div>
                  </div>

                  {/* Group photo */}
                  <div>
                    <label className="block text-xs font-bold text-[var(--ax-text-secondary)] mb-2 uppercase tracking-wider">
                      Group Photo{" "}
                      <span className="text-[var(--ax-text-tertiary)] font-normal normal-case tracking-normal">(Optional)</span>
                    </label>
                    <div onDragOver={handleDragOver} onDrop={handleGroupPhotoDrop}>
                      {groupPhotoPreview ? (
                        <div className="relative w-20 h-20 mx-auto">
                          <img src={groupPhotoPreview} alt="Group photo preview" className="w-20 h-20 rounded-2xl object-cover border-2 border-[var(--ax-border-strong)]" />
                          <button type="button" onClick={removeGroupPhoto} className="absolute -top-2 -right-2 w-6 h-6 bg-[var(--ax-danger-500)] rounded-full flex items-center justify-center text-white hover:bg-[var(--ax-danger-500)]/90 transition-colors shadow-lg"><X size={12} /></button>
                          <button type="button" onClick={() => fileInputRef.current?.click()} className="absolute -bottom-2 -right-2 w-6 h-6 bg-[var(--ax-primary-500)] rounded-full flex items-center justify-center text-white hover:bg-[var(--ax-primary-600)] transition-colors shadow-lg"><Camera size={12} /></button>
                        </div>
                      ) : (
                        <button type="button" onClick={() => fileInputRef.current?.click()} className="w-full py-6 rounded-2xl border-2 border-dashed border-[var(--ax-border)] hover:border-[var(--ax-primary-500)]/50 bg-[var(--ax-bg)]/30 hover:bg-[var(--ax-bg)]/50 transition-all flex flex-col items-center gap-2 group">
                          <ImageIcon className="w-7 h-7 text-[var(--ax-text-tertiary)] group-hover:text-[var(--ax-primary-500)] transition-colors" />
                          <span className="text-xs text-[var(--ax-text-secondary)] group-hover:text-[var(--ax-text-primary)] transition-colors">Click or drag image here</span>
                        </button>
                      )}
                      <input type="file" ref={fileInputRef} accept="image/*" onChange={handleGroupPhotoSelect} className="hidden" />
                    </div>
                  </div>

                  {/* Group description */}
                  <div>
                    <label className="block text-xs font-bold text-[var(--ax-text-secondary)] mb-2 uppercase tracking-wider">
                      Group Description{" "}
                      <span className="text-[var(--ax-text-tertiary)] font-normal normal-case tracking-normal">(Optional)</span>
                    </label>
                    <div className="relative group">
                      <div className="absolute -inset-0.5 ax-gradient-bg rounded-xl opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 blur-[2px]" />
                      <input
                        type="text"
                        value={groupDescription}
                        onChange={(e) => setGroupDescription(e.target.value)}
                        placeholder="Enter group description"
                        className="relative w-full px-4 py-2.5 rounded-xl bg-[var(--ax-bg)]/60 border border-[var(--ax-border)] text-sm text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:border-transparent focus:bg-[var(--ax-bg)] transition-all"
                      />
                    </div>
                  </div>
                </div>

                {/* Divider */}
                <div className="w-px bg-[var(--ax-border)] shrink-0 hidden md:block" />

                {/* Right: Connections list */}
                <div className="w-full md:w-72 flex-1 md:flex-none md:shrink-0 p-5 flex flex-col overflow-visible md:overflow-hidden">
                  <div className="shrink-0">
                    <label className="block text-xs font-bold text-[var(--ax-text-secondary)] mb-2.5 uppercase tracking-wider">
                      Select Connections{" "}
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          selectedFriends.length >= 2
                            ? "bg-[var(--ax-success-500)]/20 text-[var(--ax-success-500)]"
                            : "bg-[var(--ax-surface)] text-[var(--ax-text-tertiary)]"
                        }`}
                      >
                        {selectedFriends.length} selected
                      </span>
                    </label>
                    <div className="relative group mb-2.5">
                      <div className="absolute -inset-0.5 ax-gradient-bg rounded-lg opacity-0 group-focus-within:opacity-100 transition-opacity duration-300 blur-[2px]" />
                      <div className="relative flex items-center">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-400)] transition-colors" />
                        <input
                          type="text"
                          placeholder="Search connections..."
                          value={groupSearch}
                          onChange={(e) => setGroupSearch(e.target.value)}
                          className="w-full pl-9 pr-3 py-1.5 rounded-lg bg-[var(--ax-bg)]/60 border border-[var(--ax-border)] text-xs text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:border-transparent focus:bg-[var(--ax-bg)] transition-all"
                        />
                      </div>
                    </div>
                  </div>
                  <div className="flex-1 overflow-visible md:overflow-y-auto md:scrollbar-none space-y-1 pr-1">
                    {friendsLoading ? (
                      <div className="flex items-center justify-center py-8">
                        <Loader className="w-5 h-5 text-[var(--ax-primary-500)] animate-spin" />
                      </div>
                    ) : filteredGroupFriends.length === 0 ? (
                      <div className="py-8 text-center">
                        <Users2 className="w-8 h-8 text-[var(--ax-text-tertiary)] mx-auto mb-2" />
                        <p className="text-[var(--ax-text-secondary)] text-sm">
                          {groupSearch ? "No matches found" : "No connections found"}
                        </p>
                      </div>
                    ) : (
                      filteredGroupFriends.map((friend) => {
                        const isSelected = selectedFriends.includes(friend._id)
                        return (
                          <label
                            key={friend._id}
                            className={`group relative flex items-center gap-3 p-2 rounded-xl cursor-pointer transition-all duration-200 ${
                              isSelected
                                ? "bg-[var(--ax-primary-500)]/10 border border-[var(--ax-primary-500)]/30"
                                : "bg-[var(--ax-surface)]/20 hover:bg-[var(--ax-surface)]/50 border border-transparent"
                            }`}
                          >
                            {/* Gradient left accent on select/hover */}
                            <div className={`absolute left-0 top-1.5 bottom-1.5 w-0.5 ax-gradient-bg rounded-full transition-opacity duration-300 ${
                              isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                            }`} />
                            {/* Avatar with glow */}
                            <div className="relative shrink-0">
                              <div className={`absolute -inset-0.5 bg-gradient-to-br from-[var(--ax-primary-500)]/20 to-[var(--ax-gradient-4)]/20 rounded-full blur-sm transition-opacity duration-300 ${
                                isSelected ? "opacity-100" : "opacity-0 group-hover:opacity-100"
                              }`} />
                              <div className={`relative w-10 h-10 rounded-full overflow-hidden border-2 transition-colors duration-300 ${
                                isSelected
                                  ? "border-[var(--ax-primary-500)]/50"
                                  : "border-[var(--ax-border)] group-hover:border-[var(--ax-primary-500)]/40"
                              }`}>
                                <img
                                  src={friend.profilePhoto || ""}
                                  alt={friend.fullname}
                                  className="w-full h-full object-cover"
                                />
                              </div>
                              {isSelected && (
                                <div className="absolute -top-0.5 -right-0.5 w-5 h-5 bg-[var(--ax-primary-500)] rounded-full flex items-center justify-center border-2 border-[var(--ax-bg-elevated)] shadow-lg shadow-[var(--ax-primary-500)]/40">
                                  <Check className="w-2.5 h-2.5 text-white" />
                                </div>
                              )}
                            </div>
                            {/* Info */}
                            <div className="flex-1 min-w-0 text-left">
                              <p className={`text-sm font-bold truncate transition-colors ${
                                isSelected
                                  ? "text-[var(--ax-primary-400)]"
                                  : "text-[var(--ax-text-primary)] group-hover:text-[var(--ax-primary-400)]"
                              }`}>
                                {friend.fullname}
                              </p>
                              <p className="text-xs text-[var(--ax-text-tertiary)] truncate">@{friend.username}</p>
                            </div>
                            <input
                              type="checkbox"
                              checked={isSelected}
                              onChange={(e) => {
                                if (e.target.checked) setSelectedFriends([...selectedFriends, friend._id])
                                else setSelectedFriends(selectedFriends.filter((id) => id !== friend._id))
                              }}
                              className="sr-only"
                            />
                          </label>
                        )
                      })
                    )}
                  </div>
                  <p className="text-xs text-[var(--ax-text-tertiary)] flex items-center gap-1.5 mt-2.5 shrink-0">
                    <span className="w-1 h-1 rounded-full bg-[var(--ax-text-tertiary)]" />
                    Select at least 2 connections
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="relative border-t border-[var(--ax-border)] px-6 py-4 shrink-0 bg-[var(--ax-bg)]/30">
                <div className="flex items-center justify-end gap-3">
                  <button type="button" onClick={closeGroupModal} className="px-5 py-2.5 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] text-[var(--ax-text-secondary)] hover:bg-gradient-to-br from-[var(--ax-card-from)] via-[var(--ax-card-via)] to-[var(--ax-card-to)] hover:text-[var(--ax-text-primary)] font-semibold transition-all text-sm">
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={groupCreating || !groupName.trim() || selectedFriends.length < 2}
                    className="relative flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold uppercase tracking-wider transition-all duration-300 disabled:opacity-50 disabled:cursor-not-allowed overflow-hidden group/submit border border-[var(--ax-primary-500)]/30 bg-[var(--ax-primary-500)]/10 text-[var(--ax-primary-300)] hover:text-white shadow-lg"
                  >
                    <div className="absolute inset-0 ax-gradient-bg opacity-0 group-hover/submit:opacity-100 transition-opacity duration-300" />
                    <span className="relative z-10 flex items-center gap-2">
                      {groupCreating ? (
                        <><Loader className="w-3.5 sm:w-4 h-3.5 sm:h-4 animate-spin" /> Creating…</>
                      ) : (
                        <><Users2 className="w-4 h-4" /> Create Group</>
                      )}
                    </span>
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  )
}
