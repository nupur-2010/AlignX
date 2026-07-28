import { useState, useMemo } from "react";
import { useNavigate } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { useGetUser } from "../hooks/useGetUser.js";
import { useGetChatWithFriend } from "../hooks/useChats.js";
import { getCallHistory, getUpcomingMeetings } from "../lib/api.js";
import {
  Phone,
  PhoneOff,
  PhoneIncoming,
  PhoneOutgoing,
  Video,
  Clock,
  PhoneMissed,
  Check,
  Users,
  Search,
  X,
  AlertCircle,
  CalendarDays,
} from "lucide-react";

const FILTERS = [
  { key: "all", label: "All", icon: Phone },
  { key: "upcoming", label: "Upcoming", icon: CalendarDays },
  { key: "missed", label: "Missed", icon: PhoneMissed },
  { key: "declined", label: "Declined", icon: PhoneOff },
  { key: "answered", label: "Answered", icon: Check },
  { key: "incoming", label: "Incoming", icon: PhoneIncoming },
  { key: "outgoing", label: "Outgoing", icon: PhoneOutgoing },
];

const MeetingItem = ({ call, index, navigate, formatDate, formatDuration, getStatusText, onChatClick }) => {
  const isMissed = call.status === "missed" || call.status === "rejected";

  return (
    <div
      className="meeting-item-animate"
      style={{ animationDelay: `${index * 30}ms` }}
    >
      <div
        onClick={() => {
          if (call.isGroup && call.group?._id) {
            navigate(`/discussion/${call.group._id}`);
          } else if (call.user?._id) {
            onChatClick(call.user._id);
          }
        }}
        className={`w-full px-5 py-4 rounded-2xl border border-[var(--ax-border)] bg-[var(--ax-surface)] transition-all duration-300 cursor-pointer hover:-translate-y-0.5 relative overflow-hidden group`}
      >
        <div className="flex items-center gap-4 relative z-10">
          <div className="relative shrink-0">
            <div
              className={`w-12 h-12 rounded-full flex items-center justify-center ring-2 ring-offset-2 ring-offset-[var(--ax-bg)] ${
                call.isGroup && !call.group?.groupPhoto
                  ? "bg-gradient-to-br from-[var(--ax-primary-500)] to-[var(--ax-primary-600)]"
                  : isMissed
                  ? "bg-gradient-to-br from-[var(--ax-danger-400)] to-[var(--ax-danger-500)]"
                  : "bg-gradient-to-br from-[var(--ax-success-500)] to-[var(--ax-primary-500)]"
              } ${isMissed ? "ring-[var(--ax-danger-500)]/30" : "ring-[var(--ax-success-500)]/30"}`}
            >
              {call.isGroup ? (
                call.group?.groupPhoto ? (
                  <img src={call.group.groupPhoto} className="w-full h-full rounded-full object-cover" alt="" />
                ) : (
                  <Users className="w-5 h-5 text-white" />
                )
              ) : call.user?.profilePhoto ? (
                <img
                  src={call.user.profilePhoto}
                  className="w-full h-full rounded-full object-cover"
                  alt=""
                />
              ) : (
                <span className="text-base font-bold text-white">
                  {call.user?.username?.charAt(0).toUpperCase() || "?"}
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3
                className={`text-sm truncate ${
                  isMissed ? "font-bold text-[var(--ax-text-primary)]" : "font-semibold text-[var(--ax-text-primary)]"
                }`}
              >
                {call.isGroup
                  ? call.group?.groupName || "Group Meeting"
                  : call.user?.username || "Unknown"}
              </h3>
              {call.type === "video" && (
                <span className="px-1.5 py-0.5 rounded-md bg-[var(--ax-primary-500)]/10 text-[var(--ax-primary-500)] text-[9px] font-bold">HD</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-2 mt-1.5">
              <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-bold ${
                isMissed
                  ? "bg-[var(--ax-danger-500)]/10 text-[var(--ax-danger-500)]"
                  : "bg-[var(--ax-success-500)]/10 text-[var(--ax-success-500)]"
              }`}>
                {call.role === "outgoing" ? <PhoneOutgoing className="w-3 h-3" /> : <PhoneIncoming className="w-3 h-3" />}
                {getStatusText(call)}
              </span>
              <span className="text-[11px] text-[var(--ax-text-tertiary)] flex items-center gap-1">
                <CalendarDays className="w-3 h-3" />
                {formatDate(call.startTime)}
              </span>
              {call.duration > 0 && call.status !== "missed" && call.status !== "rejected" && (
                <>
                  <span className="text-[11px] text-[var(--ax-text-tertiary)]">·</span>
                  <span className="text-[11px] text-[var(--ax-text-secondary)] flex items-center gap-1">
                    <Clock className="w-3 h-3" />
                    {formatDuration(call.duration)}
                  </span>
                </>
              )}
            </div>
          </div>

          <div className="shrink-0 text-[var(--ax-text-tertiary)] group-hover:text-[var(--ax-primary-500)] transition-all duration-300 group-hover:translate-x-1">
            {call.type === "video" ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
          </div>
        </div>
      </div>
    </div>
  );
};

const UpcomingMeetingItem = ({ meeting, index, navigate, formatDate, authUserId }) => {
  const chat = meeting.chat || {};
  const scheduler = meeting.scheduledBy || {};
  const isGroup = chat.isGroup;
  let chatName, chatPhoto;
  if (isGroup) {
    chatName = chat.groupName || "Group";
    chatPhoto = chat.groupPhoto;
  } else {
    const other = (chat.participants || []).find(
      p => (p.user?._id || p.user)?.toString() !== authUserId?.toString()
    );
    if (other?.user?.username) {
      chatName = other.user.username;
      chatPhoto = other.user.profilePhoto || null;
    } else if (scheduler._id?.toString() !== authUserId?.toString()) {
      chatName = scheduler.username || "Direct Message";
      chatPhoto = scheduler.profilePhoto || null;
    } else {
      chatName = "Direct Message";
      chatPhoto = null;
    }
  }

  return (
    <div className="meeting-item-animate" style={{ animationDelay: `${index * 30}ms` }}>
      <div
        onClick={() => navigate(`/discussion/${chat._id}`)}
        className="w-full px-5 py-4 rounded-2xl border border-[var(--ax-border)] bg-[var(--ax-surface)] transition-all duration-300 cursor-pointer hover:-translate-y-0.5 relative overflow-hidden group"
      >
        <div className="flex items-center gap-4 relative z-10">
          <div className="relative shrink-0">
            <div className="w-12 h-12 rounded-full flex items-center justify-center ring-2 ring-offset-2 ring-offset-[var(--ax-bg)] ring-[var(--ax-primary-500)]/30 bg-gradient-to-br from-[var(--ax-primary-500)] to-[var(--ax-primary-600)]">
              {chatPhoto ? (
                <img src={chatPhoto} className="w-full h-full rounded-full object-cover" alt="" />
              ) : isGroup ? (
                <Users className="w-5 h-5 text-white" />
              ) : (
                <span className="text-base font-bold text-white">
                  {chatName?.charAt(0).toUpperCase() || "?"}
                </span>
              )}
            </div>
          </div>

          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2">
              <h3 className="text-sm font-bold text-[var(--ax-text-primary)] truncate">{chatName}</h3>
            </div>
            <div className="mt-1.5 space-y-0.5">
              <p className="text-sm font-semibold text-[var(--ax-text-primary)]">{meeting.title}</p>
              <p className="text-[11px] text-[var(--ax-text-tertiary)] italic">
                {meeting.description?.trim() || "No description provided"}
              </p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-1 mt-1">
                <span className="text-[11px] text-[var(--ax-text-secondary)] flex items-center gap-1">
                  <CalendarDays className="w-3 h-3 shrink-0" />
                  Scheduled On: <span className="font-semibold text-[var(--ax-text-primary)]">{formatDate(meeting.scheduledAt)}</span>
                </span>
                <span className="text-[11px] text-[var(--ax-text-secondary)] flex items-center gap-1">
                  {meeting.type === "video" ? <Video className="w-3 h-3 shrink-0" /> : <Phone className="w-3 h-3 shrink-0" />}
                  Meeting Type: <span className="font-semibold uppercase text-[var(--ax-text-primary)]">{meeting.type}</span>
                </span>
                <span className="text-[11px] text-[var(--ax-text-secondary)]">
                  Scheduled By: <span className="font-semibold text-[var(--ax-text-primary)]">@{scheduler.username || "Unknown"}</span>
                </span>
              </div>
            </div>
          </div>

          <div className="shrink-0 text-[var(--ax-text-tertiary)] group-hover:text-[var(--ax-primary-500)] transition-all duration-300 group-hover:translate-x-1">
            <CalendarDays className="w-4 h-4" />
          </div>
        </div>
      </div>
    </div>
  );
};

export const CallsPage = () => {
  const navigate = useNavigate();
  const { authUser } = useGetUser();
  const { mutate: getChatMutation } = useGetChatWithFriend();
  const [activeFilter, setActiveFilter] = useState("all");
  const [searchQuery, setSearchQuery] = useState("");

  const handleOpenChat = (userId) => {
    getChatMutation(userId, {
      onSuccess: (response) => navigate(`/discussion/${response.data._id}`),
      onError: () => alert("Failed to open discussion"),
    });
  };

  const { data, isLoading, error } = useQuery({
    queryKey: ["callHistory"],
    queryFn: getCallHistory,
  });

  const {
    data: upcomingData,
    isLoading: upcomingLoading,
    error: upcomingError,
  } = useQuery({
    queryKey: ["upcomingMeetings"],
    queryFn: getUpcomingMeetings,
    enabled: activeFilter === "upcoming",
  });

  const calls = data?.data || [];
  const upcomingMeetings = upcomingData?.data || [];

  const filteredCalls = useMemo(() => {
    return calls.filter((call) => {
      if (activeFilter === "all") return true;
      if (activeFilter === "missed") return call.status === "missed";
      if (activeFilter === "declined") return call.status === "rejected";
      if (activeFilter === "answered") return call.status === "ended";
      if (activeFilter === "incoming") return call.role === "incoming";
      if (activeFilter === "outgoing") return call.role === "outgoing";
      return true;
    }).filter((call) => {
      if (!searchQuery) return true;
      const name = call.isGroup
        ? call.group?.groupName || ""
        : call.user?.username || "";
      return name.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [calls, activeFilter, searchQuery]);

  const filteredUpcoming = useMemo(() => {
    if (activeFilter !== "upcoming") return [];
    if (!searchQuery) return upcomingMeetings;
    return upcomingMeetings.filter((m) => {
      const chatName = m.chat?.isGroup ? (m.chat?.groupName || "") : (m.scheduledBy?.username || "");
      return m.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
             chatName.toLowerCase().includes(searchQuery.toLowerCase());
    });
  }, [upcomingMeetings, activeFilter, searchQuery]);

  // Updated to always output: "2 June 26, 10:00pm" (using two-digit year '26' style)
  const formatDate = (dateStr) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    
    // Extracts full month name and numeric day: "2 June"
    const day = date.getDate();
    const month = date.toLocaleDateString([], { month: "long" });
    
    // Extracts last 2 digits of the year: "26"
    const year2Digit = date.getFullYear().toString().slice(-2);
    
    // Extracts time elements downcase to produce "10:00pm"
    const timePart = date.toLocaleTimeString([], { 
      hour: "2-digit", 
      minute: "2-digit" 
    }).toUpperCase().replace(/\s+/g, "");

    return `${day} ${month} ${year2Digit}, ${timePart}`;
  };

  // Returns e.g. "Jul 27, 10:35 PM" for upcoming meeting display
  const formatScheduledDate = (dateStr) => {
    if (!dateStr) return "";
    const date = new Date(dateStr);
    const month = date.toLocaleDateString([], { month: "short" });
    const day = date.getDate();
    const timePart = date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
    return `${month} ${day}, ${timePart}`;
  };

  const formatDuration = (seconds) => {
    if (!seconds && seconds !== 0) return "";
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${m}:${String(s).padStart(2, "0")}`;
  };

  const getStatusText = (call) => {
    if (call.status === "missed") return "Missed";
    if (call.status === "rejected") return "Declined";
    if (call.status === "ended") return "Answered";
    return call.status;
  };

  const MeetingSkeleton = () => (
    <div className="w-full px-5 py-4 rounded-2xl border border-[var(--ax-border)] bg-gradient-to-br from-white/[0.08] via-white/[0.06] to-white/[0.08] backdrop-blur-[3px] relative overflow-hidden animate-pulse">
      {/* Subtle internal ambient tint layer to mimic the blob glow mechanics */}
      <div className="absolute top-0 right-0 w-32 h-32 bg-[var(--ax-gradient-1)] opacity-5 blur-2xl pointer-events-none rounded-full" />
      <div className="absolute bottom-0 left-0 w-24 h-24 bg-[var(--ax-gradient-4)] opacity-5 blur-2xl pointer-events-none rounded-full" />

      <div className="relative z-10 flex items-center gap-4">
        <div className="w-12 h-12 rounded-full bg-[var(--ax-surface-hover)]/40 shrink-0" />
        <div className="flex-1 space-y-2.5">
          <div className="h-4 bg-[var(--ax-surface-hover)]/40 rounded-md w-1/3" />
          <div className="h-3 bg-[var(--ax-surface-hover)]/20 rounded-md w-2/3" />
        </div>
      </div>
    </div>
  );

  return (
    <div className="flex flex-col h-full bg-[var(--ax-bg)] text-[var(--ax-text-primary)] w-full overflow-hidden">
      <div className="ax-ambient-bg" />
      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--ax-border-strong); border-radius: 2px; }
        @keyframes fadeInUp {
          from { opacity: 0; transform: translateY(12px) scale(0.97); }
          to { opacity: 1; transform: translateY(0) scale(1); }
        }
        .meeting-item-animate { animation: fadeInUp 0.35s cubic-bezier(0.16, 1, 0.3, 1) both; }
      `}</style>
      <div className="relative z-10 p-4 sm:p-6 lg:p-8">
        <div className="max-w-3xl mx-auto space-y-6">
          <div className="relative group w-fit">
            <h1 className="font-display text-2xl sm:text-3xl font-bold text-[var(--ax-text-primary)] tracking-tight uppercase">
              Meeting{" "}
              <span className="ax-gradient-text">History</span>
            </h1>
            <div className="h-0.5 w-6 bg-linear-to-r from-[var(--ax-primary-500)] to-[var(--ax-primary-600)] rounded-full mt-1.5 transition-all duration-500 group-hover:w-full" />
          </div>

          <div className="relative group">
            <Search className="absolute left-4 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ax-text-tertiary)] group-focus-within:text-[var(--ax-primary-500)] transition-colors duration-200" />
            <input
              type="text"
              placeholder="Search meetings..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full pl-11 pr-10 py-2.5 rounded-2xl bg-[var(--ax-surface)]/30 border border-[var(--ax-border)] focus:border-[var(--ax-primary-500)]/50 text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:bg-[var(--ax-surface)]/50 focus:ring-4 focus:ring-[var(--ax-primary-500)]/5 transition-all duration-300 shadow-inner"
            />
            {searchQuery && (
              <button
                onClick={() => setSearchQuery("")}
                className="absolute right-4 top-1/2 -translate-y-1/2 p-1 hover:bg-[var(--ax-surface-hover)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-colors duration-200"
              >
                <X size={14} />
              </button>
            )}
          </div>

          <div className="grid grid-cols-4 sm:flex items-center gap-1.5 p-1 rounded-2xl bg-[var(--ax-surface)]/30 border border-[var(--ax-border)] w-full sm:w-fit mx-auto">
            {FILTERS.map((f) => {
              const Icon = f.icon;
              const isActive = activeFilter === f.key;
              return (
                <button
                  key={f.key}
                  onClick={() => setActiveFilter(f.key)}
                  className={`flex items-center justify-center gap-1 px-1.5 py-1 sm:px-2 sm:py-1.5 rounded-xl text-[9px] sm:text-[10px] font-semibold tracking-wide uppercase transition-all duration-300 ${
                    isActive
                      ? "bg-[var(--ax-bg-elevated)] text-[var(--ax-primary-500)] shadow-md border border-[var(--ax-border)]"
                      : "text-[var(--ax-text-secondary)] hover:text-[var(--ax-text-primary)] hover:bg-[var(--ax-surface-hover)]/50"
                  }`}
                >
                  <Icon className={`w-2.5 h-2.5 sm:w-3 sm:h-3 ${
                    isActive
                      ? "text-[var(--ax-primary-500)]"
                      : f.key === "missed" || f.key === "declined"
                      ? "text-[var(--ax-danger-500)]"
                      : f.key === "answered"
                      ? "text-[var(--ax-success-500)]"
                      : ""
                  }`} />
                  <span className="truncate">{f.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      <div className="relative z-10 flex-1 overflow-y-auto custom-scrollbar">
        <div className="max-w-3xl mx-auto">
          {activeFilter === "upcoming" ? (
            <>
              {upcomingLoading && (
                <div className="space-y-3 px-5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <MeetingSkeleton key={i} />
                  ))}
                </div>
              )}
              {upcomingError && (
                <div className="bg-[var(--ax-danger-500)]/5 border border-[var(--ax-danger-500)]/10 rounded-2xl p-6 flex items-center gap-4 mx-5">
                  <div className="w-12 h-12 rounded-full bg-[var(--ax-danger-500)]/10 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5 text-[var(--ax-danger-500)]" />
                  </div>
                  <div>
                    <p className="text-[var(--ax-danger-500)] font-semibold text-lg">Error loading upcoming meetings</p>
                    <p className="text-[var(--ax-text-secondary)] text-sm mt-0.5">
                      {upcomingError?.message || "Please try again later"}
                    </p>
                  </div>
                </div>
              )}
              {!upcomingLoading && !upcomingError && filteredUpcoming.length === 0 && (
                <div className="border border-[var(--ax-border)] rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center text-center relative overflow-hidden ax-animate-fade-in-up bg-white/[0.06] backdrop-blur-[1px] h-[60vh] mx-5">
                  <div className="absolute -top-20 -right-20 w-80 h-80 bg-[var(--ax-gradient-1)] opacity-15 blur-[120px] rounded-full pointer-events-none" />
                  <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-[var(--ax-gradient-4)] opacity-10 blur-[100px] rounded-full pointer-events-none" />
                  <div className="relative z-10">
                    <div className="ax-icon-pill mx-auto mb-4">
                      <CalendarDays className="text-[var(--ax-text-tertiary)]" />
                    </div>
                    <h3 className="text-[var(--ax-text-primary)] font-semibold text-lg">
                      {searchQuery ? "No matches found" : "No upcoming meetings"}
                    </h3>
                    <p className="text-[var(--ax-text-secondary)] text-sm mt-1.5 max-w-xs mx-auto">
                      {searchQuery ? "Try a different search term" : "Scheduled meetings across your chats will appear here"}
                    </p>
                  </div>
                </div>
              )}
              {!upcomingLoading && !upcomingError && filteredUpcoming.length > 0 && (
                <div className="py-2 space-y-2 px-5">
                  {filteredUpcoming.map((meeting, idx) => (
                    <UpcomingMeetingItem
                      key={meeting._id || idx}
                      meeting={meeting}
                      index={idx}
                      navigate={navigate}
                      formatDate={formatScheduledDate}
                      authUserId={authUser?._id}
                    />
                  ))}
                </div>
              )}
            </>
          ) : (
            <>
              {isLoading && (
                <div className="space-y-3 px-5">
                  {Array.from({ length: 4 }).map((_, i) => (
                    <MeetingSkeleton key={i} />
                  ))}
                </div>
              )}
              {error && (
                <div className="bg-[var(--ax-danger-500)]/5 border border-[var(--ax-danger-500)]/10 rounded-2xl p-6 flex items-center gap-4 mx-5">
                  <div className="w-12 h-12 rounded-full bg-[var(--ax-danger-500)]/10 flex items-center justify-center shrink-0">
                    <AlertCircle className="w-5 h-5 text-[var(--ax-danger-500)]" />
                  </div>
                  <div>
                    <p className="text-[var(--ax-danger-500)] font-semibold text-lg">Error loading meetings</p>
                    <p className="text-[var(--ax-text-secondary)] text-sm mt-0.5">
                      {error?.message || "Please try again later"}
                    </p>
                  </div>
                </div>
              )}
              {!isLoading && !error && filteredCalls.length === 0 && (
                <div className="border border-[var(--ax-border)] rounded-3xl p-6 sm:p-10 flex flex-col items-center justify-center text-center relative overflow-hidden ax-animate-fade-in-up bg-white/[0.06] backdrop-blur-[1px] h-[60vh] mx-5">
                  <div className="absolute -top-20 -right-20 w-80 h-80 bg-[var(--ax-gradient-1)] opacity-15 blur-[120px] rounded-full pointer-events-none" />
                  <div className="absolute -bottom-20 -left-20 w-64 h-64 bg-[var(--ax-gradient-4)] opacity-10 blur-[100px] rounded-full pointer-events-none" />
                  <div className="relative z-10">
                    <div className="ax-icon-pill mx-auto mb-4">
                      {searchQuery ? (
                        <Search className="text-[var(--ax-text-tertiary)]" />
                      ) : (
                        <Phone className="text-[var(--ax-text-tertiary)]" />
                      )}
                    </div>
                    <h3 className="text-[var(--ax-text-primary)] font-semibold text-lg">
                      {searchQuery ? "No matches found" : "No meetings yet"}
                    </h3>
                    <p className="text-[var(--ax-text-secondary)] text-sm mt-1.5 max-w-xs mx-auto">
                      {searchQuery
                        ? "Try a different search term"
                        : "Your meeting history will appear here"}
                    </p>
                  </div>
                </div>
              )}
              {!isLoading && !error && filteredCalls.length > 0 && (
                <div className="py-2 space-y-2 px-5">
                  {filteredCalls.map((call, idx) => (
                    <MeetingItem
                      key={call.callId || call._id || idx}
                      call={call}
                      index={idx}
                      navigate={navigate}
                      onChatClick={handleOpenChat}
                      formatDate={formatDate}
                      formatDuration={formatDuration}
                      getStatusText={getStatusText}
                    />
                  ))}
                </div>
              )}
            </>
          )}
        </div>
      </div>
    </div>
  );
};