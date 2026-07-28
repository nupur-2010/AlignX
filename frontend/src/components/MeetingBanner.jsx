import { useState, useEffect } from "react";
import { ChevronDown, ChevronUp, Phone, Video, Play, X } from "lucide-react";
import { startMeeting, cancelMeeting } from "../lib/api.js";

export const MeetingBanner = ({ meeting, authUser, onStartCall, onRefresh }) => {
  const [expanded, setExpanded] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [error, setError] = useState("");
  const [confirmCancel, setConfirmCancel] = useState(false);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 10000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => { setError(""); setConfirmCancel(false); }, [meeting._id]);

  if (!meeting) return null;

  const start = new Date(meeting.scheduledAt).getTime();
  const end = start + meeting.duration * 60000;
  const isActive = meeting.status === "scheduled" && now < end;
  const isScheduler =
    meeting.scheduledBy?._id?.toString() === authUser?._id?.toString();
  const canStart = isActive && now >= start && isScheduler;

  if (!isActive) return null;

  const timeStr = new Date(meeting.scheduledAt).toLocaleTimeString([], {
    hour: "2-digit",
    minute: "2-digit",
  });
  const dateStr = new Date(meeting.scheduledAt).toLocaleDateString([], {
    month: "short",
    day: "numeric",
  });

  const diffMs = start - now;
  const totalMins = Math.ceil(diffMs / 60000);
  const totalHours = Math.floor(totalMins / 60);
  const totalDays = Math.floor(totalHours / 24);

  let awayLabel;
  if (totalDays >= 7) {
    awayLabel = "More than a week away";
  } else if (totalDays >= 1) {
    awayLabel = `${totalDays}d ${totalHours % 24}h ${totalMins % 60}m away`;
  } else if (totalHours >= 1) {
    awayLabel = `${totalHours}h ${totalMins % 60}m away`;
  } else {
    awayLabel = `${Math.max(1, totalMins)}min away`;
  }

  const handleStart = async () => {
    setError("");
    try {
      const res = await startMeeting(meeting._id);
      if (res.success) {
        onStartCall?.(res.data.type || meeting.type);
        onRefresh?.();
      }
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to start meeting";
      setError(msg);
    }
  };

  const handleCancel = async () => {
    setError("");
    try {
      const res = await cancelMeeting(meeting._id);
      if (res.success) onRefresh?.();
    } catch (err) {
      const msg = err.response?.data?.message || err.message || "Failed to cancel meeting";
      setError(msg);
    }
  };

  return (
    <div className="border-b border-[var(--ax-border)] bg-[var(--ax-bg-elevated)]/50 backdrop-blur-sm px-3 sm:px-4 py-2 w-full">
      <div className="flex items-center justify-between gap-3">
        <button
          onClick={() => setExpanded(!expanded)}
          className="flex items-center gap-2 text-left min-w-0 flex-1"
        >
          <div className="w-8 h-8 rounded-full bg-[var(--ax-primary-500)]/15 flex items-center justify-center shrink-0">
            {meeting.type === "video" ? (
              <Video className="w-4 h-4 text-[var(--ax-primary-400)]" />
            ) : (
              <Phone className="w-4 h-4 text-[var(--ax-success-500)]" />
            )}
          </div>
          <div className="min-w-0 flex-1">
            <p className="text-sm font-bold text-[var(--ax-text-primary)] truncate">
              {meeting.title}
            </p>
            <p className="text-[10px] font-black tracking-widest uppercase text-[var(--ax-text-tertiary)]">
              {dateStr} · {timeStr} · {meeting.duration}min
              {now < start && (
                <span className="ml-2 text-[var(--ax-warning-500)]">
                  · {awayLabel}
                </span>
              )}
            </p>
          </div>
          {expanded ? (
            <ChevronUp className="w-4 h-4 text-[var(--ax-text-tertiary)] shrink-0" />
          ) : (
            <ChevronDown className="w-4 h-4 text-[var(--ax-text-tertiary)] shrink-0" />
          )}
        </button>

        {canStart && (
          <button
            onClick={handleStart}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--ax-success-500)] hover:bg-[var(--ax-success-500)]/90 text-white text-xs font-bold rounded-lg transition-colors shadow-lg shadow-[var(--ax-success-500)]/25 shrink-0"
          >
            <Play className="w-3.5 h-3.5" /> Start
          </button>
        )}
        {isScheduler && meeting.status === "scheduled" && !confirmCancel && (
          <button
            onClick={() => setConfirmCancel(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 bg-[var(--ax-danger-500)]/10 hover:bg-[var(--ax-danger-500)]/20 text-[var(--ax-danger-500)] text-xs font-bold rounded-lg transition-colors shrink-0"
            title="Cancel meeting"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
        {confirmCancel && (
          <div className="flex items-center gap-2 shrink-0">
            <span className="text-[11px] font-bold text-[var(--ax-text-secondary)] whitespace-nowrap">Cancel meeting?</span>
            <button
              onClick={handleCancel}
              className="px-2.5 py-1 bg-[var(--ax-danger-500)] hover:bg-[var(--ax-danger-500)]/90 text-white text-xs font-bold rounded-lg transition-colors"
            >
              Yes
            </button>
            <button
              onClick={() => setConfirmCancel(false)}
              className="px-2.5 py-1 bg-[var(--ax-surface)] hover:bg-[var(--ax-surface-hover)] text-[var(--ax-text-secondary)] text-xs font-bold rounded-lg transition-colors"
            >
              No
            </button>
          </div>
        )}
      </div>

      {expanded && (
        <div className="mt-2 pl-11 pr-2 space-y-1.5 text-xs text-[var(--ax-text-tertiary)] border-t border-[var(--ax-border)]/50 pt-2">
          <p className="text-[11px] text-[var(--ax-text-secondary)]">
            <span className="text-[var(--ax-text-primary)]">Title:</span> {meeting.title}
          </p>
          <p className="text-[11px] text-[var(--ax-text-secondary)]">
            <span className="text-[var(--ax-text-primary)]">Description:</span> {meeting.description || "No description provided"}
          </p>
          <p className="text-[11px] text-[var(--ax-text-secondary)]">
            <span className="text-[var(--ax-text-primary)]">Scheduled On:</span> {dateStr}, {timeStr}
          </p>
          <p className="text-[11px] text-[var(--ax-text-secondary)] capitalize">
            <span className="text-[var(--ax-text-primary)]">Meeting Type:</span> {meeting.type}
          </p>
          <p className="text-[11px] text-[var(--ax-text-secondary)]">
            <span className="text-[var(--ax-text-primary)]">Scheduled By:</span> @{meeting.scheduledBy?.username || "Unknown"}
          </p>
        </div>
      )}
      {error && (
        <p className="mt-1.5 pl-11 text-[11px] text-[var(--ax-danger-500)] font-semibold">{error}</p>
      )}
    </div>
  );
};