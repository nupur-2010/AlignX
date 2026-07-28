import { useState } from "react";
import { X, Calendar, Clock, CalendarPlus } from "lucide-react";

const DURATIONS = [15, 30, 45, 60];

export const ScheduleMeetingModal = ({ chatId, socket, onClose, onMeetingScheduled }) => {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [date, setDate] = useState("");
  const [time, setTime] = useState("");
  const [duration, setDuration] = useState(30);
  const [type, setType] = useState("audio");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const minDate = new Date().toISOString().split("T")[0];

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    if (!title.trim()) { setError("Title is required"); return; }
    if (!date || !time) { setError("Date and time are required"); return; }
    const scheduledAt = new Date(`${date}T${time}`);
    if (scheduledAt <= new Date()) { setError("Meeting must be in the future"); return; }
    if (!socket) { setError("Not connected"); return; }
    setLoading(true);
    socket.emit("schedule-meeting", {
      chatId,
      title: title.trim(),
      description: description.trim(),
      scheduledAt: scheduledAt.toISOString(),
      duration,
      type,
    }, (res) => {
      setLoading(false);
      if (res.success) {
        onClose();
        onMeetingScheduled?.();
      } else {
        setError(res.message || "Failed to schedule meeting");
      }
    });
  };

  return (
    <div className="absolute inset-0 z-[200] flex items-center justify-center p-4 bg-[var(--ax-bg)]/80 backdrop-blur-md"
      onClick={onClose}>
      <div className="bg-[var(--ax-bg-elevated)]/95 backdrop-blur-xl border border-[var(--ax-border)] rounded-3xl shadow-2xl max-w-md w-full max-h-[90vh] overflow-hidden"
        onClick={e => e.stopPropagation()}>
        <div className="p-3 border-b border-[var(--ax-border)] flex items-center gap-3">
          <button onClick={onClose} className="p-2 hover:bg-[var(--ax-surface)] rounded-full text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)] transition-colors">
            <X size={20} />
          </button>
          <h2 className="text-lg font-display font-black text-[var(--ax-text-primary)] flex-1 flex items-center gap-2">
            SCHEDULE <span className="ax-gradient-text">MEETING</span>
          </h2>
        </div>

        <form onSubmit={handleSubmit} className="p-5 overflow-y-auto max-h-[80vh] custom-scrollbar space-y-3">
          {error && (
            <div className="bg-[var(--ax-danger-500)]/10 border border-[var(--ax-danger-500)]/30 rounded-xl p-3 text-sm text-[var(--ax-danger-400)]">{error}</div>
          )}

          <div>
            <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Title</label>
            <input type="text" value={title} onChange={e => setTitle(e.target.value)}
              placeholder="Meeting title"
              className="w-full px-4 py-2 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:border-[var(--ax-primary-500)]/50 transition-all" />
          </div>

          <div>
            <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Description (optional)</label>
            <textarea value={description} onChange={e => setDescription(e.target.value)}
              placeholder="Meeting description"
              rows={3}
              className="w-full px-4 py-2 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] text-[var(--ax-text-primary)] placeholder:text-[var(--ax-text-tertiary)] focus:outline-none focus:border-[var(--ax-primary-500)]/50 transition-all resize-none" />
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Date</label>
              <div className="relative">
                <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ax-text-tertiary)] pointer-events-none" />
                <input type="date" value={date} onChange={e => setDate(e.target.value)} min={minDate}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] text-[var(--ax-text-primary)] focus:outline-none focus:border-[var(--ax-primary-500)]/50 transition-all [color-scheme:dark]" />
              </div>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Time</label>
              <div className="relative">
                <Clock className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-[var(--ax-text-tertiary)] pointer-events-none" />
                <input type="time" value={time} onChange={e => setTime(e.target.value)}
                  className="w-full pl-10 pr-4 py-2 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] text-[var(--ax-text-primary)] focus:outline-none focus:border-[var(--ax-primary-500)]/50 transition-all [color-scheme:dark]" />
              </div>
            </div>
          </div>

          <div className="flex gap-3">
            <div className="flex-1">
              <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Duration</label>
              <select value={duration} onChange={e => setDuration(Number(e.target.value))}
                className="w-full px-4 py-2 rounded-xl bg-[var(--ax-bg)]/50 border border-[var(--ax-border)] text-[var(--ax-text-primary)] focus:outline-none focus:border-[var(--ax-primary-500)]/50 transition-all">
                {DURATIONS.map(d => (
                  <option key={d} value={d}>{d} min</option>
                ))}
              </select>
            </div>
            <div className="flex-1">
              <label className="block text-xs font-bold text-[var(--ax-text-tertiary)] mb-2 uppercase tracking-wider">Call Type</label>
              <div className="flex bg-[var(--ax-surface)]/50 border border-[var(--ax-border)] rounded-xl p-1 gap-1">
                <button type="button" onClick={() => setType("audio")}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold transition-all ${type === "audio" ? "bg-[var(--ax-success-500)] text-white shadow-lg shadow-[var(--ax-success-500)]/25" : "text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)]"}`}>
                  Audio
                </button>
                <button type="button" onClick={() => setType("video")}
                  className={`flex-1 px-3 py-2 rounded-lg text-xs font-bold transition-all ${type === "video" ? "bg-[var(--ax-primary-600)] text-white shadow-lg shadow-[var(--ax-primary-600)]/25" : "text-[var(--ax-text-tertiary)] hover:text-[var(--ax-text-primary)]"}`}>
                  Video
                </button>
              </div>
            </div>
          </div>

          <button type="submit" disabled={loading}
            className="w-full py-3 ax-gradient-bg text-white font-bold text-sm rounded-xl hover:opacity-90 transition-opacity disabled:opacity-50 flex items-center justify-center gap-2 shadow-lg shadow-[var(--ax-primary-500)]/25">
            {loading ? (
              <><div className="animate-spin rounded-full h-4 w-4 border-t-2 border-b-2 border-white" /> Scheduling...</>
            ) : (
              <><CalendarPlus className="w-4 h-4" /> Schedule Meeting</>
            )}
          </button>
        </form>
      </div>
    </div>
  );
};
