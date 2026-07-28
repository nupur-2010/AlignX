import { useState, useEffect, useRef, useMemo, useCallback } from "react";
import { useNavigate } from "react-router-dom";
import { useCall } from "../context/CallContext.jsx";
import { useGetUser } from "../hooks/useGetUser.js";
import { useSocket } from "../hooks/useSocket.js";
import { getFriends } from "../lib/api.js";
import { Track } from "livekit-client";
import {
  Phone,
  PhoneOff,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  X,
  ChevronDown,
  Users,
  Plus,
} from "lucide-react";
import { Avatar } from "./Avatar";

const TOAST_DURATION = 8000;

const ParticipantTile = ({ participant, isLocal, callType, groupParticipantsMuted }) => {
  const videoRef = useRef(null);
  const audioRef = useRef(null);
  const [trackVersion, setTrackVersion] = useState(0);

  const participantName = participant?.name || participant?.identity || "?";
  let profilePhoto = "";
  try {
    if (participant?.metadata) {
      const parsed = JSON.parse(participant.metadata);
      profilePhoto = parsed.profilePhoto || "";
    }
  } catch {}

  useEffect(() => {
    const el = videoRef.current;
    const ael = audioRef.current;

    const videoPub = participant?.getTrackPublication?.(Track.Source.Camera);
    const audioPub = participant?.getTrackPublication?.(Track.Source.Microphone);

    if (videoPub?.videoTrack && el) videoPub.videoTrack.attach(el);
    if (audioPub?.audioTrack && ael && !isLocal) audioPub.audioTrack.attach(ael);

    const onSub = (track) => {
      if (track.kind === "video" && el) track.attach(el);
      if (track.kind === "audio" && ael && !isLocal) track.attach(ael);
      setTrackVersion((v) => v + 1);
    };
    const onUnsub = (track) => {
      if (track.kind === "video" && el) el.srcObject = null;
      if (track.kind === "audio" && ael) ael.srcObject = null;
      setTrackVersion((v) => v + 1);
    };
    const onTrackMuted = (pub) => {
      if (pub?.kind === "audio" || pub?.kind === "video") setTrackVersion((v) => v + 1);
    };
    const onTrackUnmuted = (pub) => {
      if (pub?.kind === "audio" || pub?.kind === "video") setTrackVersion((v) => v + 1);
    };

    participant?.on("trackSubscribed", onSub);
    participant?.on("trackUnsubscribed", onUnsub);
    participant?.on("trackMuted", onTrackMuted);
    participant?.on("trackUnmuted", onTrackUnmuted);

    return () => {
      participant?.off("trackSubscribed", onSub);
      participant?.off("trackUnsubscribed", onUnsub);
      participant?.off("trackMuted", onTrackMuted);
      participant?.off("trackUnmuted", onTrackUnmuted);
      if (el) el.srcObject = null;
      if (ael) { ael.srcObject = null; ael.pause(); }
      videoPub?.videoTrack?.detach();
      audioPub?.audioTrack?.detach();
    };
  }, [participant, trackVersion]);

  const vidPub = participant?.getTrackPublication?.(Track.Source.Camera);
  const audioPub2 = participant?.getTrackPublication?.(Track.Source.Microphone);
  const hasVideo = callType === "video" && !!vidPub?.videoTrack && !vidPub?.isMuted;
  const socketMuted = groupParticipantsMuted?.[participant?.identity]?.muted;
  const isMuted = isLocal
    ? !participant?.isMicrophoneEnabled
    : (socketMuted !== undefined ? socketMuted : (!audioPub2?.audioTrack || !!audioPub2?.isMuted));

  if (hasVideo) {
    return (
      <div className="relative bg-surface overflow-hidden rounded-lg">
        <video ref={videoRef} autoPlay playsInline muted={isLocal} className="w-full h-full object-cover" />
        <audio ref={audioRef} autoPlay muted={isLocal} />
        <div className="absolute bottom-1 left-1 text-xs text-white bg-black/50 px-1.5 py-0.5 rounded flex items-center gap-1">
          {participantName}
          {isMuted && <MicOff className="w-3 h-3 text-danger-400" />}
        </div>
      </div>
    );
  }

  return (
    <div className="relative flex flex-col items-center justify-center bg-surface rounded-lg">
      <audio ref={audioRef} autoPlay muted={isLocal} />
      {profilePhoto ? (
        <img src={profilePhoto} className="w-12 h-12 rounded-full object-cover shadow-lg" alt="" />
      ) : (
        <div className="w-12 h-12 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-lg font-bold text-white">
          {participantName.charAt(0).toUpperCase()}
        </div>
      )}
      <p className="text-[var(--ax-text-primary)] text-xs mt-1 truncate max-w-[80%] flex items-center gap-1">
        {participantName}
        {isMuted && <MicOff className="w-3 h-3 text-danger-400" />}
      </p>
    </div>
  );
};

const CallOverlay = () => {
  const navigate = useNavigate();
  const { authUser } = useGetUser();
  const {
    callId, callState, callType, otherUser, localStream, remoteStream,
    isMuted, isCameraOff, isRemoteCameraOff, isRemoteMuted, isScreenSharing, screenShareStream, remoteScreenShareStream, callDuration,
    overlayPos, incomingCalls, incomingGroupCalls, activeGroupCalls,
    setOverlayPos, acceptCall, rejectCall, endCall,
    toggleMute, toggleCamera, toggleScreenShare, toggleMinimize,
    dismissIncomingCall, dismissGroupCall,
    formatDuration, cleanup, callError,

    groupCallState, groupCallType, groupCallChatId, groupCallCallId, liveKitRoom,
    groupCallParticipants, groupCallDuration,
    groupIsMuted, groupIsCameraOff, groupCallGroupName, groupCallGroupPhoto,
    groupOverlayPos, setGroupOverlayPos,
    startGroupCall, joinGroupCall, leaveGroupCall, endGroupCall,
    acceptGroupCall, declineGroupCall,
    toggleGroupMute, toggleGroupCamera, toggleGroupScreenShare, toggleGroupMinimize,
    toggleGroupScreenShareView, groupScreenSharer, groupScreenShareView,
    cleanupGroupCall, groupParticipantsMuted,
  } = useCall();

  const [collapsedGroupCalls, setCollapsedGroupCalls] = useState(new Set());
  const toggleCollapseGroupCall = (callId) => setCollapsedGroupCalls(prev => {
    const next = new Set(prev);
    if (next.has(callId)) next.delete(callId); else next.add(callId);
    return next;
  });

  const socket = useSocket();
  const addDropdownRef = useRef(null);
  const [showAddDropdown, setShowAddDropdown] = useState(false);
  const [addFriends, setAddFriends] = useState([]);
  const [selectedAddFriends, setSelectedAddFriends] = useState([]);
  const [isAddingParticipants, setIsAddingParticipants] = useState(false);
  const toggleAddDropdown = useCallback(async () => {
    if (showAddDropdown) {
      setShowAddDropdown(false);
      setSelectedAddFriends([]);
      return;
    }
    setSelectedAddFriends([]);
    try {
      const res = await getFriends();
      setAddFriends(res.data || []);
    } catch {
      setAddFriends([]);
    }
    setShowAddDropdown(true);
  }, [showAddDropdown]);

  const toggleAddFriend = (friendId) => {
    setSelectedAddFriends(prev =>
      prev.includes(friendId) ? prev.filter(id => id !== friendId) : [...prev, friendId]
    );
  };

  const friendsNotInCall = useMemo(() => {
    const inCallIds = new Set();
    if (callState === "connected-p2p" && otherUser?._id) inCallIds.add(otherUser._id.toString());
    if (groupCallState === "connected" && groupCallParticipants?.length) {
      groupCallParticipants.forEach(p => {
        const pid = p?.identity || p?.sid || p?.toString();
        if (pid) inCallIds.add(pid.toString());
      });
    }
    if (authUser?._id) inCallIds.add(authUser._id.toString());
    return addFriends.filter(f => !inCallIds.has(f._id.toString()));
  }, [addFriends, callState, otherUser, groupCallState, groupCallParticipants, authUser]);

  const handleAddParticipants = () => {
    if (selectedAddFriends.length === 0 || !socket) return;
    setIsAddingParticipants(true);
    if (callState === "connected-p2p" && callId) {
      socket.emit("call:add-participants", {
        callId,
        participants: selectedAddFriends,
      }, (res) => {
        setIsAddingParticipants(false);
        if (res?.success) {
          setShowAddDropdown(false);
          setSelectedAddFriends([]);
          endCall();
          joinGroupCall(res.chatId, res.callId, res.type, res.groupName, res.groupPhoto, res.liveKitToken);
        } else {
          addToast(res?.message || "Failed to add participants");
        }
      });
    } else if (groupCallState === "connected" && groupCallCallId) {
      socket.emit("group-call:add-participants", {
        callId: groupCallCallId,
        chatId: groupCallChatId,
        participants: selectedAddFriends,
      }, (res) => {
        setIsAddingParticipants(false);
        if (res?.success) {
          setShowAddDropdown(false);
          setSelectedAddFriends([]);
        } else {
          addToast(res?.message || "Failed to add participants");
        }
      });
    } else {
      setIsAddingParticipants(false);
    }
  };

  useEffect(() => {
    if (!showAddDropdown) return;
    const handleClick = (e) => {
      if (addDropdownRef.current && !addDropdownRef.current.contains(e.target)) {
        setShowAddDropdown(false);
        setSelectedAddFriends([]);
      }
    };
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, [showAddDropdown]);

  const overlayRef = useRef(null);
  const groupOverlayRef = useRef(null);
  const [isDragging, setIsDragging] = useState(false);
  const [isResizing, setIsResizing] = useState(false);
  const [isGroupDragging, setIsGroupDragging] = useState(false);
  const [isGroupResizing, setIsGroupResizing] = useState(false);
  const [dragStart, setDragStart] = useState({ x: 0, y: 0, left: 0, top: 0 });
  const [resizeStart, setResizeStart] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const [dialogOverlayPos, setDialogOverlayPos] = useState(() => ({
    x: Math.max(0, (window.innerWidth - 400) / 2),
    y: Math.max(0, (window.innerHeight - 300) / 2),
    w: 400,
    h: 300,
  }));
  const [dialogIsDragging, setDialogIsDragging] = useState(false);
  const [dialogIsResizing, setDialogIsResizing] = useState(false);
  const [dialogDragStart, setDialogDragStart] = useState({ x: 0, y: 0, left: 0, top: 0 });
  const [dialogResizeStart, setDialogResizeStart] = useState({ x: 0, y: 0, w: 0, h: 0 });
  const prevIncomingCountRef = useRef(0);
  const prevGroupIncomingCountRef = useRef(0);
  const prevCallStateRef = useRef(callState);
  const prevGroupCallStateRef = useRef(groupCallState);

  useEffect(() => {
    const incomingJustAppeared = incomingCalls.length > 0 && prevIncomingCountRef.current === 0;
    const groupIncomingJustAppeared = incomingGroupCalls.length > 0 && prevGroupIncomingCountRef.current === 0;
    const outgoingJustStarted = callState === "ringing-outgoing" && prevCallStateRef.current !== "ringing-outgoing";
    const groupOutgoingJustStarted = groupCallState === "ringing-outgoing" && prevGroupCallStateRef.current !== "ringing-outgoing";
    const connectedJustStarted = callState === "connected-p2p" && prevCallStateRef.current !== "connected-p2p";
    const groupConnectedJustStarted = groupCallState === "connected" && prevGroupCallStateRef.current !== "connected";
    prevIncomingCountRef.current = incomingCalls.length;
    prevGroupIncomingCountRef.current = incomingGroupCalls.length;
    prevCallStateRef.current = callState;
    prevGroupCallStateRef.current = groupCallState;
    if (incomingJustAppeared || groupIncomingJustAppeared || outgoingJustStarted || groupOutgoingJustStarted) {
      setDialogOverlayPos({
        x: Math.max(0, (window.innerWidth - 400) / 2),
        y: Math.max(0, (window.innerHeight - 300) / 2),
        w: 400,
        h: 300,
      });
    }
    if (connectedJustStarted) {
      setOverlayPos({
        x: Math.max(0, (window.innerWidth - 400) / 2),
        y: Math.max(0, (window.innerHeight - 300) / 2),
        w: 400,
        h: 300,
      });
    }
    if (groupConnectedJustStarted) {
      setGroupOverlayPos({
        x: Math.max(0, (window.innerWidth - 400) / 2),
        y: Math.max(0, (window.innerHeight - 300) / 2),
        w: 400,
        h: 300,
      });
    }
  }, [incomingCalls.length, incomingGroupCalls.length, callState, groupCallState, setOverlayPos, setGroupOverlayPos]);

  const [toasts, setToasts] = useState([]);

  const addToast = useCallback((message) => {
    const id = Date.now();
    setToasts((prev) => [...prev, { id, message }]);
    setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== id)), TOAST_DURATION);
  }, []);

  useEffect(() => {
    if (callState === "connected-p2p") addToast("Meeting connected");
  }, [callState]);

  useEffect(() => {
    console.log("[OVERLAY] remoteStream changed:", !!remoteStream, "tracks:", remoteStream?.getTracks().length);
  }, [remoteStream]);

  useEffect(() => {
    console.log("[OVERLAY] callState changed to:", callState, "groupCallState:", groupCallState, "incomingCalls:", incomingCalls.length);
  }, [callState, groupCallState, incomingCalls]);

  useEffect(() => {
    if (callError) addToast(callError);
  }, [callError]);

  const handlePointerDown = useCallback((e) => {
    e.preventDefault();
    setIsDragging(true);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      left: overlayPos.x,
      top: overlayPos.y,
    });
  }, [overlayPos]);

  useEffect(() => {
    if (!isDragging) return;
    const handleMove = (e) => {
      setOverlayPos((prev) => ({
        ...prev,
        x: Math.max(0, Math.min(window.innerWidth - 100, dragStart.left + (e.clientX - dragStart.x))),
        y: Math.max(0, Math.min(window.innerHeight - 100, dragStart.top + (e.clientY - dragStart.y))),
      }));
    };
    const handleUp = () => setIsDragging(false);
    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", handleUp);
    return () => {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", handleUp);
    };
  }, [isDragging, dragStart, setOverlayPos]);

  const handleResizeDown = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsResizing(true);
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      w: overlayPos.w,
      h: overlayPos.h,
    });
  }, [overlayPos]);

  useEffect(() => {
    if (!isResizing) return;
    const handleMove = (e) => {
      setOverlayPos((prev) => ({
        ...prev,
        w: Math.max(320, Math.min(900, resizeStart.w + (e.clientX - resizeStart.x))),
        h: Math.max(240, Math.min(600, resizeStart.h + (e.clientY - resizeStart.y))),
      }));
    };
    const handleUp = () => setIsResizing(false);
    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", handleUp);
    return () => {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", handleUp);
    };
  }, [isResizing, resizeStart, setOverlayPos]);

  const handleGroupPointerDown = useCallback((e) => {
    e.preventDefault();
    setIsGroupDragging(true);
    setDragStart({
      x: e.clientX,
      y: e.clientY,
      left: groupOverlayPos.x,
      top: groupOverlayPos.y,
    });
  }, [groupOverlayPos]);

  useEffect(() => {
    if (!isGroupDragging) return;
    const handleMove = (e) => {
      setGroupOverlayPos((prev) => ({
        ...prev,
        x: Math.max(0, Math.min(window.innerWidth - 100, dragStart.left + (e.clientX - dragStart.x))),
        y: Math.max(0, Math.min(window.innerHeight - 100, dragStart.top + (e.clientY - dragStart.y))),
      }));
    };
    const handleUp = () => setIsGroupDragging(false);
    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", handleUp);
    return () => {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", handleUp);
    };
  }, [isGroupDragging, dragStart, setGroupOverlayPos]);

  const handleGroupResizeDown = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setIsGroupResizing(true);
    setResizeStart({
      x: e.clientX,
      y: e.clientY,
      w: groupOverlayPos.w,
      h: groupOverlayPos.h,
    });
  }, [groupOverlayPos]);

  useEffect(() => {
    if (!isGroupResizing) return;
    const handleMove = (e) => {
      setGroupOverlayPos((prev) => ({
        ...prev,
        w: Math.max(400, Math.min(1200, resizeStart.w + (e.clientX - resizeStart.x))),
        h: Math.max(300, Math.min(800, resizeStart.h + (e.clientY - resizeStart.y))),
      }));
    };
    const handleUp = () => setIsGroupResizing(false);
    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", handleUp);
    return () => {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", handleUp);
    };
  }, [isGroupResizing, resizeStart, setGroupOverlayPos]);

  const handleDialogPointerDown = useCallback((e) => {
    e.preventDefault();
    setDialogIsDragging(true);
    setDialogDragStart({
      x: e.clientX,
      y: e.clientY,
      left: dialogOverlayPos.x,
      top: dialogOverlayPos.y,
    });
  }, [dialogOverlayPos]);

  useEffect(() => {
    if (!dialogIsDragging) return;
    const handleMove = (e) => {
      setDialogOverlayPos((prev) => ({
        ...prev,
        x: Math.max(0, Math.min(window.innerWidth - 100, dialogDragStart.left + (e.clientX - dialogDragStart.x))),
        y: Math.max(0, Math.min(window.innerHeight - 100, dialogDragStart.top + (e.clientY - dialogDragStart.y))),
      }));
    };
    const handleUp = () => setDialogIsDragging(false);
    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", handleUp);
    return () => {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", handleUp);
    };
  }, [dialogIsDragging, dialogDragStart, setDialogOverlayPos]);

  const handleDialogResizeDown = useCallback((e) => {
    e.preventDefault();
    e.stopPropagation();
    setDialogIsResizing(true);
    setDialogResizeStart({
      x: e.clientX,
      y: e.clientY,
      w: dialogOverlayPos.w,
      h: dialogOverlayPos.h,
    });
  }, [dialogOverlayPos]);

  useEffect(() => {
    if (!dialogIsResizing) return;
    const handleMove = (e) => {
      setDialogOverlayPos((prev) => ({
        ...prev,
        w: Math.max(320, Math.min(800, dialogResizeStart.w + (e.clientX - dialogResizeStart.x))),
        h: Math.max(300, Math.min(600, dialogResizeStart.h + (e.clientY - dialogResizeStart.y))),
      }));
    };
    const handleUp = () => setDialogIsResizing(false);
    document.addEventListener("pointermove", handleMove);
    document.addEventListener("pointerup", handleUp);
    return () => {
      document.removeEventListener("pointermove", handleMove);
      document.removeEventListener("pointerup", handleUp);
    };
  }, [dialogIsResizing, dialogResizeStart, setDialogOverlayPos]);

  const localVideoRef = useRef(null);
  const remoteVideoRef = useRef(null);

  const setRemoteVideoRef = useCallback((node) => {
    remoteVideoRef.current = node;
    if (node && remoteStream) {
      console.log("[OVERLAY] setRemoteVideoRef: attaching stream, tracks:", remoteStream.getTracks().length);
      node.srcObject = remoteStream;
      node.muted = true;
      node.play().then(() => {
        console.log("[OVERLAY] setRemoteVideoRef: play resolved, unmuting");
        setTimeout(() => { node.muted = false; }, 100);
      }).catch((err) => {
        console.log("[OVERLAY] setRemoteVideoRef: play failed:", err.message);
      });
    }
  }, [remoteStream]);

  const setLocalVideoRef = useCallback((node) => {
    if (node && localStream) {
      console.log("[OVERLAY] setLocalVideoRef: attaching stream");
      node.srcObject = localStream;
      node.play().catch(() => {});
    }
  }, [localStream]);

  const setLocalScreenShareRef = useCallback((node) => {
    if (node) {
      if (screenShareStream) {
        node.srcObject = screenShareStream;
        node.play().catch(() => {});
      } else {
        node.srcObject = null;
      }
    }
  }, [screenShareStream]);

  const setRemoteScreenShareRef = useCallback((node) => {
    if (node) {
      if (remoteScreenShareStream) {
        node.srcObject = remoteScreenShareStream;
        node.play().catch(() => {});
      } else {
        node.srcObject = null;
      }
    }
  }, [remoteScreenShareStream]);

  const [groupScreenVideoEl, setGroupScreenVideoEl] = useState(null);

  useEffect(() => {
    const el = groupScreenVideoEl;
    if (!el || !liveKitRoom || !groupScreenSharer) return;
    let cancelled = false;
    let retryCount = 0;
    let attachedTrack = null;
    const attach = () => {
      if (cancelled) return;
      let pub = null;
      if (groupScreenSharer === liveKitRoom.localParticipant?.identity) {
        pub = liveKitRoom.localParticipant?.getTrackPublication?.(Track.Source.ScreenShare);
      } else {
        for (const [, p] of liveKitRoom.remoteParticipants) {
          if (p.identity === groupScreenSharer) {
            pub = p.getTrackPublication?.(Track.Source.ScreenShare);
            break;
          }
        }
      }
      if (pub?.videoTrack && !cancelled) {
        pub.videoTrack.attach(el);
        el.play().catch(() => {});
        attachedTrack = pub.videoTrack;
      } else if (retryCount < 25) {
        retryCount++;
        setTimeout(attach, 200);
      }
    };
    attach();
    return () => {
      cancelled = true;
      if (attachedTrack) attachedTrack.detach();
    };
  }, [groupScreenVideoEl, groupScreenSharer, liveKitRoom]);

  const activeCallCount = incomingCalls.length + incomingGroupCalls.length + activeGroupCalls.length;

  console.log("[OVERLAY] rendering with callState:", callState, "groupCallState:", groupCallState, "incomingCalls:", incomingCalls.length, "incomingGroupCalls:", incomingGroupCalls.length, "activeGroupCalls:", activeGroupCalls.length, "toasts:", toasts.length);

  if (callState === "idle" && groupCallState === "idle" && activeCallCount === 0 && !toasts.length) return null;

  const renderRemoteVideo = () => {
    if (callType === "audio" || !remoteStream || (callType === "video" && isRemoteCameraOff)) {
      return (
        <div className="w-full h-full flex flex-col items-center justify-center bg-gradient-to-br from-surface via-surface to-bg">
          <div className="relative mb-4">
            <div className="absolute inset-0 rounded-full bg-primary-500/10 animate-ping" style={{ animationDuration: "3s" }} />
            {otherUser?.profilePhoto ? (
              <img src={otherUser.profilePhoto} className="w-24 h-24 rounded-full object-cover shadow-xl ring-2 ring-white/10 relative" alt="" />
            ) : (
              <div className="w-24 h-24 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-4xl font-bold text-white shadow-xl ring-2 ring-white/10 relative">
                {otherUser?.username?.charAt(0).toUpperCase() || "?"}
              </div>
            )}
          </div>
          <div className="flex items-center gap-2">
            <p className="text-[var(--ax-text-primary)] text-lg font-semibold drop-shadow-lg">{otherUser?.username || "Connecting..."}</p>
            {isRemoteMuted && <MicOff className="w-4 h-4 text-danger-400" />}
          </div>
          <p className="text-text-tertiary text-sm mt-1 font-mono tabular-nums">{formatDuration(callDuration)}</p>
          {remoteStream && (
            <video ref={setRemoteVideoRef} autoPlay playsInline className="hidden" />
          )}
        </div>
      );
    }
    return (
      <div className="w-full h-full relative bg-gradient-to-br from-surface to-bg">
        <video
          ref={setRemoteVideoRef}
          autoPlay
          playsInline
          className="w-full h-full object-cover"
        />
        {isRemoteMuted && (
          <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-md rounded-full p-2 border border-white/10">
            <MicOff className="w-3.5 h-3.5 text-danger-400" />
          </div>
        )}
      </div>
    );
  };

  const renderControls = () => (
    <div className="flex items-center justify-center gap-4 px-4 py-3 bg-bg/70 backdrop-blur-xl border-t border-white/5">
      <button
        onClick={toggleMute}
        className={`p-3 rounded-xl transition-all flex flex-col items-center gap-0.5 ${
          isMuted
            ? "bg-danger-500/15 text-danger-400 hover:bg-danger-500/25"
            : "bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white"
        }`}
        title={isMuted ? "Unmute" : "Mute"}
      >
        {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
        <span className="text-[9px] font-medium">{isMuted ? "Unmute" : "Mute"}</span>
      </button>
      {callType === "video" && <button
        onClick={toggleCamera}
        className={`p-3 rounded-xl transition-all flex flex-col items-center gap-0.5 ${
          isCameraOff
            ? "bg-danger-500/15 text-danger-400 hover:bg-danger-500/25"
            : "bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white"
        }`}
        title={isCameraOff ? "Turn on camera" : "Turn off camera"}
      >
        {isCameraOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
        <span className="text-[9px] font-medium">{isCameraOff ? "On" : "Off"}</span>
      </button>}
      <button
        onClick={toggleScreenShare}
        disabled={!!remoteScreenShareStream}
        className={`p-3 rounded-xl transition-all flex flex-col items-center gap-0.5 ${
          isScreenSharing
            ? "bg-primary-500/15 text-primary-400 hover:bg-primary-500/25"
            : "bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white"
        } ${!!remoteScreenShareStream ? "opacity-30 cursor-not-allowed" : ""}`}
        title={remoteScreenShareStream ? `${otherUser?.username} is sharing screen` : isScreenSharing ? "Stop sharing" : "Share screen"}
      >
        {isScreenSharing ? <MonitorOff className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
        <span className="text-[9px] font-medium">{isScreenSharing ? "Stop" : "Share"}</span>
      </button>
      <div className="relative">
        <button
          onClick={toggleAddDropdown}
          className="p-3 rounded-xl bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white transition-all flex flex-col items-center gap-0.5"
          title="Add participants"
        >
          <Plus className="w-4 h-4" />
          <span className="text-[9px] font-medium">Add</span>
        </button>
        {showAddDropdown && (
          <div ref={addDropdownRef} className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-60 bg-[var(--ax-bg)] border border-[var(--ax-border)] rounded-2xl shadow-2xl p-3 z-[10000] max-h-80 overflow-y-auto">
            <p className="text-xs font-semibold text-[var(--ax-text-primary)] mb-2">Add to call</p>
            {friendsNotInCall.length === 0 ? (
              <p className="text-xs text-[var(--ax-text-tertiary)] py-2 text-center">No friends to add</p>
            ) : (
              friendsNotInCall.map(f => (
                <label key={f._id} className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[var(--ax-surface-hover)] cursor-pointer">
                  <input type="checkbox" checked={selectedAddFriends.includes(f._id)} onChange={() => toggleAddFriend(f._id)} className="accent-[var(--ax-primary-500)]" />
                  <Avatar size="xs" src={f.profilePhoto} name={f.username} />
                  <span className="text-sm text-[var(--ax-text-primary)] truncate">{f.username}</span>
                </label>
              ))
            )}
            <button
              onClick={handleAddParticipants}
              disabled={selectedAddFriends.length === 0 || isAddingParticipants}
              className="w-full mt-2 py-1.5 rounded-xl bg-[var(--ax-primary-500)] text-white text-sm font-semibold disabled:opacity-50 hover:bg-[var(--ax-primary-600)] transition-all"
            >
              {isAddingParticipants ? "Adding..." : `Add (${selectedAddFriends.length})`}
            </button>
          </div>
        )}
      </div>
      <button
        onClick={toggleMinimize}
        className="p-3 rounded-xl bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white transition-all flex flex-col items-center gap-0.5"
        title="Minimize"
      >
        <ChevronDown className="w-4 h-4" />
        <span className="text-[9px] font-medium">Hide</span>
      </button>
      <button
        onClick={endCall}
        className="p-3.5 rounded-xl bg-danger-500 text-white hover:bg-danger-500/90 transition-all shadow-lg shadow-danger-500/30 flex flex-col items-center gap-0.5 hover:scale-105 active:scale-95"
        title="End meeting"
      >
        <PhoneOff className="w-4 h-4" />
        <span className="text-[9px] font-medium">End</span>
      </button>
    </div>
  );
 
  const renderIncomingDialog = () => (
    <div
      className="fixed z-[9999] rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-gradient-to-br from-surface to-bg"
      style={{
        left: dialogOverlayPos.x,
        top: dialogOverlayPos.y,
        width: dialogOverlayPos.w,
        height: dialogOverlayPos.h,
      }}
    >
      <div
        className="absolute inset-x-0 top-0 z-10"
        style={{ height: "28px", cursor: dialogIsDragging ? "grabbing" : "grab" }}
        onPointerDown={handleDialogPointerDown}
      >
        <div className="w-full h-full flex items-center justify-center">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>
      </div>
      <div className="w-full h-full flex flex-col items-center justify-center p-8">
        <div className="flex flex-col items-center">
          {incomingCalls[0]?.profilePhoto ? (
            <img src={incomingCalls[0].profilePhoto} className="w-20 h-20 rounded-full object-cover mb-4 shadow-xl ring-2 ring-white/10 animate-pulse" alt="" />
          ) : (
            <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-3xl font-bold text-white mb-4 shadow-xl ring-2 ring-white/10 animate-pulse">
              {incomingCalls[0]?.username?.charAt(0).toUpperCase() || "?"}
            </div>
          )}
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
            <h3 className="text-xl font-bold text-[var(--ax-text-primary)]">{incomingCalls[0]?.username || "Incoming Meeting"}</h3>
          </div>
          <p className="text-text-tertiary text-sm mb-6">
            Incoming {incomingCalls[0]?.type === "video" ? "video" : "voice"} meeting{activeCallCount > 1 ? ` (+${activeCallCount - 1} more)` : ""}
          </p>
          {activeCallCount > 1 && (
            <div className="w-full mb-4 space-y-2">
              {incomingCalls.slice(1).map((c) => (
                <div key={c.callId} className="flex items-center justify-between bg-white/5 rounded-xl px-3 py-2 border border-white/5">
                  <span className="text-sm text-text-secondary">{c.username} is inviting...</span>
                  <button
                    onClick={() => dismissIncomingCall(c.callId)}
                    className="p-1.5 rounded-full bg-danger-500/20 text-danger-400 hover:bg-danger-500/30"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              ))}
              {activeGroupCalls.map((c) => (
                <div key={c.callId} className="flex items-center justify-between bg-white/5 rounded-xl px-3 py-2 border border-white/5">
                  <div className="flex items-center gap-2">
                    <Users className="w-3.5 h-3.5 text-primary-400" />
                    <span className="text-sm text-text-secondary">Group meeting ongoing</span>
                  </div>
                  <button
                    onClick={() => {
                      joinGroupCall(c.chatId, c.callId, c.type || "video", c.groupName, c.groupPhoto);
                    }}
                    className="px-3 py-1 text-xs font-bold bg-primary-600 text-white rounded-lg hover:bg-primary-500"
                  >
                    Join
                  </button>
                </div>
              ))}
            </div>
          )}
          <div className="flex gap-4">
            <button
              onClick={() => rejectCall()}
              className="px-6 py-3 rounded-2xl bg-danger-500/15 text-danger-400 font-bold text-sm hover:bg-danger-500/25 transition-all flex items-center gap-2"
            >
              <PhoneOff className="w-4 h-4" /> Decline
            </button>
            <button
              onClick={acceptCall}
              className="px-6 py-3 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg hover:scale-105 active:scale-95 bg-success-500 text-white hover:bg-success-500 shadow-success-500/30"
            >
              {incomingCalls[0]?.type === "video" ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
              Accept
            </button>
          </div>
        </div>
      </div>
      <div
        className="absolute bottom-0 right-0 z-20"
        style={{ width: "20px", height: "20px", cursor: "nwse-resize" }}
        onPointerDown={handleDialogResizeDown}
      >
        <div className="absolute bottom-0.5 right-0.5 w-0 h-0 border-b-[14px] border-r-[14px] border-b-white/20 border-r-transparent hover:border-b-white/40 transition-colors" />
      </div>
    </div>
  );

  const renderGroupIncomingDialog = () => {
    const groupCall = incomingGroupCalls[0];
    if (!groupCall) return null;
    return (
      <div
        className="fixed z-[9999] rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-gradient-to-br from-surface to-bg"
        style={{
          left: dialogOverlayPos.x,
          top: dialogOverlayPos.y,
          width: dialogOverlayPos.w,
          height: dialogOverlayPos.h,
        }}
      >
        <div
          className="absolute inset-x-0 top-0 z-10"
          style={{ height: "28px", cursor: dialogIsDragging ? "grabbing" : "grab" }}
          onPointerDown={handleDialogPointerDown}
        >
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>
        </div>
        <div className="w-full h-full flex flex-col items-center justify-center p-8">
          <div className="flex flex-col items-center">
            {groupCall.groupPhoto ? (
              <img src={groupCall.groupPhoto} className="w-20 h-20 rounded-full object-cover mb-4 shadow-xl ring-2 ring-white/10 animate-pulse" alt="" />
            ) : (
              <div className="w-20 h-20 rounded-full ax-gradient-bg flex items-center justify-center text-3xl font-bold text-white mb-4 shadow-xl ring-2 ring-white/10 animate-pulse">
                {groupCall.groupName?.charAt(0).toUpperCase() || (groupCall.username || "G").charAt(0).toUpperCase()}
              </div>
            )}
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
              <h3 className="text-xl font-bold text-[var(--ax-text-primary)]">{groupCall.type === "video" ? "Incoming video meeting" : "Incoming voice meeting"}</h3>
            </div>
            <p className="text-text-tertiary text-sm mb-2">
              {groupCall.groupName || groupCall.username || "Group"}
            </p>
            <p className="text-text-tertiary text-xs mb-6">
              by {groupCall.username || "Someone"}
            </p>
            <div className="flex gap-4">
              <button
                onClick={() => declineGroupCall(groupCall.callId)}
                className="px-6 py-3 rounded-2xl bg-danger-500/15 text-danger-400 font-bold text-sm hover:bg-danger-500/25 transition-all flex items-center gap-2"
              >
                <PhoneOff className="w-4 h-4" /> Decline
              </button>
              <button
                onClick={() => acceptGroupCall(groupCall.chatId, groupCall.callId, groupCall.type, groupCall.groupName, groupCall.groupPhoto, groupCall.liveKitToken)}
                className="px-6 py-3 rounded-2xl font-bold text-sm transition-all flex items-center gap-2 shadow-lg hover:scale-105 active:scale-95 bg-success-500 text-white hover:bg-success-500 shadow-success-500/30"
              >
                {groupCall.type === "video" ? <Video className="w-4 h-4" /> : <Phone className="w-4 h-4" />}
                Accept
              </button>
            </div>
          </div>
        </div>
        <div
          className="absolute bottom-0 right-0 z-20"
          style={{ width: "20px", height: "20px", cursor: "nwse-resize" }}
          onPointerDown={handleDialogResizeDown}
        >
          <div className="absolute bottom-0.5 right-0.5 w-0 h-0 border-b-[14px] border-r-[14px] border-b-white/20 border-r-transparent hover:border-b-white/40 transition-colors" />
        </div>
      </div>
    );
  };

  const renderGroupOutgoingDialog = () => (
    <div
      className="fixed z-[9999] rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-gradient-to-br from-surface to-bg"
      style={{
        left: dialogOverlayPos.x,
        top: dialogOverlayPos.y,
        width: dialogOverlayPos.w,
        height: dialogOverlayPos.h,
      }}
    >
      <div
        className="absolute inset-x-0 top-0 z-10"
        style={{ height: "28px", cursor: dialogIsDragging ? "grabbing" : "grab" }}
        onPointerDown={handleDialogPointerDown}
      >
        <div className="w-full h-full flex items-center justify-center">
          <div className="w-10 h-1 rounded-full bg-white/20" />
        </div>
      </div>
      <div className="w-full h-full flex flex-col items-center justify-center p-8">
        <div className="flex flex-col items-center">
          {groupCallGroupPhoto ? (
            <img src={groupCallGroupPhoto} className="w-20 h-20 rounded-full object-cover mb-4 shadow-xl ring-2 ring-white/10 animate-pulse" alt="" />
          ) : (
            <div className="w-20 h-20 rounded-full ax-gradient-bg flex items-center justify-center text-3xl font-bold text-white mb-4 shadow-xl ring-2 ring-white/10 animate-pulse">
              <Users className="w-10 h-10" />
            </div>
          )}
          <div className="flex items-center gap-2 mb-1">
            <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
            <h3 className="text-xl font-bold text-[var(--ax-text-primary)]">Connecting...</h3>
          </div>
          <p className="text-text-tertiary text-lg mb-6">{groupCallGroupName || (groupCallType === "video" ? "Group video meeting" : "Group voice meeting")}</p>
          <button
            onClick={endGroupCall}
            className="px-6 py-3 rounded-2xl bg-danger-500 text-white font-bold text-sm hover:bg-danger-500/90 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-danger-500/30"
          >
            <PhoneOff className="w-4 h-4" /> Cancel
          </button>
        </div>
      </div>
      <div
        className="absolute bottom-0 right-0 z-20"
        style={{ width: "20px", height: "20px", cursor: "nwse-resize" }}
        onPointerDown={handleDialogResizeDown}
      >
        <div className="absolute bottom-0.5 right-0.5 w-0 h-0 border-b-[14px] border-r-[14px] border-b-white/20 border-r-transparent hover:border-b-white/40 transition-colors" />
      </div>
    </div>
  );

  const renderGroupCallNotifications = () => {
    if (!activeGroupCalls.length) return null;
    return (
      <div className="fixed bottom-20 right-4 z-[9998] space-y-2">
        {activeGroupCalls.map((c) => {
          const collapsed = collapsedGroupCalls.has(c.callId);
          return collapsed ? (
            <div
              key={c.callId}
              className="w-10 h-10 rounded-full overflow-hidden cursor-pointer shadow-[0_0_0_2px_color-mix(in_oklab,_var(--ax-gradient-4),_transparent_40%)] hover:shadow-[0_0_0_3px_color-mix(in_oklab,_var(--ax-gradient-4),_transparent_20%)] transition-shadow"
              onClick={() => toggleCollapseGroupCall(c.callId)}
              title={c.groupName || "Group"}
            >
              {c.groupPhoto ? (
                <img src={c.groupPhoto} className="w-full h-full object-cover" alt="" />
              ) : (
                <div className="w-full h-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center">
                  <Users className="w-5 h-5 text-white" />
                </div>
              )}
            </div>
          ) : (
            <div
              key={c.callId}
              className="bg-surface border border-primary-700 rounded-2xl px-4 py-3 shadow-2xl flex items-center gap-3 min-w-[240px]"
            >
              {c.groupPhoto ? (
                <img src={c.groupPhoto} className="w-8 h-8 rounded-full object-cover" alt="" />
              ) : (
                <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center">
                  <Users className="w-4 h-4 text-white" />
                </div>
              )}
              <div className="flex-1 min-w-0">
              <p className="text-[var(--ax-text-primary)] text-sm font-semibold truncate">
                {c.groupName || "Group"} — {c.type === "video" ? "Video call active" : "Voice call active"}
              </p>
              </div>
              <button
                onClick={() => toggleCollapseGroupCall(c.callId)}
                className="px-2 py-1 text-xs text-text-secondary hover:text-white"
                title="Collapse"
              >
                ▼
              </button>
              <button
                onClick={() => {
                  joinGroupCall(c.chatId, c.callId, c.type || "video", c.groupName, c.groupPhoto);
                }}
                className="px-3 py-1.5 text-xs font-bold bg-primary-600 text-white rounded-lg hover:bg-primary-500"
              >
                Join
              </button>
            </div>
          );
        })}
      </div>
    );
  };

  const renderMinimized = () => (
    <div
      className="fixed bottom-4 right-4 z-[9999] cursor-pointer select-none"
      onClick={toggleMinimize}
      style={{ touchAction: "none" }}
    >
      <div className="bg-surface/90 backdrop-blur-xl border border-white/10 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 hover:bg-surface-hover/90 hover:scale-105 transition-all">
        <div className={`w-2.5 h-2.5 rounded-full animate-pulse ${isMuted ? "bg-danger-500 shadow-lg shadow-danger-500/50" : "bg-success-500 shadow-lg shadow-success-500/50"}`} />
        <span className="text-[var(--ax-text-primary)] text-sm font-semibold">
          {otherUser?.username || "Meeting"}
        </span>
        <span className="text-text-tertiary text-xs font-mono tabular-nums">{formatDuration(callDuration)}</span>
        {isMuted && <MicOff className="w-3.5 h-3.5 text-danger-400" />}
      </div>
    </div>
  );

  const renderMinimizedGroupCall = () => (
    <div
      className="fixed bottom-4 right-4 z-[9999] cursor-pointer select-none"
      onClick={toggleGroupMinimize}
      style={{ touchAction: "none" }}
    >
      <div className="bg-surface/90 backdrop-blur-xl border border-white/10 rounded-2xl px-4 py-2.5 shadow-2xl flex items-center gap-3 hover:bg-surface-hover/90 hover:scale-105 transition-all">
        <div className={`w-2.5 h-2.5 rounded-full animate-pulse ${groupIsMuted ? "bg-danger-500 shadow-lg shadow-danger-500/50" : "bg-success-500 shadow-lg shadow-success-500/50"}`} />
        <span className="text-[var(--ax-text-primary)] text-sm font-semibold">
          {groupCallGroupName || "Group Call"} ({groupCallParticipants.length})
        </span>
        <span className="text-text-tertiary text-xs font-mono tabular-nums">{formatDuration(groupCallDuration)}</span>
      </div>
    </div>
  );

  const renderGroupCallGrid = () => {
    if (!liveKitRoom) return (
      <div className="flex-1 flex items-center justify-center">
        <div className="w-5 h-5 border-2 border-primary-500 border-t-transparent rounded-full animate-spin" />
      </div>
    );

    const participants = [];
    if (liveKitRoom.localParticipant) {
      participants.push(
        <ParticipantTile
          key={liveKitRoom.localParticipant.identity}
          participant={liveKitRoom.localParticipant}
          isLocal
          callType={groupCallType}
          groupParticipantsMuted={groupParticipantsMuted}
        />
      );
    }
    liveKitRoom.remoteParticipants.forEach((p) => {
      participants.push(
        <ParticipantTile
          key={p.identity}
          participant={p}
          isLocal={false}
          callType={groupCallType}
          groupParticipantsMuted={groupParticipantsMuted}
        />
      );
    });

    if (groupScreenSharer && groupScreenShareView) {
      const isLocalSharer = groupScreenSharer === liveKitRoom.localParticipant?.identity;
      let sharerDisplayName = isLocalSharer ? "You" : groupScreenSharer;
      if (!isLocalSharer) {
        for (const [, p] of liveKitRoom.remoteParticipants) {
          if (p.identity === groupScreenSharer) {
            sharerDisplayName = p.name || groupScreenSharer;
            break;
          }
        }
      }
      return (
        <div className="flex-1 relative bg-surface m-1 rounded-lg overflow-hidden">
          <video ref={setGroupScreenVideoEl} autoPlay playsInline className="w-full h-full object-contain" />
          <div className="absolute top-14 left-2 bg-black/70 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-xs text-white flex items-center gap-1.5 border border-white/10">
            <Monitor className="w-3.5 h-3.5" />
            {isLocalSharer ? "Sharing your screen" : `${sharerDisplayName} is sharing screen`}
          </div>
          <div className="hidden" aria-hidden="true">{participants}</div>
        </div>
      );
    }

    const count = participants.length;
    const cols = count <= 1 ? 1 : count <= 2 ? 2 : count <= 4 ? 2 : count <= 6 ? 3 : 4;
    const rows = Math.ceil(count / cols);

    return (
      <div
        className="flex-1 grid gap-1 p-1"
        style={{
          gridTemplateColumns: `repeat(${cols}, 1fr)`,
          gridTemplateRows: `repeat(${rows}, 1fr)`,
        }}
      >
        {participants}
      </div>
    );
  };

  const renderGroupCallOverlay = () => (
    <>
      <div
        ref={groupOverlayRef}
        className="fixed z-[9999] rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-bg"
        style={{
          left: groupOverlayPos.x,
          top: groupOverlayPos.y,
          width: groupOverlayPos.w,
          height: groupOverlayPos.h,
        }}
      >
        <div
          className="absolute inset-x-0 top-0 z-20"
          style={{ height: "28px", cursor: isGroupDragging ? "grabbing" : "grab" }}
          onPointerDown={handleGroupPointerDown}
        >
          <div className="w-full h-full flex items-center justify-center">
            <div className="w-10 h-1 rounded-full bg-white/20" />
          </div>
        </div>
        <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/60 to-transparent px-3 py-2 flex items-center justify-between pointer-events-none"
             style={{ paddingTop: "30px" }}>
          <div className="flex items-center gap-2">
            {groupCallType === "video" ? (
              <Video className="w-3.5 h-3.5 text-primary-400" />
            ) : (
              <Phone className="w-3.5 h-3.5 text-success-400" />
            )}
            <span className="text-white text-xs font-semibold drop-shadow-lg">{groupCallGroupName || "Group Call"} ({groupCallParticipants.length})</span>
          </div>
          <span className="text-white/80 text-[11px] font-mono font-medium drop-shadow-lg">{formatDuration(groupCallDuration)}</span>
        </div>
        <div className="w-full h-full flex flex-col">
          <div className="flex-1 relative flex flex-col overflow-hidden">
            {renderGroupCallGrid()}
          </div>
          <div className="flex items-center justify-center gap-4 px-4 py-3 bg-bg/70 backdrop-blur-xl border-t border-white/5">
            <button
              onClick={toggleGroupMute}
              className={`p-3 rounded-xl transition-all flex flex-col items-center gap-0.5 ${
                groupIsMuted
                  ? "bg-danger-500/15 text-danger-400 hover:bg-danger-500/25"
                  : "bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white"
              }`}
              title={groupIsMuted ? "Unmute" : "Mute"}
            >
              {groupIsMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span className="text-[9px] font-medium">{groupIsMuted ? "Unmute" : "Mute"}</span>
            </button>
            {groupCallType === "video" && <button
              onClick={toggleGroupCamera}
              className={`p-3 rounded-xl transition-all flex flex-col items-center gap-0.5 ${
                groupIsCameraOff
                  ? "bg-danger-500/15 text-danger-400 hover:bg-danger-500/25"
                  : "bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white"
              }`}
              title={groupIsCameraOff ? "Turn on camera" : "Turn off camera"}
            >
              {groupIsCameraOff ? <VideoOff className="w-4 h-4" /> : <Video className="w-4 h-4" />}
              <span className="text-[9px] font-medium">{groupIsCameraOff ? "On" : "Off"}</span>
            </button>}
            <button
              onClick={toggleGroupScreenShare}
              disabled={!!(groupScreenSharer && groupScreenSharer !== liveKitRoom?.localParticipant?.identity)}
              className={`p-3 rounded-xl transition-all flex flex-col items-center gap-0.5 ${
                groupScreenSharer && groupScreenSharer !== liveKitRoom?.localParticipant?.identity
                  ? "bg-white/5 text-text-tertiary cursor-not-allowed opacity-50"
                  : liveKitRoom?.localParticipant?.isScreenShareEnabled
                    ? "bg-primary-500/15 text-primary-400 hover:bg-primary-500/25"
                    : "bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white"
              }`}
              title={
                groupScreenSharer && groupScreenSharer !== liveKitRoom?.localParticipant?.identity
                  ? "Another user is sharing"
                  : liveKitRoom?.localParticipant?.isScreenShareEnabled
                    ? "Stop sharing"
                    : "Share screen"
              }
            >
              {liveKitRoom?.localParticipant?.isScreenShareEnabled ? <MonitorOff className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
              <span className="text-[9px] font-medium">{liveKitRoom?.localParticipant?.isScreenShareEnabled ? "Stop" : "Share"}</span>
            </button>
            {groupScreenSharer && <button
              onClick={toggleGroupScreenShareView}
              className={`p-3 rounded-xl transition-all flex flex-col items-center gap-0.5 ${
                groupScreenShareView
                  ? "bg-primary-500/15 text-primary-400 hover:bg-primary-500/25"
                  : "bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white"
              }`}
              title={groupScreenShareView ? "Show all participants" : "Show screen share"}
            >
              {groupScreenShareView ? <Users className="w-4 h-4" /> : <Monitor className="w-4 h-4" />}
              <span className="text-[9px] font-medium">{groupScreenShareView ? "Grid" : "Screen"}</span>
            </button>}
            <div className="relative">
              <button
                onClick={toggleAddDropdown}
                className="p-3 rounded-xl bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white transition-all flex flex-col items-center gap-0.5"
                title="Add participants"
              >
                <Plus className="w-4 h-4" />
                <span className="text-[9px] font-medium">Add</span>
              </button>
              {showAddDropdown && (
                <div ref={addDropdownRef} className="absolute bottom-full mb-3 left-1/2 -translate-x-1/2 w-60 bg-[var(--ax-bg)] border border-[var(--ax-border)] rounded-2xl shadow-2xl p-3 z-[10000] max-h-80 overflow-y-auto">
                  <p className="text-xs font-semibold text-[var(--ax-text-primary)] mb-2">Add to call</p>
                  {friendsNotInCall.length === 0 ? (
                    <p className="text-xs text-[var(--ax-text-tertiary)] py-2 text-center">No friends to add</p>
                  ) : (
                    friendsNotInCall.map(f => (
                      <label key={f._id} className="flex items-center gap-2 p-1.5 rounded-lg hover:bg-[var(--ax-surface-hover)] cursor-pointer">
                        <input type="checkbox" checked={selectedAddFriends.includes(f._id)} onChange={() => toggleAddFriend(f._id)} className="accent-[var(--ax-primary-500)]" />
                        <Avatar size="xs" src={f.profilePhoto} name={f.username} />
                        <span className="text-sm text-[var(--ax-text-primary)] truncate">{f.username}</span>
                      </label>
                    ))
                  )}
                  <button
                    onClick={handleAddParticipants}
                    disabled={selectedAddFriends.length === 0 || isAddingParticipants}
                    className="w-full mt-2 py-1.5 rounded-xl bg-[var(--ax-primary-500)] text-white text-sm font-semibold disabled:opacity-50 hover:bg-[var(--ax-primary-600)] transition-all"
                  >
                    {isAddingParticipants ? "Adding..." : `Add (${selectedAddFriends.length})`}
                  </button>
                </div>
              )}
            </div>
            <button
              onClick={toggleGroupMinimize}
              className="p-3 rounded-xl bg-white/5 text-text-secondary hover:bg-white/10 hover:text-white transition-all flex flex-col items-center gap-0.5"
              title="Minimize"
            >
              <ChevronDown className="w-4 h-4" />
              <span className="text-[9px] font-medium">Hide</span>
            </button>
            <button
              onClick={leaveGroupCall}
              className="p-3 rounded-xl bg-danger-500 text-white hover:bg-danger-500/90 transition-all shadow-lg shadow-danger-500/30 flex flex-col items-center gap-0.5 hover:scale-105 active:scale-95"
              title="Leave meeting"
            >
              <PhoneOff className="w-4 h-4" />
              <span className="text-[9px] font-medium">Leave</span>
            </button>
          </div>
        </div>
        <div
          className="absolute bottom-0 right-0 z-30"
          style={{ width: "20px", height: "20px", cursor: "nwse-resize" }}
          onPointerDown={handleGroupResizeDown}
        >
          <div className="absolute bottom-0.5 right-0.5 w-0 h-0 border-b-[14px] border-r-[14px] border-b-white/20 border-r-transparent hover:border-b-white/40 transition-colors" />
        </div>
      </div>
      {renderGroupCallNotifications()}
    </>
  );

  if (groupCallState === "ringing-outgoing") {
    return <>{renderGroupOutgoingDialog()}{renderGroupCallNotifications()}</>;
  }

  if (groupCallState === "connecting" || groupCallState === "connected") {
    return renderGroupCallOverlay();
  }

  if (groupCallState === "minimized") {
    return <>{renderMinimizedGroupCall()}{renderGroupCallNotifications()}</>;
  }

  if (callState === "idle") {
    if (incomingCalls.length > 0) return <>{renderIncomingDialog()}{renderGroupCallNotifications()}</>;
    if (incomingGroupCalls.length > 0) return <>{renderGroupIncomingDialog()}{renderGroupCallNotifications()}</>;
    if (activeGroupCalls.length > 0) return renderGroupCallNotifications();
    if (toasts.length) {
      return (
        <div className="fixed bottom-4 right-4 z-[9998] space-y-2">
          {toasts.map((t) => (
            <div key={t.id} className="bg-surface border border-border-strong rounded-2xl px-4 py-2.5 shadow-2xl text-[var(--ax-text-primary)] text-sm">
              {t.message}
            </div>
          ))}
        </div>
      );
    }
    return null;
  }

  if (callState === "ringing-outgoing") {
    return (
      <>
        <div
          className="fixed z-[9999] rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-gradient-to-br from-surface to-bg"
          style={{
            left: dialogOverlayPos.x,
            top: dialogOverlayPos.y,
            width: dialogOverlayPos.w,
            height: dialogOverlayPos.h,
          }}
        >
          <div
            className="absolute inset-x-0 top-0 z-10"
            style={{ height: "28px", cursor: dialogIsDragging ? "grabbing" : "grab" }}
            onPointerDown={handleDialogPointerDown}
          >
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
          </div>
          <div className="w-full h-full flex flex-col items-center justify-center p-8">
            {otherUser?.profilePhoto ? (
              <img src={otherUser.profilePhoto} className="w-20 h-20 rounded-full object-cover mb-4 shadow-xl ring-2 ring-white/10 animate-pulse" alt="" />
            ) : (
              <div className="w-20 h-20 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-3xl font-bold text-white mb-4 shadow-xl ring-2 ring-white/10 animate-pulse">
                {otherUser?.username?.charAt(0).toUpperCase() || "?"}
              </div>
            )}
            <div className="flex items-center gap-2 mb-1">
              <div className="w-2 h-2 rounded-full bg-yellow-500 animate-pulse" />
              <h3 className="text-xl font-bold text-[var(--ax-text-primary)]">Connecting...</h3>
            </div>
            <p className="text-text-tertiary text-lg mb-6">{otherUser?.username || "Connecting"}</p>
            <button
              onClick={endCall}
              className="px-6 py-3 rounded-2xl bg-danger-500 text-white font-bold text-sm hover:bg-danger-500/90 hover:scale-105 active:scale-95 transition-all flex items-center gap-2 shadow-lg shadow-danger-500/30"
            >
              <PhoneOff className="w-4 h-4" /> Cancel
            </button>
          </div>
          <div
            className="absolute bottom-0 right-0 z-20"
            style={{ width: "20px", height: "20px", cursor: "nwse-resize" }}
            onPointerDown={handleDialogResizeDown}
          >
            <div className="absolute bottom-0.5 right-0.5 w-0 h-0 border-b-[14px] border-r-[14px] border-b-white/20 border-r-transparent hover:border-b-white/40 transition-colors" />
          </div>
        </div>
        {renderGroupCallNotifications()}
      </>
    );
  }

  if (callState === "minimized") {
    return <>{renderMinimized()}{renderGroupCallNotifications()}</>;
  }

  if (callState === "connected-p2p") {
    console.log("[OVERLAY] RENDERING connected-p2p overlay");
    return (
      <>
        <div
          ref={overlayRef}
          className="fixed z-[9999] rounded-2xl overflow-hidden shadow-2xl border border-white/10 bg-bg"
          style={{
            left: overlayPos.x,
            top: overlayPos.y,
            width: overlayPos.w,
            height: overlayPos.h,
          }}
        >
          <div
            className="absolute inset-x-0 top-0 z-20"
            style={{ height: "28px", cursor: isDragging ? "grabbing" : "grab" }}
            onPointerDown={handlePointerDown}
          >
            <div className="w-full h-full flex items-center justify-center">
              <div className="w-10 h-1 rounded-full bg-white/20" />
            </div>
          </div>
          <div className="absolute top-0 left-0 right-0 z-10 bg-gradient-to-b from-black/60 to-transparent px-3 py-2 flex items-center justify-between pointer-events-none"
               style={{ paddingTop: "30px" }}>
            <div className="flex items-center gap-2">
              {callType === "video" ? (
                <Video className="w-3.5 h-3.5 text-primary-400" />
              ) : (
                <Phone className="w-3.5 h-3.5 text-success-400" />
              )}
              <span className="text-white text-xs font-semibold drop-shadow-lg">{otherUser?.username || "Meeting"}</span>
              {isRemoteMuted && <MicOff className="w-3 h-3 text-danger-400" />}
            </div>
            <span className="text-white/80 text-[11px] font-mono font-medium drop-shadow-lg">{formatDuration(callDuration)}</span>
          </div>
          <div className="w-full h-full flex flex-col">
            <div className="flex-1 relative overflow-hidden">
              {remoteScreenShareStream ? (
                <div className="w-full h-full relative bg-surface">
                  <video
                    ref={setRemoteScreenShareRef}
                    autoPlay
                    playsInline
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-14 left-2 bg-black/70 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-xs text-white flex items-center gap-1.5 border border-white/10">
                    <Monitor className="w-3.5 h-3.5" />
                    {otherUser?.username} is sharing screen
                  </div>
                  {remoteStream && (
                    <div className="absolute bottom-2 right-2 rounded-xl overflow-hidden border-2 border-white/20 shadow-2xl"
                         style={{ width: "120px", height: "90px" }}>
                      {callType === "video" && !isRemoteCameraOff ? (
                        <video
                          ref={setRemoteVideoRef}
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover bg-surface"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface">
                          {otherUser?.profilePhoto ? (
                            <img src={otherUser.profilePhoto} className="w-8 h-8 rounded-full object-cover" alt="" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-xs font-bold text-white">
                              {otherUser?.username?.charAt(0).toUpperCase() || "?"}
                            </div>
                          )}
                          <video ref={setRemoteVideoRef} autoPlay playsInline className="hidden" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : screenShareStream ? (
                <div className="w-full h-full relative bg-surface">
                  <video
                    ref={setLocalScreenShareRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-contain"
                  />
                  <div className="absolute top-14 left-2 bg-black/70 backdrop-blur-md rounded-lg px-2.5 py-1.5 text-xs text-white flex items-center gap-1.5 border border-white/10">
                    <Monitor className="w-3.5 h-3.5" />
                    Sharing your screen
                  </div>
                  {remoteStream && (
                    <div className="absolute bottom-2 right-2 rounded-xl overflow-hidden border-2 border-white/20 shadow-2xl"
                         style={{ width: "120px", height: "90px" }}>
                      {callType === "video" && !isRemoteCameraOff ? (
                        <video
                          ref={setRemoteVideoRef}
                          autoPlay
                          playsInline
                          className="w-full h-full object-cover bg-surface"
                        />
                      ) : (
                        <div className="w-full h-full flex items-center justify-center bg-surface">
                          {otherUser?.profilePhoto ? (
                            <img src={otherUser.profilePhoto} className="w-8 h-8 rounded-full object-cover" alt="" />
                          ) : (
                            <div className="w-8 h-8 rounded-full bg-gradient-to-br from-primary-500 to-primary-600 flex items-center justify-center text-xs font-bold text-white">
                              {otherUser?.username?.charAt(0).toUpperCase() || "?"}
                            </div>
                          )}
                          <video ref={setRemoteVideoRef} autoPlay playsInline className="hidden" />
                        </div>
                      )}
                    </div>
                  )}
                </div>
              ) : (
                renderRemoteVideo()
              )}
              {!remoteScreenShareStream && !screenShareStream && localStream && callType === "video" && (
                <div
                  className="absolute bottom-2 right-2 rounded-xl overflow-hidden border-2 border-white/20 shadow-2xl"
                  style={{ width: "120px", height: "90px" }}
                >
                  <video
                    ref={setLocalVideoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover bg-surface"
                  />
                  {isCameraOff && (
                    <div className="absolute inset-0 flex items-center justify-center bg-surface">
                      {authUser?.profilePhoto ? (
                        <img src={authUser.profilePhoto} className="w-8 h-8 rounded-full object-cover" alt="" />
                      ) : (
                        <div className="w-8 h-8 rounded-full ax-gradient-bg flex items-center justify-center text-xs font-bold text-white">
                          {authUser?.username?.charAt(0).toUpperCase() || "?"}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              )}
            </div>
            {renderControls()}
          </div>
          <div
            className="absolute bottom-0 right-0 z-30"
            style={{ width: "20px", height: "20px", cursor: "nwse-resize" }}
            onPointerDown={handleResizeDown}
          >
            <div className="absolute bottom-0.5 right-0.5 w-0 h-0 border-b-[14px] border-r-[14px] border-b-white/20 border-r-transparent hover:border-b-white/40 transition-colors" />
          </div>
        </div>
        {renderGroupCallNotifications()}
      </>
    );
  }

  return null;
};

export default CallOverlay;
