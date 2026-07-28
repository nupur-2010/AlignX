import { useState, useEffect, useRef, useCallback, useMemo } from "react";
import {
  Music, ChevronRight, Play, Pause, SkipBack, SkipForward,
  Trash2, ChevronUp, ChevronDown, Search, X, AlertTriangle,
  Clock, Plus, Disc3, Sparkles, Check,
} from "lucide-react";
import { useMusicSocket } from "../hooks/useMusicSocket.js";

const formatCountdown = (seconds) => {
  if (!seconds || seconds <= 0) return "0s";
  return `${Math.ceil(seconds)}s`;
};

export const MusicPanel = ({ socket, boardId, chatId, userId, onClose, embedded, collapsed, highlightSongId, onClearHighlight }) => {
  const {
    musicState, searchResults, isSearching,
    playerReady, searchSongs, addSong, voteSong,
    controlPlayback, seekTo, isOwner, formatTime, playerContainerId,
    queueVideoIds, duplicateError,
  } = useMusicSocket({ socket, boardId, chatId, userId });

  const [searchQuery, setSearchQuery] = useState("");
  const [showSearch, setShowSearch] = useState(false);
  const [now, setNow] = useState(Date.now());
  const [dragging, setDragging] = useState(false);
  const searchTimerRef = useRef(null);
  const searchInputRef = useRef(null);
  const progressRef = useRef(null);
  const queueRef = useRef(null);
  const highlightTimerRef = useRef(null);
  const [highlightedId, setHighlightedId] = useState(null);

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (showSearch && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [showSearch]);

  useEffect(() => {
    if (!dragging) return;
    const handleUp = () => setDragging(false);
    window.addEventListener("mouseup", handleUp);
    return () => window.removeEventListener("mouseup", handleUp);
  }, [dragging]);

  useEffect(() => {
    if (!highlightSongId || !queueRef.current) return;
    setHighlightedId(highlightSongId);
    const el = queueRef.current.querySelector(`[data-song-id="${highlightSongId}"]`);
    if (el) el.scrollIntoView({ behavior: "smooth", block: "center" });
    if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current);
    highlightTimerRef.current = setTimeout(() => {
      setHighlightedId(null);
      if (onClearHighlight) onClearHighlight();
    }, 3000);
    return () => { if (highlightTimerRef.current) clearTimeout(highlightTimerRef.current); };
  }, [highlightSongId]);

  const currentProgress = useMemo(() => {
    if (!musicState?.currentSong) return 0;
    const base = musicState.currentTime || 0;
    if (musicState.isPlaying && musicState.serverTimestamp) {
      return base + (now - musicState.serverTimestamp) / 1000;
    }
    return base;
  }, [musicState, now]);

  const progressPercent = useMemo(() => {
    if (!musicState?.currentSong?.duration) return 0;
    return Math.min((currentProgress / musicState.currentSong.duration) * 100, 100);
  }, [currentProgress, musicState]);

  const currentDisplayTime = useMemo(() => formatTime(currentProgress), [currentProgress, formatTime]);
  const durationDisplay = useMemo(() => formatTime(musicState?.currentSong?.duration), [musicState, formatTime]);

  const handleSearchChange = useCallback((e) => {
    const val = e.target.value;
    setSearchQuery(val);
    if (searchTimerRef.current) clearTimeout(searchTimerRef.current);
    if (val.trim().length >= 2) {
      searchTimerRef.current = setTimeout(() => searchSongs(val), 400);
    }
  }, [searchSongs]);

  const handleAddSong = useCallback((song) => {
    addSong(song);
    setSearchQuery("");
  }, [addSong]);

  const sortedQueue = useMemo(() => {
    if (!musicState?.queue) return [];
    const currentId = musicState.currentSong?._id || musicState.currentSong?.videoId;
    return musicState.queue.filter(s => (s._id || s.videoId) !== currentId);
  }, [musicState]);

  const content = (
    <>

      {musicState?.currentSong ? (
        <div className="shrink-0 px-3 pt-2.5 pb-1.5 border-b border-primary-500/8 space-y-2 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-primary-500/3 to-transparent pointer-events-none" />
          <div className="flex items-center gap-2.5 relative">
            <div className="relative shrink-0">
              <div className="absolute inset-0 rounded-lg bg-gradient-to-br from-primary-500/30 to-primary-400/30 blur-sm animate-pulse" style={{ animationDuration: "3s" }} />
              <img
                src={musicState.currentSong.thumbnail || ""}
                alt=""
                className="w-9 h-9 rounded-lg object-cover shrink-0 ring-1 ring-white/8 relative"
                onError={e => { e.currentTarget.style.display = "none"; }}
              />
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-[12px] font-bold text-[var(--ax-text-primary)] truncate leading-tight drop-shadow-sm">
                {musicState.currentSong.title}
              </p>
              <p className="text-[10px] text-text-tertiary mt-0.5 truncate flex items-center gap-1">
                <Disc3 className="w-2.5 h-2.5 shrink-0" />
                Added by <span className="text-primary-400/80 font-medium">{musicState.currentSong.addedBy?.username || "unknown"}</span>
              </p>
            </div>
            <div className={`shrink-0 flex items-center gap-1 text-[9px] font-bold px-1.5 py-0.5 rounded-lg border transition-all duration-500 ${
              musicState.isPlaying
                ? "bg-success-500/10 text-success-400 border-success-500/20"
                : "bg-warning-500/8 text-warning-400 border-warning-500/15"
            }`}>
              <span className={`w-1.5 h-1.5 rounded-full ${musicState.isPlaying ? "bg-success-400 animate-ping" : "bg-warning-400"}`} style={musicState.isPlaying ? { animationDuration: "1.5s" } : {}} />
              <span>{musicState.isPlaying ? "Playing" : "Paused"}</span>
            </div>
          </div>

          <div className="space-y-0.5 relative">
            <div ref={progressRef}
              className={`w-full h-1 rounded-full ${isOwner ? "cursor-pointer" : ""} bg-surface-hover/80 overflow-hidden relative group`}
              onClick={(e) => {
                if (!isOwner || !musicState?.currentSong?.duration) return;
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                seekTo(pct * musicState.currentSong.duration);
              }}
              onMouseDown={(e) => {
                if (!isOwner || !musicState?.currentSong?.duration) return;
                setDragging(true);
                const rect = e.currentTarget.getBoundingClientRect();
                const pct = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
                seekTo(pct * musicState.currentSong.duration);
              }}
            >
              <div className={`h-full rounded-full ${dragging ? "" : "transition-all duration-300"} relative`}
                style={{
                  width: `${progressPercent}%`,
                  background: "linear-gradient(90deg,var(--ax-primary-500),var(--ax-primary-500),var(--ax-gradient-2))",
                  boxShadow: "0 0 10px color-mix(in oklab, var(--ax-primary-500), transparent 60%), 0 0 20px color-mix(in oklab, var(--ax-primary-500), transparent 85%)",
                }}
              >
                <div className="absolute right-0 top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-lg opacity-0 group-hover:opacity-100 transition-all duration-200 scale-0 group-hover:scale-100"
                  style={{ boxShadow: "0 0 15px color-mix(in oklab, var(--ax-primary-500), transparent 50%)" }} />
              </div>
            </div>
            <div className="flex justify-between text-[9px] font-medium">
              <span className="text-primary-400/70">{currentDisplayTime}</span>
              <span className="text-text-tertiary">{durationDisplay}</span>
            </div>
          </div>

          {isOwner && (
            <div className="flex items-center justify-center gap-1 relative">
              <button onClick={() => controlPlayback("prev")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-text-tertiary hover:text-[var(--ax-text-primary)] hover:bg-surface-hover/70 transition-all duration-200 active:scale-90">
                <SkipBack className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => controlPlayback(musicState.isPlaying ? "pause" : "play")}
                className="w-8 h-8 flex items-center justify-center rounded-xl text-white transition-all duration-200 active:scale-90 relative overflow-hidden group"
                style={{
                  background: "linear-gradient(135deg,var(--ax-primary-500),var(--ax-primary-400))",
                  boxShadow: "0 4px 16px color-mix(in oklab, var(--ax-primary-500), transparent 65%)",
                }}>
                <div className="absolute inset-0 bg-white/0 group-hover:bg-white/10 transition-all duration-200" />
                {musicState.isPlaying ? <Pause className="w-3.5 h-3.5 relative" /> : <Play className="w-3.5 h-3.5 relative ml-0.5" />}
              </button>
              <button onClick={() => controlPlayback("next")}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-text-tertiary hover:text-[var(--ax-text-primary)] hover:bg-surface-hover/70 transition-all duration-200 active:scale-90">
                <SkipForward className="w-3.5 h-3.5" />
              </button>
              <button onClick={() => controlPlayback("remove", musicState?.currentSong?._id || musicState?.currentSong?.videoId)}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-danger-400/50 hover:text-danger-400 hover:bg-danger-500/10 transition-all duration-200 active:scale-90">
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      ) : (
        <div className="shrink-0 px-4 py-5 border-b border-primary-500/8 flex flex-col items-center gap-2 relative overflow-hidden">
          <div className="absolute inset-0 bg-gradient-to-b from-primary-500/3 to-transparent pointer-events-none" />
          <div className="relative w-9 h-9 rounded-xl bg-primary-500/10 flex items-center justify-center ring-1 ring-primary-500/10">
            <Music className="w-4 h-4 text-primary-400/60" />
          </div>
          <p className="text-[11px] text-text-tertiary font-semibold relative">No song playing</p>
          <p className="text-[9px] text-text-tertiary/70 relative">Search and add a song to start</p>
        </div>
      )}

      <div className="flex-1 min-h-0 flex flex-col relative">
        <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-primary-500/[0.02] pointer-events-none" />
        <div className="flex items-center justify-between px-3 py-1 border-b border-primary-500/8 shrink-0 relative">
          <div className="flex items-center gap-2">
            <div className="w-5 h-5 rounded-md bg-primary-500/10 flex items-center justify-center">
              <Clock className="w-3 h-3 text-primary-400" />
            </div>
            <span className="text-[10px] font-bold uppercase tracking-widest text-text-tertiary">Queue</span>
            {sortedQueue.length > 0 && (
              <span className="text-[9px] font-bold text-white bg-gradient-to-r from-primary-500 to-primary-400 px-1.5 py-0.5 rounded-full shadow-lg shadow-primary-500/20">
                {sortedQueue.length}
              </span>
            )}
          </div>
          <button onClick={() => setShowSearch(p => !p)}
            className="w-6 h-6 flex items-center justify-center rounded-lg text-text-tertiary hover:text-primary-400 hover:bg-primary-500/10 transition-all duration-200 active:scale-90">
            <Search className="w-3.5 h-3.5" />
          </button>
        </div>

        {showSearch && (
          <div className="shrink-0 px-3 py-2 border-b border-primary-500/8 relative">
            <div className="relative">
              <input
                ref={searchInputRef}
                value={searchQuery}
                onChange={handleSearchChange}
                placeholder="Search songs..."
                className="w-full bg-bg/80 border border-primary-500/12 focus:border-primary-500/30 text-[var(--ax-text-primary)] text-[12px] rounded-xl px-3 py-1 outline-none placeholder:text-text-tertiary transition-all duration-200 pr-8"
              />
              {searchQuery && (
                <button onClick={() => { setSearchQuery(""); }}
                  className="absolute right-2 top-1/2 -translate-y-1/2 w-4 h-4 flex items-center justify-center rounded text-text-tertiary hover:text-text-secondary transition-colors">
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>

            {isSearching && (
              <div className="py-3 text-center text-[11px] text-text-tertiary flex items-center justify-center gap-2">
                <div className="w-3 h-3 rounded-full border-2 border-primary-500/30 border-t-primary-400 animate-spin" />
                Searching...
              </div>
            )}
            {!isSearching && searchResults.length > 0 && (
              <div className="mt-2 space-y-1 max-h-[180px] overflow-y-auto custom-scrollbar pr-0.5">
                {searchResults.map((r, i) => (
                  <div key={r.videoId || i}
                    className="flex items-center gap-2.5 px-2 py-2 rounded-xl hover:bg-surface-hover/40 transition-all duration-200 group border border-transparent hover:border-primary-500/8">
                    <div className="relative shrink-0">
                      <img src={r.thumbnail} alt=""
                        className="w-10 h-7 rounded-lg object-cover shrink-0 ring-1 ring-white/5"
                        onError={e => { e.currentTarget.style.display = "none"; }} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <p className="text-[11px] text-text-secondary font-medium truncate leading-tight group-hover:text-[var(--ax-text-primary)] transition-colors">{r.title}</p>
                      <p className="text-[9px] text-text-tertiary mt-0.5 flex items-center gap-1">
                        <Clock className="w-2.5 h-2.5" />
                        {formatTime(r.duration)}
                      </p>
                    </div>
                    {queueVideoIds.has(r.videoId) ? (
                      <div className="w-7 h-7 flex items-center justify-center rounded-lg text-success-500/60 shrink-0"
                        title="Already in queue">
                        <Check className="w-3.5 h-3.5" />
                      </div>
                    ) : (
                      <button onClick={() => handleAddSong(r)}
                        className="w-7 h-7 flex items-center justify-center rounded-lg text-text-tertiary opacity-0 group-hover:opacity-100 hover:text-primary-400 hover:bg-primary-500/10 transition-all duration-200 shrink-0 active:scale-90">
                        <Plus className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                ))}
              </div>
            )}
            {!isSearching && searchQuery.trim().length >= 2 && searchResults.length === 0 && (
              <div className="py-3 text-center text-[11px] text-text-tertiary">No results found</div>
            )}
          </div>
        )}

        <div ref={queueRef} className="flex-1 overflow-y-auto px-2 py-2 space-y-1.5 min-h-0 custom-scrollbar relative">
          {sortedQueue.length === 0 && !showSearch && (
            <div className="flex flex-col items-center justify-center h-full text-center px-4">
              <div className="w-10 h-10 rounded-xl bg-surface-hover/50 flex items-center justify-center mb-2 ring-1 ring-border/30">
                <Music className="w-5 h-5 text-text-tertiary" />
              </div>
              <p className="text-[12px] text-text-tertiary font-medium">No songs in queue</p>
              <p className="text-[10px] text-text-tertiary/70 mt-0.5">Search and add songs</p>
            </div>
          )}
          {sortedQueue.map((song) => {
            const isWarning = song.warning || song.score <= 0;
            const removalTimeLeft = song.removalExpiresAt
              ? Math.max(0, Math.ceil((song.removalExpiresAt - Date.now()) / 1000))
              : 0;
            const isMySong = song.addedBy?.userId === userId;
            const hasVoted = song.votes?.some(v => v.userId === userId);
            const canVote = !isMySong && !hasVoted;
            return (
              <div key={song._id || song.videoId} data-song-id={song._id || song.videoId}
                className={`flex items-center gap-2.5 px-0.5 py-0.5 rounded-xl transition-all duration-300 group border ${
                  highlightedId === (song._id || song.videoId)
                    ? "bg-danger-500/15 border-danger-500/40 shadow-[0_0_20px_color-mix(in oklab, var(--ax-danger-500), transparent 85%)]"
                    : isWarning
                    ? "bg-danger-500/5 border-danger-500/15"
                    : "bg-surface-hover/20 border-transparent hover:bg-surface-hover/40 hover:border-primary-500/10"
                }`}>
                <div className={`flex flex-col items-center gap-0.5 w-8 shrink-0 ${canVote ? "" : "pt-1"}`}>
                  {canVote ? (
                    <>
                      <button onClick={() => voteSong(song._id || song.videoId, 1)}
                        className="w-6 h-5 flex items-center justify-center rounded-lg text-text-tertiary hover:text-success-300 hover:bg-success-500/15 transition-all duration-200 active:scale-90 active:bg-success-500/25 group/up relative">
                        <ChevronUp className="w-4 h-4 group-hover/up:-translate-y-[1px] transition-transform" />
                      </button>
                      <span className={`text-[12px] font-extrabold leading-none tabular-nums tracking-tight transition-all duration-300 ${
                        song.score > 0
                          ? "text-success-400 drop-shadow-[0_0_8px_color-mix(in oklab, var(--ax-success-500), transparent 65%)] scale-110"
                          : song.score < 0
                          ? "text-danger-400 drop-shadow-[0_0_8px_color-mix(in oklab, var(--ax-danger-500), transparent 65%)] scale-110"
                          : "text-text-tertiary"
                      }`}>
                        {song.score}
                      </span>
                      <button onClick={() => voteSong(song._id || song.videoId, -1)}
                        className="w-6 h-5 flex items-center justify-center rounded-lg text-text-tertiary hover:text-danger-300 hover:bg-danger-500/15 transition-all duration-200 active:scale-90 active:bg-danger-500/25 group/down relative">
                        <ChevronDown className="w-4 h-4 group-hover/down:translate-y-[1px] transition-transform" />
                      </button>
                    </>
                  ) : (
                    <span className={`text-[12px] font-extrabold leading-none tabular-nums tracking-tight transition-all duration-300 ${
                      song.score > 0
                        ? "text-success-400 drop-shadow-[0_0_8px_color-mix(in oklab, var(--ax-success-500), transparent 65%)]"
                        : song.score < 0
                        ? "text-danger-400 drop-shadow-[0_0_8px_color-mix(in oklab, var(--ax-danger-500), transparent 65%)]"
                        : "text-text-tertiary"
                    }`}>
                      {song.score}
                    </span>
                  )}
                </div>
                <div className="relative shrink-0">
                  <img src={song.thumbnail} alt=""
                    className="w-9 h-9 rounded-lg object-cover shrink-0 ring-1 ring-white/5"
                    onError={e => { e.currentTarget.style.display = "none"; }} />
                  {isWarning && (
                    <div className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-danger-500 flex items-center justify-center animate-pulse shadow-lg shadow-danger-500/30">
                      <AlertTriangle className="w-2.5 h-2.5 text-white" />
                    </div>
                  )}
                </div>
                <div className="flex-1 min-w-0">
                  <p className="text-[12px] font-semibold text-text-secondary truncate leading-tight group-hover:text-[var(--ax-text-primary)] transition-colors">
                    {song.title}
                  </p>
                  <p className="text-[10px] text-text-tertiary truncate flex items-center gap-1 mt-0.5">
                    <span className="w-1 h-1 rounded-full bg-text-tertiary" />
                    Added by <span className="text-primary-400/70 font-medium">{song.addedBy?.username || "unknown"}</span>
                    {isWarning && removalTimeLeft > 0 && (
                      <span className="text-danger-400/90 ml-auto font-semibold tabular-nums flex items-center gap-1">
                        <AlertTriangle className="w-2.5 h-2.5" />
                        {formatCountdown(removalTimeLeft)}
                      </span>
                    )}
                  </p>
                </div>
                {isMySong && (
                  <button onClick={() => controlPlayback("remove", song._id || song.videoId)}
                    className="w-7 h-7 flex items-center justify-center rounded-lg text-text-tertiary hover:text-danger-400 hover:bg-danger-500/10 transition-all duration-200 shrink-0 opacity-0 group-hover:opacity-100 active:scale-90">
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            );
          })}
        </div>

        {!showSearch && sortedQueue.length === 0 && (
          <button onClick={() => setShowSearch(true)}
            className="shrink-0 mx-3 mb-2.5 px-3 py-2 rounded-xl border border-dashed border-border/40 text-[11px] text-text-tertiary hover:text-primary-400 hover:border-primary-500/30 hover:bg-primary-500/5 transition-all duration-200 flex items-center justify-center gap-2 active:scale-[0.98] group">
            <Search className="w-3.5 h-3.5 group-hover:scale-110 transition-transform" /> Add a song
          </button>
        )}
      </div>

      <style>{`
        .custom-scrollbar::-webkit-scrollbar { width: 4px; }
        .custom-scrollbar::-webkit-scrollbar-track { background: transparent; }
        .custom-scrollbar::-webkit-scrollbar-thumb { background: var(--ax-border-strong); border-radius: 999px; }
        .custom-scrollbar::-webkit-scrollbar-thumb:hover { background: var(--ax-text-tertiary); }
      `}</style>
    </>
  );

  const playerContainer = <div id={playerContainerId} style={{ display: "none" }} dangerouslySetInnerHTML={{ __html: '' }} />;

  if (embedded) return <div style={{ display: 'contents' }}>{playerContainer}{content}</div>;

  return (
    <div style={{ display: 'contents' }}>
      {playerContainer}
      {!collapsed && (
        <div
        className="fixed left-2 sm:left-4 top-1/2 -translate-y-1/2 z-[1002] w-[80vw] max-w-[300px] sm:w-[300px] h-[65vh] max-h-[80vh] sm:max-h-[700px] flex flex-col rounded-2xl overflow-hidden transition-all duration-300 border"
        style={{
          background: "var(--ax-surface)",
          borderColor: "var(--ax-border)",
        }}
      >
        <div className="flex items-center justify-center px-4 py-2.5 border-b shrink-0"
          style={{ borderColor: "var(--ax-border)" }}>
          <div className="flex items-center gap-2">
            <Music className="w-3.5 h-3.5 text-primary-400" />
            <span className="text-[11px] font-bold uppercase tracking-[0.15em] text-primary-300">
              Music Lounge
            </span>
          </div>
          {onClose && (
            <button onClick={onClose}
              className="absolute right-3 w-6 h-6 flex items-center justify-center rounded-lg hover:bg-surface-hover/60 transition-all duration-200 active:scale-90">
              <ChevronRight className="w-3.5 h-3.5 text-text-tertiary" />
            </button>
          )}
        </div>
      {content}
    </div>
    )}
    </div>
  );
};
