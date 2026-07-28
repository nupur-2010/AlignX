import { useState, useEffect, useRef, useCallback, useMemo } from "react";

const YT_STATES = {
  UNSTARTED: -1, ENDED: 0, PLAYING: 1, PAUSED: 2, BUFFERING: 3, CUED: 5,
};

let ytApiLoaded = false;
let ytLoadCallbacks = [];

const loadYouTubeAPI = () => {
  if (ytApiLoaded) return Promise.resolve();
  if (typeof window.YT === "object" && typeof window.YT.Player === "function") {
    ytApiLoaded = true;
    return Promise.resolve();
  }
  return new Promise((resolve) => {
    ytLoadCallbacks.push(resolve);
    if (!document.getElementById("youtube-iframe-api")) {
      const tag = document.createElement("script");
      tag.id = "youtube-iframe-api";
      tag.src = "https://www.youtube.com/iframe_api";
      const first = document.getElementsByTagName("script")[0];
      first.parentNode.insertBefore(tag, first);
    }
    window.onYouTubeIframeAPIReady = () => {
      ytApiLoaded = true;
      ytLoadCallbacks.forEach(cb => cb());
      ytLoadCallbacks = [];
    };
  });
};

export const useMusicSocket = ({ socket, boardId, chatId, userId }) => {
  const [musicState, setMusicState] = useState(null);
  const [searchResults, setSearchResults] = useState([]);
  const [isSearching, setIsSearching] = useState(false);
  const [playerReady, setPlayerReady] = useState(false);
  const [duplicateError, setDuplicateError] = useState(null);
  const playerRef = useRef(null);
  const stateRef = useRef(null);
  const pendingSyncRef = useRef(null);
  const playerContainerId = useMemo(() => `yt-player-${boardId || "music"}`, [boardId]);

  useEffect(() => { stateRef.current = musicState; }, [musicState]);

  const queueVideoIds = useMemo(() => {
    if (!musicState?.queue) return new Set();
    return new Set(musicState.queue.map(s => s.videoId));
  }, [musicState]);

  const computeActualTime = useCallback((state) => {
    if (!state) return 0;
    const elapsed = state.isPlaying && state.serverTimestamp
      ? (Date.now() - state.serverTimestamp) / 1000
      : 0;
    return Math.max(0, (state.currentTime || 0) + elapsed);
  }, []);

  const syncPlayback = useCallback((player, state) => {
    if (!state?.currentSong) {
      player.stopVideo();
      return;
    }
    const target = computeActualTime(state);
    player.seekTo(target, true);
    if (state.isPlaying) {
      player.playVideo();
    } else {
      player.pauseVideo();
    }
  }, [computeActualTime]);

  useEffect(() => {
    if (!socket || !boardId || !userId) return;

    const handleState = (state) => { setMusicState(state); };
    const handleSearch = ({ results }) => { setSearchResults(results); setIsSearching(false); };
    const handleAddError = ({ videoId }) => {
      setDuplicateError(videoId);
      setTimeout(() => setDuplicateError(null), 2000);
    };
    const handleUserLeft = ({ userId: leftUserId }) => {
      if (leftUserId !== userId) {
        socket.emit("music:get-state", { boardId });
      }
    };

    socket.on("music:state", handleState);
    socket.on("music:search-results", handleSearch);
    socket.on("music:add-error", handleAddError);
    socket.on("board-user-left", handleUserLeft);

    socket.emit("music:get-state", { boardId });

    return () => {
      socket.off("music:state", handleState);
      socket.off("music:search-results", handleSearch);
      socket.off("music:add-error", handleAddError);
      socket.off("board-user-left", handleUserLeft);
    };
  }, [socket, boardId, userId]);

  useEffect(() => {
    if (!boardId) return;
    let destroyed = false;
    loadYouTubeAPI().then(() => {
      if (destroyed) return;
      const el = document.getElementById(playerContainerId);
      if (!el) return;
      if (playerRef.current) { playerRef.current.destroy(); playerRef.current = null; }
      playerRef.current = new window.YT.Player(playerContainerId, {
        height: "0", width: "0",
        playerVars: {
          autoplay: 0, controls: 0, disablekb: 1, fs: 0,
          modestbranding: 1, playsinline: 1, rel: 0,
        },
        events: {
          onReady: () => {
            if (destroyed) return;
            setPlayerReady(true);
          },
          onStateChange: (event) => {
            if (destroyed) return;
            if (event.data === YT_STATES.ENDED) {
              const currentSong = stateRef.current?.currentSong;
              if (currentSong) {
                const isOwner = currentSong.owner?.userId === userId || currentSong.addedBy?.userId === userId;
                if (isOwner) {
                  socket?.emit("music:song-ended", { boardId });
                }
              }
            }
            if (event.data === YT_STATES.CUED) {
              const sync = pendingSyncRef.current;
              if (sync) {
                pendingSyncRef.current = null;
                const player = playerRef.current;
                if (player) {
                  if (sync.isPlaying) {
                    player.playVideo();
                  } else {
                    player.pauseVideo();
                  }
                }
              }
            }
          },
        },
      });
    });
    return () => {
      destroyed = true;
      if (playerRef.current) { playerRef.current.destroy(); playerRef.current = null; }
      setPlayerReady(false);
    };
  }, [boardId, socket, playerContainerId]);

  useEffect(() => {
    if (!playerReady) return;
    const player = playerRef.current;
    if (!player) return;
    if (!musicState?.currentSong) {
      player.stopVideo();
      return;
    }
    const actualTime = computeActualTime(musicState);
    const data = player.getVideoData?.();
    const currentId = data?.video_id;
    if (!currentId || currentId !== musicState.currentSong.videoId) {
      pendingSyncRef.current = musicState;
      player.cueVideoById(musicState.currentSong.videoId, actualTime);
    } else {
      player.seekTo(actualTime, true);
      if (musicState.isPlaying) {
        player.playVideo();
      } else {
        player.pauseVideo();
      }
    }
  }, [musicState, playerReady, computeActualTime]);

  const searchSongs = useCallback((query) => {
    if (!socket || !query?.trim()) return;
    setIsSearching(true);
    setSearchResults([]);
    socket.emit("music:search", { query: query.trim() });
  }, [socket]);

  const addSong = useCallback((song) => {
    if (!socket || !boardId) return;
    if (queueVideoIds.has(song.videoId)) return;
    socket.emit("music:add", { boardId, chatId, song });
    setSearchResults([]);
  }, [socket, boardId, chatId, queueVideoIds]);

  const voteSong = useCallback((songId, vote) => {
    if (!socket || !boardId) return;
    socket.emit("music:vote", { boardId, songId, vote });
  }, [socket, boardId]);

  const controlPlayback = useCallback((action, songId) => {
    if (!socket || !boardId) return;
    const payload = { boardId };
    if (songId) payload.songId = songId;
    socket.emit(`music:${action}`, payload);
  }, [socket, boardId]);

  const seekTo = useCallback((position) => {
    if (!socket || !boardId) return;
    socket.emit("music:seek", { boardId, position });
  }, [socket, boardId]);

  const isOwner = useMemo(() => {
    if (!musicState?.currentSong || !userId) return false;
    return musicState.currentSong.owner.userId === userId || musicState.currentSong.addedBy.userId === userId;
  }, [musicState, userId]);

  const formatTime = useCallback((secs) => {
    if (!secs || secs < 0) return "0:00";
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s.toString().padStart(2, "0")}`;
  }, []);

  return {
    musicState,
    searchResults,
    isSearching,
    playerReady,
    searchSongs,
    addSong,
    voteSong,
    controlPlayback,
    seekTo,
    isOwner,
    formatTime,
    playerContainerId,
    queueVideoIds,
    duplicateError,
  };
};
