import { createContext, useContext, useState, useEffect, useRef, useCallback } from "react";
import { useSocket } from "../hooks/useSocket.js";
import CallOverlay from "../components/CallOverlay.jsx";
import { Room, RoomEvent, Track } from "livekit-client";
import { getLiveKitToken } from "../lib/livekit.js";

const CallContext = createContext(null);

const LIVEKIT_URL = import.meta.env.VITE_LIVEKIT_URL || "wss://chatverse-c2pxel8i.livekit.cloud";

export const CallProvider = ({ children }) => {
  const socket = useSocket();
  console.log("[CALL PROVIDER] render, socket:", !!socket, "connected:", socket?.connected, "id:", socket?.id);

  const [callState, setCallState] = useState("idle");
  const [callType, setCallType] = useState(null);
  const [callId, setCallId] = useState(null);
  const [otherUser, setOtherUser] = useState(null);
  const [localStream, setLocalStream] = useState(null);
  const [remoteStream, setRemoteStream] = useState(null);
  const [isMuted, setIsMuted] = useState(false);
  const [isCameraOff, setIsCameraOff] = useState(false);
  const [isScreenSharing, setIsScreenSharing] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [isRemoteCameraOff, setIsRemoteCameraOff] = useState(false);
  const [isRemoteMuted, setIsRemoteMuted] = useState(false);
  const [remoteScreenShareStream, setRemoteScreenShareStream] = useState(null);
  const [incomingCalls, setIncomingCalls] = useState([]);
  const [activeGroupCalls, setActiveGroupCalls] = useState([]);
  const [incomingGroupCalls, setIncomingGroupCalls] = useState([]);
  const [groupParticipantsMuted, setGroupParticipantsMuted] = useState({});
  const [callError, setCallError] = useState(null);
  const [screenShareStream, setScreenShareStream] = useState(null);
  const callErrorTimerRef = useRef(null);
  const incomingCallsRef = useRef(incomingCalls);
  const incomingGroupCallsRef = useRef(incomingGroupCalls);

  const [overlayPos, setOverlayPos] = useState(() => ({ x: Math.max(0, (window.innerWidth - 400) / 2), y: Math.max(0, (window.innerHeight - 300) / 2), w: 400, h: 300 }));
  const [groupOverlayPos, setGroupOverlayPos] = useState(() => ({ x: Math.max(0, (window.innerWidth - 400) / 2), y: Math.max(0, (window.innerHeight - 300) / 2), w: 400, h: 300 }));

  const pcRef = useRef(null);
  const localStreamRef = useRef(null);
  const remoteStreamRef = useRef(null);
  const callStateRef = useRef("idle");
  const callIdRef = useRef(null);
  const otherUserRef = useRef(null);
  const callTypeRef = useRef(null);
  const screenShareStreamRef = useRef(null);
  const screenShareSenderRef = useRef(null);
  const pendingIceRef = useRef([]);
  const remoteScreenShareStreamRef = useRef(null);
  const callStartTimeRef = useRef(null);

  const endCallRef = useRef(null);
  const cleanupRef = useRef(null);
  const createPeerConnectionRef = useRef(null);
  const cleanupGroupCallRef = useRef(null);
  const connectToLiveKitRef = useRef(null);
  const getLocalStreamRef = useRef(null);

  const [groupCallState, setGroupCallState] = useState("idle");
  const [groupCallType, setGroupCallType] = useState(null);
  const [groupCallChatId, setGroupCallChatId] = useState(null);
  const [groupCallCallId, setGroupCallCallId] = useState(null);
  const [liveKitRoom, setLiveKitRoom] = useState(null);
  const [groupCallParticipants, setGroupCallParticipants] = useState([]);
  const [groupCallDuration, setGroupCallDuration] = useState(0);
  const [groupIsMuted, setGroupIsMuted] = useState(false);
  const [groupIsCameraOff, setGroupIsCameraOff] = useState(false);
  const [groupCallGroupName, setGroupCallGroupName] = useState("");
  const [groupCallGroupPhoto, setGroupCallGroupPhoto] = useState("");
  const [groupScreenSharer, setGroupScreenSharer] = useState(null);
  const [groupScreenShareView, setGroupScreenShareView] = useState(() => {
    const saved = localStorage.getItem("groupScreenShareView");
    return saved === null ? true : saved === "true";
  });



  const liveKitRoomRef = useRef(null);
  const groupCallDurationRef = useRef(null);
  const groupCallStateRef = useRef("idle");
  const groupCallChatIdRef = useRef(null);
  const groupCallCallIdRef = useRef(null);
  const groupCallTypeRef = useRef(null);
  const groupIsMutedRef = useRef(false);
  const groupIsCameraOffRef = useRef(false);
  const groupCallGroupNameRef = useRef("");
  const groupCallGroupPhotoRef = useRef("");
  const leavingGroupCallRef = useRef(false);

  callStateRef.current = callState;
  callIdRef.current = callId;
  otherUserRef.current = otherUser;
  callTypeRef.current = callType;
  groupCallStateRef.current = groupCallState;
  groupCallChatIdRef.current = groupCallChatId;
  groupCallCallIdRef.current = groupCallCallId;
  groupCallTypeRef.current = groupCallType;
  groupIsMutedRef.current = groupIsMuted;
  groupIsCameraOffRef.current = groupIsCameraOff;
  groupCallGroupNameRef.current = groupCallGroupName;
  groupCallGroupPhotoRef.current = groupCallGroupPhoto;
  incomingCallsRef.current = incomingCalls;
  incomingGroupCallsRef.current = incomingGroupCalls;

  const cleanupLocalStream = useCallback(() => {
    if (localStreamRef.current) {
      localStreamRef.current.getTracks().forEach((t) => t.stop());
      localStreamRef.current = null;
    }
    setLocalStream(null);
  }, []);

  const cleanupPeerConnection = useCallback(() => {
    if (pcRef.current) {
      pcRef.current.close();
      pcRef.current = null;
    }
    setRemoteStream(null);
    remoteStreamRef.current = null;
    pendingIceRef.current = [];
  }, []);

  const cleanup = useCallback(() => {
    cleanupLocalStream();
    cleanupPeerConnection();
    pendingIceRef.current = [];
    if (screenShareStreamRef.current) {
      screenShareStreamRef.current.getTracks().forEach((t) => t.stop());
      screenShareStreamRef.current = null;
    }
    screenShareSenderRef.current = null;
    remoteScreenShareStreamRef.current = null;
    callStartTimeRef.current = null;
    setRemoteScreenShareStream(null);
    setIsMuted(false);
    setIsCameraOff(false);
    setIsRemoteCameraOff(false);
    setIsRemoteMuted(false);
    setIsScreenSharing(false);
    setScreenShareStream(null);
    setCallDuration(0);
    setCallId(null);
    setOtherUser(null);
    setCallType(null);
  }, [cleanupLocalStream, cleanupPeerConnection]);

  const endCall = useCallback(() => {
    const state = callStateRef.current;
    const user = otherUserRef.current;

    if (state === "connected-p2p" || state === "ringing-outgoing") {
      if (user) {
        socket?.emit("call:end", { to: user._id });
      }
    }

    cleanup();
    setCallState("idle");
  }, [socket, cleanup]);

  const toggleMute = useCallback(() => {
    if (localStreamRef.current) {
      const audioTracks = localStreamRef.current.getAudioTracks();
      audioTracks.forEach((t) => { t.enabled = !t.enabled; });
      const newState = !audioTracks[0]?.enabled;
      setIsMuted(newState);
      if (otherUserRef.current) {
        socket?.emit("call:mute-toggle", { to: otherUserRef.current._id, muted: newState });
      }
    }
  }, []);

  const toggleCamera = useCallback(() => {
    if (localStreamRef.current) {
      const videoTracks = localStreamRef.current.getVideoTracks();
      videoTracks.forEach((t) => { t.enabled = !t.enabled; });
      const newState = !videoTracks[0]?.enabled;
      setIsCameraOff(newState);
      if (otherUserRef.current) {
        socket?.emit("call:camera-toggle", { to: otherUserRef.current._id, enabled: !newState });
      }
    }
  }, []);

  const toggleMinimize = useCallback(() => {
    setCallState((s) => (s === "minimized" ? "connected-p2p" : "minimized"));
  }, []);

  const getLocalStream = useCallback(async (type) => {
    if (localStreamRef.current) {
      const hasVideo = localStreamRef.current.getVideoTracks().length > 0;
      if (type === "video" && !hasVideo) {
        localStreamRef.current.getTracks().forEach((t) => t.stop());
        localStreamRef.current = null;
        setLocalStream(null);
      } else {
        return localStreamRef.current;
      }
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: true,
        video: type === "video",
      });
      localStreamRef.current = stream;
      setLocalStream(stream);
      return stream;
    } catch (err) {
      let msg = "Could not access media devices";
      if (err.name === "NotAllowedError") msg = "Please allow camera and microphone access";
      else if (err.name === "NotReadableError") msg = "Camera or microphone is in use by another app";
      return { error: msg };
    }
  }, []);

  const createPeerConnection = useCallback(async (remoteUserId, stream) => {
    console.log("[CALL] createPeerConnection: tracks:", stream.getTracks().length, "audio:", stream.getAudioTracks().length, "video:", stream.getVideoTracks().length);

    const turnUrl = import.meta.env.VITE_TURN_URL;
    const turnUser = import.meta.env.VITE_TURN_USERNAME;
    const turnCred = import.meta.env.VITE_TURN_CREDENTIAL;

    const pc = new RTCPeerConnection({
      iceServers: [
        { urls: "stun:stun.l.google.com:19302" },
        { urls: "stun:stun1.l.google.com:19302" },
        { urls: "stun:stun2.l.google.com:19302" },
        { urls: "stun:stun3.l.google.com:19302" },
        { urls: "stun:stun4.l.google.com:19302" },
        ...(turnUrl ? [{
          urls: turnUrl,
          username: turnUser || "",
          credential: turnCred || "",
        }] : []),
      ],
    });

    stream.getTracks().forEach((track) => {
      console.log("[CALL] addTrack:", track.kind, "enabled:", track.enabled, "state:", track.readyState);
      pc.addTrack(track, stream);
    });

    try {
      const audioSender = pc.getSenders().find((s) => s.track?.kind === "audio");
      if (audioSender) {
        const params = audioSender.getParameters();
        if (params.codecs) {
          const opus = params.codecs.find((c) =>
            c.mimeType.toLowerCase().includes("opus"),
          );
          if (opus) {
            opus.parameters = {
              ...opus.parameters,
              useinbandfec: "1",
              maxplaybackrate: "48000",
              stereo: "0",
              maxaveragebitrate: "64000",
            };
          }
        }
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        await audioSender.setParameters(params);
      }
    } catch (e) {
      console.log("[CALL] audio config:", e.message);
    }
    try {
      const videoSender = pc.getSenders().find((s) => s.track?.kind === "video");
      if (videoSender) {
        const params = videoSender.getParameters();
        if (!params.encodings || params.encodings.length === 0) {
          params.encodings = [{}];
        }
        params.encodings[0].maxBitrate = 500000;
        await videoSender.setParameters(params);
      }
    } catch (e) {
      console.log("[CALL] video config:", e.message);
    }

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        console.log("[CALL] ICE candidate generated, sending to:", otherUserRef.current?._id);
        if (otherUserRef.current) {
          socket?.emit("call:ice", { to: otherUserRef.current._id, candidate: event.candidate.toJSON() });
        }
      } else {
        console.log("[CALL] ICE candidate gathering complete");
      }
    };

    pc.ontrack = (event) => {
      console.log("[CALL] ontrack fired, streams:", event.streams?.length, "track kind:", event.track?.kind, "track enabled:", event.track?.enabled, "track state:", event.track?.readyState);
      const stream = event.streams?.[0] || new MediaStream([event.track]);
      if (!remoteStreamRef.current) {
        remoteStreamRef.current = stream;
        console.log("[CALL] ontrack: setting remote stream, stream id:", stream.id, "tracks:", stream.getTracks().length);
        setRemoteStream(stream);
        return;
      }
      if (event.track?.kind === "video" && stream === remoteStreamRef.current) {
        if (!remoteStreamRef.current.getVideoTracks().length) {
          console.log("[CALL] ontrack: adding camera video to remote stream");
          remoteStreamRef.current.addTrack(event.track);
          setRemoteStream(new MediaStream([...remoteStreamRef.current.getTracks()]));
        }
        return;
      }
      if (event.track?.kind === "video") {
        console.log("[CALL] ontrack: setting screen share stream");
        const screenStream = new MediaStream([event.track]);
        remoteScreenShareStreamRef.current = screenStream;
        setRemoteScreenShareStream(screenStream);
        event.track.onended = () => {
          console.log("[CALL] remote screen share track ended");
          remoteScreenShareStreamRef.current = null;
          setRemoteScreenShareStream(null);
        };
      }
    };

    pc.onnegotiationneeded = async () => {
      console.log("[CALL] negotiationneeded fired");
      try {
        const offer = await pc.createOffer();
        await pc.setLocalDescription(offer);
        if (otherUserRef.current) {
          socket?.emit("call:renegotiate-offer", {
            to: otherUserRef.current._id,
            offer: { type: offer.type, sdp: offer.sdp },
          });
        }
      } catch (e) {
        console.log("[CALL] negotiationneeded error:", e);
      }
    };

    pc.oniceconnectionstatechange = () => {
      console.log("[CALL] ICE connection state:", pc.iceConnectionState);
      if (pc.iceConnectionState === "failed") {
        console.log("[CALL] ICE failed, ending call");
        endCall();
      }
    };

    pc.onsignalingstatechange = () => {
      console.log("[CALL] signaling state:", pc.signalingState);
    };

    pc.onicegatheringstatechange = () => {
      console.log("[CALL] ICE gathering state:", pc.iceGatheringState);
    };

    pcRef.current = pc;
    return pc;
  }, [socket, endCall]);

  const startCall = useCallback(async (userId, type, userInfo = null) => {
    if (!socket?.connected || callStateRef.current !== "idle" || groupCallStateRef.current !== "idle") return;
    if (incomingCallsRef.current.length > 0 || incomingGroupCallsRef.current.length > 0) return;

    const stream = await getLocalStream(type);
    if (stream.error) {
      setCallError(stream.error);
      return;
    }

    setOtherUser(userInfo || { _id: userId });
    setCallType(type);
    setCallState("ringing-outgoing");

    socket.emit("call:start", { to: userId, type }, async (response) => {
      if (!response.success) {
        setCallError(response.message || "Call failed");
        cleanupLocalStream();
        setCallState("idle");
        setOtherUser(null);
        return;
      }
      callIdRef.current = response.callId;
      setCallId(response.callId);
    });
  }, [socket, getLocalStream, cleanupLocalStream]);

  const acceptCall = useCallback(async () => {
    console.log("[CALL] acceptCall called, incomingCalls:", incomingCalls.length);
    const incoming = incomingCalls[0];
    if (!incoming) {
      console.log("[CALL] acceptCall: no incoming call, returning");
      return;
    }
    console.log("[CALL] acceptCall: accepting callId:", incoming.callId, "type:", incoming.type);

    const type = incoming.type;
    const stream = await getLocalStream(type);
    if (stream.error) {
      setCallError(stream.error);
      return;
    }

    setCallType(type);
    setOtherUser(incoming.user);
    setCallId(incoming.callId);
    setIncomingCalls([]);
    callStartTimeRef.current = Date.now();
    setCallState("connected-p2p");

    try {
      await createPeerConnection(incoming.user._id, stream);
    } catch (e) {
      endCall();
      return;
    }

    const handleOffer = async ({ from, offer: remoteOffer }) => {
      console.log("[CALL] handleOffer fired, from:", from, "expected:", incoming.user._id);
      if (from !== incoming.user._id) return;
      socket?.off("call:offer", handleOffer);
      const pc = pcRef.current;
      if (!pc) {
        console.log("[CALL] handleOffer: no PC, returning");
        return;
      }
      try {
        console.log("[CALL] handleOffer: setting remote description");
        await pc.setRemoteDescription(new RTCSessionDescription(remoteOffer));
        for (const c of pendingIceRef.current) {
          try { await pc.addIceCandidate(new RTCIceCandidate(c)); } catch {}
        }
        pendingIceRef.current = [];
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket?.emit("call:answer", { to: from, answer: { type: answer.type, sdp: answer.sdp } });
        console.log("[CALL] handleOffer: answer sent");
      } catch (e) {
        console.log("[CALL] handleOffer: error setting remote description, calling endCall", e);
        endCall();
      }
    };

    socket?.on("call:offer", handleOffer);

    socket?.emit("call:accept", { from: incoming.user._id });
    socket?.emit("call:peer-connected", { to: incoming.user._id, callId: incoming.callId });
  }, [socket, incomingCalls, getLocalStream, createPeerConnection, endCall, cleanup]);

  const rejectCall = useCallback(() => {
    const incoming = incomingCalls[0];
    if (incoming) {
      socket?.emit("call:reject", { from: incoming.user._id });
      setIncomingCalls([]);
    }
  }, [socket, incomingCalls]);

  const toggleScreenShareRef = useRef(null);
  const toggleScreenShare = useCallback(async () => {
    if (isScreenSharing) {
      if (screenShareStreamRef.current) {
        screenShareStreamRef.current.getTracks().forEach((t) => t.stop());
        screenShareStreamRef.current = null;
      }
      if (pcRef.current && screenShareSenderRef.current) {
        try { pcRef.current.removeTrack(screenShareSenderRef.current); } catch {}
        screenShareSenderRef.current = null;
      }
      setScreenShareStream(null);
      setIsScreenSharing(false);
      if (otherUserRef.current) {
        socket?.emit("call:screen-share-ended", { to: otherUserRef.current._id });
      }
    } else {
      try {
        const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true });
        screenShareStreamRef.current = displayStream;
        setScreenShareStream(displayStream);
        if (pcRef.current) {
          const sender = pcRef.current.addTrack(displayStream.getVideoTracks()[0], displayStream);
          screenShareSenderRef.current = sender;
        }
        displayStream.getVideoTracks()[0].onended = toggleScreenShareRef.current;
        setIsScreenSharing(true);
      } catch (e) {}
    }
  }, [isScreenSharing]);
  toggleScreenShareRef.current = toggleScreenShare;

  const disconnectFromLiveKit = useCallback(() => {
    const room = liveKitRoomRef.current;
    liveKitRoomRef.current = null;

    document.querySelectorAll("audio, video").forEach((el) => {
      try { el.pause(); } catch {}
      try { el.srcObject = null; } catch {}
      try { el.src = ""; } catch {}
      try { el.load(); } catch {}
      try { el.remove(); } catch {}
    });

    if (room) {
      try {
        room.remoteParticipants?.forEach((p) => {
          p.trackPublications.forEach((pub) => {
            if (pub.track) { try { pub.track.detach(); } catch {} try { pub.track.stop(); } catch {} }
          });
        });
        room.localParticipant?.trackPublications.forEach((pub) => {
          if (pub.track) { try { pub.track.detach(); } catch {} try { pub.track.stop(); } catch {} }
        });
        if (room.audioContext && room.audioContext.state !== "closed") {
          try { room.audioContext.close(); } catch {}
        }
      } catch (e) {
        console.error("[LIVEKIT] force-stop error:", e);
      }
      room.disconnect().catch((e) => console.error("[LIVEKIT] disconnect error:", e));
    }
    setLiveKitRoom(null);
    setGroupCallParticipants([]);
  }, []);

  const cleanupGroupCall = useCallback(() => {
    disconnectFromLiveKit();
    setGroupCallState("idle");
    setGroupCallType(null);
    setGroupCallChatId(null);
    setGroupCallCallId(null);
    setGroupCallDuration(0);
    setGroupIsMuted(false);
    setGroupIsCameraOff(false);
    setGroupCallGroupName("");
    setGroupCallGroupPhoto("");
    setGroupScreenSharer(null);
    setGroupParticipantsMuted({});
    if (groupCallDurationRef.current) {
      clearInterval(groupCallDurationRef.current);
      groupCallDurationRef.current = null;
    }
  }, [disconnectFromLiveKit]);

  const checkGroupScreenShare = useCallback(() => {
    const room = liveKitRoomRef.current;
    if (!room) { setGroupScreenSharer(null); return; }
    const localPub = room.localParticipant?.getTrackPublication?.(Track.Source.ScreenShare);
    if (localPub) {
      setGroupScreenSharer(room.localParticipant.identity);
      setGroupScreenShareView(true);
      return;
    }
    for (const [, p] of room.remoteParticipants) {
      const pub = p.getTrackPublication?.(Track.Source.ScreenShare);
      if (pub) {
        setGroupScreenSharer(p.identity);
        setGroupScreenShareView(true);
        return;
      }
    }
    setGroupScreenSharer(null);
  }, []);

  const connectToLiveKit = useCallback(async (chatId, type, existingToken) => {
    await disconnectFromLiveKit();
    const token = existingToken || await getLiveKitToken(chatId);
    if (!token) {
      console.error("[LIVEKIT] No token received");
      setCallError("Could not get media token. Check backend LiveKit config.");
      return false;
    }

    const room = new Room({
      adaptiveStream: true,
      dynacast: true,
    });

    const onParticipantsChanged = () => {
      const list = [];
      room.remoteParticipants.forEach((p) => {
        list.push({ identity: p.identity, displayName: p.name || p.identity });
      });
      setGroupCallParticipants([
        { identity: room.localParticipant.identity, displayName: room.localParticipant.name || "You", isLocal: true },
        ...list,
      ]);
      checkGroupScreenShare();
    };

    room.on(RoomEvent.ParticipantConnected, onParticipantsChanged);
    room.on(RoomEvent.ParticipantDisconnected, onParticipantsChanged);
    room.on(RoomEvent.TrackPublished, () => setTimeout(checkGroupScreenShare, 200));
    room.on(RoomEvent.TrackUnpublished, () => setTimeout(checkGroupScreenShare, 100));
    room.on(RoomEvent.TrackSubscribed, onParticipantsChanged);
    room.on(RoomEvent.TrackUnsubscribed, onParticipantsChanged);
    room.on(RoomEvent.ConnectionStateChanged, async (state) => {
      if (state === "disconnected" && groupCallStateRef.current === "connected") {
        await disconnectFromLiveKit();
      }
    });

    try {
      if (typeof token !== 'string') {
      console.error("[LIVEKIT] Token is not a string:", typeof token, JSON.stringify(token));
      setCallError("Invalid token format received from server");
      return false;
    }
    await room.connect(LIVEKIT_URL, token);
    } catch (err) {
      console.error("[LIVEKIT] Connection failed:", err);
      setCallError(err?.message || "Failed to connect to media server");
      return false;
    }

    const onLocalTrackPublished = (pub) => {
      if (pub.source === Track.Source.ScreenShare) checkGroupScreenShare();
    };
    const onLocalTrackUnpublished = (pub) => {
      if (pub.source === Track.Source.ScreenShare) checkGroupScreenShare();
    };
    room.localParticipant?.on("trackPublished", onLocalTrackPublished);
    room.localParticipant?.on("trackUnpublished", onLocalTrackUnpublished);

    try {
      if (type === "audio") {
        await room.localParticipant.setCameraEnabled(false);
      } else {
        await room.localParticipant.setCameraEnabled(true);
      }
      await room.localParticipant.setMicrophoneEnabled(true);
    } catch (e) {
      console.error("[LIVEKIT] Failed to enable local tracks:", e);
    }

    liveKitRoomRef.current = room;
    setLiveKitRoom(room);
    onParticipantsChanged();
    return true;
  }, [disconnectFromLiveKit, cleanupGroupCall, checkGroupScreenShare]);

  const startGroupCall = useCallback(async (chatId, type) => {
    if (!socket?.connected || groupCallStateRef.current !== "idle" || callStateRef.current !== "idle") return;
    if (incomingCallsRef.current.length > 0 || incomingGroupCallsRef.current.length > 0) return;
    leavingGroupCallRef.current = false;

    setGroupCallType(type);
    setGroupCallChatId(chatId);
    setGroupCallState("ringing-outgoing");

    socket.emit("group-call:start", { chatId, type }, async (response) => {
      if (!response?.success) {
        setCallError(response?.message || "Group call failed");
        setGroupCallState("idle");
        return;
      }

      setGroupCallCallId(response.callId);
      if (response.groupName) setGroupCallGroupName(response.groupName);
      if (response.groupPhoto) setGroupCallGroupPhoto(response.groupPhoto);

      const ok = await connectToLiveKit(chatId, type);
      if (!ok) {
        setGroupCallState("idle");
        socket?.emit("group-call:end", { callId: response.callId });
        return;
      }

      socket.emit("group-call:join", { callId: response.callId });
    });
  }, [socket, connectToLiveKit]);

  const joinGroupCall = useCallback(async (chatId, callId, type, groupName, groupPhoto, liveKitToken) => {
    const isUpgrade = !!liveKitToken;
    if (!isUpgrade && (groupCallStateRef.current !== "idle" || callStateRef.current !== "idle")) return;
    leavingGroupCallRef.current = false;

    setGroupCallType(type);
    setGroupCallChatId(chatId);
    setGroupCallCallId(callId);
    if (groupName) setGroupCallGroupName(groupName);
    if (groupPhoto) setGroupCallGroupPhoto(groupPhoto);
    setGroupCallState("connecting");

    setActiveGroupCalls((prev) => prev.filter((c) => c.chatId !== chatId));

    const ok = await connectToLiveKit(chatId, type, liveKitToken);
    if (!ok) {
      setGroupCallState("idle");
      return;
    }

    socket?.emit("group-call:join", { callId });
    setGroupCallState("connected");
  }, [socket, connectToLiveKit]);

  const leaveGroupCall = useCallback(async () => {
    leavingGroupCallRef.current = true;
    const cId = groupCallCallIdRef.current;
    const chatIdVal = groupCallChatIdRef.current;
    const typeVal = groupCallTypeRef.current;
    const nameVal = groupCallGroupNameRef.current;
    const photoVal = groupCallGroupPhotoRef.current;

    socket?.emit("group-call:leave", { callId: cId });

    setActiveGroupCalls((prev) => {
      if (prev.some((c) => c.callId === cId)) return prev;
      return [...prev, {
        chatId: chatIdVal,
        callId: cId,
        type: typeVal || "video",
        groupName: nameVal,
        groupPhoto: photoVal,
      }];
    });

    await cleanupGroupCall();
  }, [socket, cleanupGroupCall]);

  const endGroupCall = useCallback(async () => {
    socket?.emit("group-call:end", { callId: groupCallCallIdRef.current });
    await cleanupGroupCall();
  }, [socket, cleanupGroupCall]);

  const acceptGroupCall = useCallback(async (chatId, callId, type, groupName, groupPhoto, liveKitToken) => {
    if (groupCallStateRef.current !== "idle" || callStateRef.current !== "idle") return;
    leavingGroupCallRef.current = false;

    setIncomingGroupCalls((prev) => prev.filter((c) => c.callId !== callId));
    setActiveGroupCalls((prev) => prev.filter((c) => c.callId !== callId));
    setGroupCallType(type);
    setGroupCallChatId(chatId);
    setGroupCallCallId(callId);
    if (groupName) setGroupCallGroupName(groupName);
    if (groupPhoto) setGroupCallGroupPhoto(groupPhoto);
    setGroupCallState("connecting");

    const ok = await connectToLiveKit(chatId, type, liveKitToken);
    if (!ok) {
      setGroupCallState("idle");
      return;
    }

    socket?.emit("group-call:join", { callId });
    setGroupCallState("connected");
  }, [socket, connectToLiveKit]);

  const declineGroupCall = useCallback((callId) => {
    setIncomingGroupCalls((prev) => prev.filter((c) => c.callId !== callId));
    socket?.emit("group-call:reject", { callId });
  }, [socket]);

  const toggleGroupMute = useCallback(async () => {
    const room = liveKitRoomRef.current;
    if (room) {
      try {
        const enabled = room.localParticipant.isMicrophoneEnabled;
        await room.localParticipant.setMicrophoneEnabled(!enabled);
        const newMuted = !room.localParticipant.isMicrophoneEnabled;
        setGroupIsMuted(newMuted);
        socket?.emit("group-call:mute-toggle", {
          callId: groupCallCallIdRef.current,
          muted: newMuted,
          chatId: groupCallChatIdRef.current,
        });
      } catch (e) {
        console.error("[GROUP] toggle mute error:", e);
      }
    }
  }, [socket]);

  const toggleGroupCamera = useCallback(async () => {
    const room = liveKitRoomRef.current;
    if (room) {
      try {
        const enabled = room.localParticipant.isCameraEnabled;
        await room.localParticipant.setCameraEnabled(!enabled);
        const newCameraOff = !room.localParticipant.isCameraEnabled;
        setGroupIsCameraOff(newCameraOff);
        socket?.emit("group-call:camera-toggle", {
          callId: groupCallCallIdRef.current,
          cameraOff: newCameraOff,
          chatId: groupCallChatIdRef.current,
        });
      } catch (e) {
        console.error("[GROUP] toggle camera error:", e);
      }
    }
  }, [socket]);

  const toggleGroupMinimize = useCallback(() => {
    setGroupCallState((s) => (s === "minimized" ? "connected" : "minimized"));
  }, []);

  const toggleGroupScreenShare = useCallback(async () => {
    const room = liveKitRoomRef.current;
    if (!room) return;
    await room.localParticipant.setScreenShareEnabled(!room.localParticipant.isScreenShareEnabled);
    checkGroupScreenShare();
  }, [checkGroupScreenShare]);

  const toggleGroupScreenShareView = useCallback(() => {
    setGroupScreenShareView((prev) => {
      const next = !prev;
      localStorage.setItem("groupScreenShareView", String(next));
      return next;
    });
  }, []);

  endCallRef.current = endCall;
  cleanupRef.current = cleanup;
  createPeerConnectionRef.current = createPeerConnection;
  cleanupGroupCallRef.current = cleanupGroupCall;
  connectToLiveKitRef.current = connectToLiveKit;
  getLocalStreamRef.current = getLocalStream;

  useEffect(() => {
    if (callState === "connected-p2p") {
      const t = setTimeout(() => {
        if (!remoteStreamRef.current) {
          console.log("[CALL] HEALTH: no remote stream after 10s, pc:", !!pcRef.current, "iceState:", pcRef.current?.iceConnectionState, "signaling:", pcRef.current?.signalingState, "gathering:", pcRef.current?.iceGatheringState);
        }
      }, 10000);
      return () => clearTimeout(t);
    }
  }, [callState]);

  useEffect(() => {
    if (callError) {
      callErrorTimerRef.current = setTimeout(() => setCallError(null), 5000);
    }
    return () => {
      if (callErrorTimerRef.current) {
        clearTimeout(callErrorTimerRef.current);
        callErrorTimerRef.current = null;
      }
    };
  }, [callError]);

  useEffect(() => {
    console.log("[CALL SOCKET] useEffect: running with [socket] deps, socket:", !!socket);
    if (!socket) {
      console.log("[CALL SOCKET] useEffect: no socket, skipping");
      return;
    }

    const handleCallIncoming = (data) => {
      if (callStateRef.current === "idle" && groupCallStateRef.current === "idle" && incomingCallsRef.current.length === 0) {
        setIncomingCalls((prev) => {
          if (prev.some((c) => c.callId === data.callId)) return prev;
          return [...prev, { from: data.from, username: data.username, profilePhoto: data.profilePhoto, type: data.type, callId: data.callId, user: { _id: data.from, username: data.username, profilePhoto: data.profilePhoto } }];
        });
      } else {
        socket.emit("call:reject", { from: data.from, callId: data.callId });
      }
    };

    const handleCallAccepted = async ({ by, callId: acceptedId }) => {
      console.log("[CALL] handleCallAccepted fired, acceptedId:", acceptedId, "callIdRef:", callIdRef.current, "callStateRef:", callStateRef.current);
      if (callIdRef.current !== acceptedId) {
        if (callIdRef.current !== null) return;
        await new Promise((r) => setTimeout(r, 200));
        if (callIdRef.current !== acceptedId) return;
      }
      if (callStateRef.current !== "ringing-outgoing" && callStateRef.current !== "connected-p2p" && callStateRef.current !== "idle") {
        console.log("[CALL] handleCallAccepted: already in call, ignoring");
        return;
      }
      if (callStateRef.current === "idle") {
        console.log("[CALL] handleCallAccepted: no active outgoing call, ignoring");
        return;
      }
      console.log("[CALL] handleCallAccepted: checks passed, setting state to connected-p2p");
      callStartTimeRef.current = Date.now();
      setCallState("connected-p2p");

      const stream = localStreamRef.current;
      if (!stream) {
        console.log("[CALL] handleCallAccepted: no stream, returning");
        return;
      }
      console.log("[CALL] handleCallAccepted: stream tracks:", stream.getTracks().length, "audio:", stream.getAudioTracks().length, "video:", stream.getVideoTracks().length);

      const other = otherUserRef.current;
      if (!other) {
        console.log("[CALL] handleCallAccepted: no other user, returning");
        return;
      }

      const pc = await createPeerConnectionRef.current(other._id, stream);

      try {
        const offer = await pc.createOffer();
        console.log("[CALL] handleCallAccepted: offer created, sdp has audio:", offer.sdp.includes("m=audio"), "video:", offer.sdp.includes("m=video"));
        await pc.setLocalDescription(offer);
        socket.emit("call:offer", { to: other._id, offer: { type: offer.type, sdp: offer.sdp } });
        console.log("[CALL] handleCallAccepted: offer sent");
      } catch (e) {
        console.log("[CALL] handleCallAccepted: offer/setLocal error:", e);
        endCallRef.current();
      }
    };

    const handlePeerConnected = ({ callId: connectedCallId }) => {
      console.log("[CALL] handlePeerConnected fired, callId:", connectedCallId, "callIdRef:", callIdRef.current, "callStateRef:", callStateRef.current);
      if (callStateRef.current === "ringing-outgoing" && callIdRef.current === connectedCallId) {
        console.log("[CALL] handlePeerConnected: peer is ready, but signaling setup handled by handleCallAccepted");
      }
    };

    const handleCallRejected = ({ callId: rejectedId }) => {
      console.log("[CALL] handleCallRejected fired, rejectedId:", rejectedId, "callIdRef:", callIdRef.current, "callStateRef:", callStateRef.current);
      if (callStateRef.current !== "ringing-outgoing") return;
      if (callIdRef.current && callIdRef.current !== rejectedId) return;
      console.log("[CALL] handleCallRejected: cleaning up and setting idle");
      cleanupRef.current();
      setCallState("idle");
    };

    const handleCallMissed = ({ callId: missedId } = {}) => {
      console.log("[CALL] handleCallMissed fired, missedId:", missedId, "callStateRef:", callStateRef.current);
      if (callStateRef.current === "ringing-outgoing") {
        console.log("[CALL] handleCallMissed: cleaning up ringing call");
        cleanupRef.current();
        setCallState("idle");
      } else if (missedId) {
        console.log("[CALL] handleCallMissed: filtering incoming calls");
        setIncomingCalls((prev) => prev.filter((c) => c.callId !== missedId));
      }
    };

    const handleCallAnswer = async ({ from, answer }) => {
      console.log("[CALL] handleCallAnswer fired, from:", from, "pc:", !!pcRef.current, "otherUser:", otherUserRef.current?._id);
      if (!pcRef.current) return;
      if (otherUserRef.current && from !== otherUserRef.current._id) return;
      try {
        console.log("[CALL] handleCallAnswer: setting remote description");
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        console.log("[CALL] handleCallAnswer: remote description set, flushing", pendingIceRef.current.length, "pending ICE");
        for (const c of pendingIceRef.current) {
          try { await pcRef.current.addIceCandidate(new RTCIceCandidate(c)); } catch {}
        }
        pendingIceRef.current = [];
      } catch (e) {
        console.log("[CALL] handleCallAnswer: error", e);
      }
    };

    const handleCallIce = async ({ from, candidate }) => {
      if (!pcRef.current) {
        console.log("[CALL] handleCallIce: no PC, dropping candidate from:", from);
        return;
      }
      if (otherUserRef.current && from !== otherUserRef.current._id) {
        console.log("[CALL] handleCallIce: wrong user, from:", from, "expected:", otherUserRef.current?._id);
        return;
      }
      if (!pcRef.current.currentRemoteDescription) {
        console.log("[CALL] handleCallIce: queuing candidate, from:", from);
        pendingIceRef.current.push(candidate);
        return;
      }
      try {
        await pcRef.current.addIceCandidate(new RTCIceCandidate(candidate));
      } catch (e) {
        console.log("[CALL] handleCallIce: addIceCandidate error", e);
      }
    };

    const handleReconnectOffer = async ({ from, offer: remoteOffer, callId, muted, cameraOff }) => {
      if (!otherUserRef.current || from !== otherUserRef.current._id) return;
      if (callStateRef.current !== "connected-p2p") return;
      setIsRemoteMuted(!!muted);
      setIsRemoteCameraOff(!!cameraOff);
      if (pcRef.current) {
        pcRef.current.close();
        pcRef.current = null;
      }
      setRemoteStream(null);
      remoteStreamRef.current = null;
      const stream = localStreamRef.current;
      if (!stream) return;
      try {
        await createPeerConnectionRef.current(from, stream);
        const pc = pcRef.current;
        if (!pc) return;

        if (screenShareStreamRef.current) {
          const shareTrack = screenShareStreamRef.current.getVideoTracks()[0];
          if (shareTrack && shareTrack.readyState !== "ended") {
            const sender = pc.addTrack(shareTrack, screenShareStreamRef.current);
            screenShareSenderRef.current = sender;
          }
        }

        await pc.setRemoteDescription(new RTCSessionDescription(remoteOffer));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        socket.emit("call:reconnect-answer", { to: from, answer: { type: answer.type, sdp: answer.sdp } });
      } catch (e) {
        endCallRef.current();
      }
    };

    const handleReconnectAnswer = async ({ from, answer }) => {
      if (!otherUserRef.current || from !== otherUserRef.current._id) return;
      if (!pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
      } catch (e) {}
    };

    const handleRenegotiateOffer = async ({ from, offer }) => {
      if (!otherUserRef.current || from !== otherUserRef.current._id) return;
      if (!pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(offer));
        const answer = await pcRef.current.createAnswer();
        await pcRef.current.setLocalDescription(answer);
        socket?.emit("call:renegotiate-answer", {
          to: from,
          answer: { type: answer.type, sdp: answer.sdp },
        });
        if (remoteScreenShareStreamRef.current) {
          setTimeout(() => {
            if (!remoteScreenShareStreamRef.current) return;
            const track = remoteScreenShareStreamRef.current.getVideoTracks()[0];
            if (!track || track.readyState === "ended") {
              remoteScreenShareStreamRef.current = null;
              setRemoteScreenShareStream(null);
            }
          }, 500);
        }
      } catch (e) {}
    };

    const handleRenegotiateAnswer = async ({ from, answer }) => {
      if (!otherUserRef.current || from !== otherUserRef.current._id) return;
      if (!pcRef.current) return;
      try {
        await pcRef.current.setRemoteDescription(new RTCSessionDescription(answer));
        if (remoteScreenShareStreamRef.current) {
          setTimeout(() => {
            if (!remoteScreenShareStreamRef.current) return;
            const track = remoteScreenShareStreamRef.current.getVideoTracks()[0];
            if (!track || track.readyState === "ended") {
              remoteScreenShareStreamRef.current = null;
              setRemoteScreenShareStream(null);
            }
          }, 500);
        }
      } catch (e) {}
    };

    const handleCallEnded = ({ callId: endedId }) => {
      console.log("[CALL] handleCallEnded fired, endedId:", endedId, "callIdRef:", callIdRef.current, "callStateRef:", callStateRef.current);
      if (callIdRef.current !== endedId) return;
      console.log("[CALL] handleCallEnded: ending call (peer ended it)");
      cleanupRef.current();
      setCallState("idle");
    };

    const handleCameraToggle = ({ from, enabled }) => {
      if (otherUserRef.current && from === otherUserRef.current._id) {
        setIsRemoteCameraOff(!enabled);
      }
    };

    const handleMuteToggle = ({ from, muted }) => {
      if (otherUserRef.current && from === otherUserRef.current._id) {
        setIsRemoteMuted(muted);
      }
    };

    const handleScreenShareEnded = ({ from }) => {
      if (otherUserRef.current && from === otherUserRef.current._id) {
        console.log("[CALL] remote screen share ended via socket");
        remoteScreenShareStreamRef.current = null;
        setRemoteScreenShareStream(null);
      }
    };

    const handleCallDuration = ({ elapsed }) => {
      setCallDuration(elapsed);
    };

    const handleGroupCallDuration = ({ elapsed }) => {
      setGroupCallDuration(elapsed);
    };

    const handleGroupParticipantMuted = ({ userId, muted }) => {
      setGroupParticipantsMuted((prev) => ({ ...prev, [userId]: { ...prev[userId], muted } }));
    };

    const handleGroupParticipantCameraOff = ({ userId, cameraOff }) => {
      setGroupParticipantsMuted((prev) => ({ ...prev, [userId]: { ...prev[userId], cameraOff } }));
    };

    const handleGroupCallStarted = ({ chatId, callId: startedId, startedBy, username, type, groupName, groupPhoto }) => {
      try { const t = localStorage.getItem("token"); if (t) { const p = JSON.parse(atob(t.split(".")[1])); if (startedBy === p._id || startedBy === p.id || startedBy === p.userId) return; } } catch {}
      setActiveGroupCalls((prev) => {
        if (prev.some((c) => c.callId === startedId)) return prev;
        return [...prev, { chatId, callId: startedId, startedBy, username, type: type || "video", groupName, groupPhoto }];
      });
    };

    const handleGroupCallIncoming = ({ chatId, callId: startedId, startedBy, username, type, groupName, groupPhoto, liveKitToken }) => {
      try { const t = localStorage.getItem("token"); if (t) { const p = JSON.parse(atob(t.split(".")[1])); if (startedBy === p._id || startedBy === p.id || startedBy === p.userId) return; } } catch {}
      setActiveGroupCalls((prev) => {
        if (prev.some((c) => c.callId === startedId)) return prev;
        return [...prev, { chatId, callId: startedId, startedBy, username, type: type || "video", groupName, groupPhoto }];
      });
      if (groupCallStateRef.current !== "idle" || callStateRef.current !== "idle") return;
      setIncomingGroupCalls((prev) => {
        if (prev.some((c) => c.callId === startedId)) return prev;
        return [...prev, { chatId, callId: startedId, startedBy, username: username || "Someone", type: type || "video", groupName, groupPhoto, liveKitToken }];
      });
    };

    const handleGroupCallEnded = async ({ callId: gCallId }) => {
      setActiveGroupCalls((prev) => prev.filter((c) => c.callId !== gCallId));
      setIncomingGroupCalls((prev) => prev.filter((c) => c.callId !== gCallId));
      if (groupCallCallIdRef.current === gCallId) {
        await cleanupGroupCallRef.current();
      }
    };

    const handleGroupParticipantJoined = ({ callId, userId, username, muted, cameraOff }) => {
      console.log("[GROUP] Participant joined:", username);
      setGroupParticipantsMuted((prev) => ({
        ...prev,
        [userId]: { ...prev[userId], muted: !!muted, cameraOff: !!cameraOff },
      }));
      if (groupCallStateRef.current === "ringing-outgoing") {
        try { const t = localStorage.getItem("token"); if (t) { const p = JSON.parse(atob(t.split(".")[1])); if (userId === p._id || userId === p.id || userId === p.userId) return; } } catch {}
        setGroupCallState("connected");
      }
    };

    const handleGroupCallUpgraded = async ({ callId, chatId, type, groupName, groupPhoto, liveKitToken }) => {
      if (callStateRef.current === "connected-p2p") {
        cleanupRef.current();
        setCallState("idle");
        setCallId(null);
      }
      if (groupCallStateRef.current !== "idle") return;
      leavingGroupCallRef.current = false;
      setGroupCallType(type || "video");
      setGroupCallChatId(chatId || callId);
      setGroupCallCallId(callId);
      if (groupName) setGroupCallGroupName(groupName);
      if (groupPhoto) setGroupCallGroupPhoto(groupPhoto);
      setGroupCallState("connecting");
      const ok = await connectToLiveKit(chatId || callId, type || "video", liveKitToken);
      if (!ok) { setGroupCallState("idle"); return; }
      socket?.emit("group-call:join", { callId });
      setGroupCallState("connected");
    };

    const handleGroupParticipantLeft = ({ callId, userId, username, chatId, groupName, groupPhoto, type }) => {
      console.log("[GROUP] Participant left:", username);
      try {
        const t = localStorage.getItem("token");
        if (t) {
          const p = JSON.parse(atob(t.split(".")[1]));
          const myId = p._id || p.id || p.userId;
          if (userId === myId) {
            setActiveGroupCalls((prev) => {
              if (prev.some((c) => c.callId === callId)) return prev;
              return [...prev, { chatId, callId, type: type || "video", groupName, groupPhoto }];
            });
          }
        }
      } catch {}
    };

    socket.on("call-incoming", handleCallIncoming);
    socket.on("call:accepted", handleCallAccepted);
    socket.on("call:peer-connected", handlePeerConnected);
    socket.on("call:rejected", handleCallRejected);
    socket.on("call:missed", handleCallMissed);
    socket.on("call:answer", handleCallAnswer);
    socket.on("call:ice", handleCallIce);
    socket.on("call:reconnect-offer", handleReconnectOffer);
    socket.on("call:reconnect-answer", handleReconnectAnswer);
    socket.on("call:renegotiate-offer", handleRenegotiateOffer);
    socket.on("call:renegotiate-answer", handleRenegotiateAnswer);
    socket.on("call:ended", handleCallEnded);
    socket.on("call:camera-toggle", handleCameraToggle);
    socket.on("call:mute-toggle", handleMuteToggle);
    socket.on("call:screen-share-ended", handleScreenShareEnded);
    socket.on("call:duration", handleCallDuration);
    socket.on("group-call:duration", handleGroupCallDuration);
    socket.on("group-call:participant-muted", handleGroupParticipantMuted);
    socket.on("group-call:participant-camera-off", handleGroupParticipantCameraOff);
    socket.on("group-call:incoming", handleGroupCallIncoming);
    socket.on("group-call:started", handleGroupCallStarted);
    socket.on("group-call:ended", handleGroupCallEnded);
    socket.on("group-call:upgraded", handleGroupCallUpgraded);
    socket.on("group-call:participant-joined", handleGroupParticipantJoined);
    socket.on("group-call:participant-left", handleGroupParticipantLeft);

    const handleGetActiveCalls = (res) => {
      if (!res?.success || !res.calls?.length) return;
      const p2pConnected = res.calls.filter((c) => !c.isGroup && c.status === "connected");
      const groupActive = res.calls.filter((c) => c.isGroup && c.status === "connected");

      if (p2pConnected.length && callStateRef.current === "idle") {
        const call = p2pConnected[0];
        if (!call.user?._id) return;
        setCallType(call.type);
        setOtherUser(call.user);
        setIsRemoteMuted(!!call.otherMuted);
        setIsRemoteCameraOff(!!call.otherCameraOff);
        setCallId(call.callId);
        callStartTimeRef.current = call.startedAt || Date.now();
        if (typeof call.elapsedSeconds === "number") setCallDuration(call.elapsedSeconds);
        setCallState("connected-p2p");
        (async () => {
          const stream = await getLocalStreamRef.current(call.type);
          if (stream?.error) return;
          if (call.myMuted) {
            stream.getAudioTracks().forEach((t) => { t.enabled = false; });
          }
          if (call.myCameraOff) {
            stream.getVideoTracks().forEach((t) => { t.enabled = false; });
          }
          setIsMuted(!!call.myMuted);
          setIsCameraOff(!!call.myCameraOff);
          const pc = await createPeerConnectionRef.current(call.user._id, stream);
          if (!pc) return;
          try {
            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            socket?.emit("call:reconnect-offer", {
              callId: call.callId,
              to: call.user._id,
              offer: { type: offer.type, sdp: offer.sdp },
            });
          } catch (e) {
            endCallRef.current();
          }
        })();
      }

      if (groupActive.length) {
        for (const ac of groupActive) {
          if (!ac.isJoined) {
            setActiveGroupCalls((prev) => {
              if (prev.some((c) => c.callId === ac.callId)) return prev;
              return [...prev, {
                chatId: ac.group?._id,
                callId: ac.callId,
                type: ac.type || "video",
                groupName: ac.group?.groupName,
                groupPhoto: ac.group?.groupPhoto,
              }];
            });
          }
        }

        if (groupCallStateRef.current === "idle" && callStateRef.current === "idle") {
          if (leavingGroupCallRef.current) return;
          const joinedCall = groupActive.find((gc) => gc.isJoined);
          if (!joinedCall) return;
          const gc = joinedCall;
          if (!gc.group?._id) return;
          const chatId = gc.group._id;
          const type = gc.type || "video";
          const myMuted = !!gc.myMuted;
          const myCameraOff = !!gc.myCameraOff;

          setGroupCallChatId(chatId);
          setGroupCallCallId(gc.callId);
          setGroupCallType(type);
          if (gc.group?.groupName) setGroupCallGroupName(gc.group.groupName);
          if (gc.group?.groupPhoto) setGroupCallGroupPhoto(gc.group.groupPhoto);
          if (typeof gc.elapsedSeconds === "number") setGroupCallDuration(gc.elapsedSeconds);
          setGroupCallState("connecting");

          (async () => {
            setActiveGroupCalls((prev) => prev.filter((c) => c.chatId !== chatId));

            const ok = await connectToLiveKitRef.current(chatId, type);
            if (!ok) {
              setGroupCallState("idle");
              return;
            }

            const room = liveKitRoomRef.current;
            if (room) {
              if (myMuted) {
                room.localParticipant.setMicrophoneEnabled(false);
                setGroupIsMuted(true);
              }
              if (myCameraOff) {
                room.localParticipant.setCameraEnabled(false);
                setGroupIsCameraOff(true);
              }
            }

            socket?.emit("group-call:join", { callId: gc.callId });
            setGroupCallState("connected");
          })();
        }
      }
    };

    const handleConnect = async () => {
      socket.emit("call:get-active", {}, handleGetActiveCalls);
      if (groupCallStateRef.current === "connected" && groupCallCallIdRef.current && groupCallChatIdRef.current && !liveKitRoomRef.current) {
        const ok = await connectToLiveKitRef.current(groupCallChatIdRef.current, groupCallTypeRef.current);
        if (ok) {
          socket.emit("group-call:join", { callId: groupCallCallIdRef.current });
        } else {
          cleanupGroupCallRef.current();
        }
      }
    };

    if (socket.connected) {
      socket.emit("call:get-active", {}, handleGetActiveCalls);
    }

    socket.on("connect", handleConnect);

    return () => {
      socket.off("call-incoming", handleCallIncoming);
      socket.off("call:accepted", handleCallAccepted);
      socket.off("call:peer-connected", handlePeerConnected);
      socket.off("call:rejected", handleCallRejected);
      socket.off("call:missed", handleCallMissed);
      socket.off("call:answer", handleCallAnswer);
      socket.off("call:ice", handleCallIce);
      socket.off("call:reconnect-offer", handleReconnectOffer);
      socket.off("call:reconnect-answer", handleReconnectAnswer);
      socket.off("call:renegotiate-offer", handleRenegotiateOffer);
      socket.off("call:renegotiate-answer", handleRenegotiateAnswer);
      socket.off("call:ended", handleCallEnded);
      socket.off("call:camera-toggle", handleCameraToggle);
      socket.off("call:mute-toggle", handleMuteToggle);
      socket.off("call:screen-share-ended", handleScreenShareEnded);
      socket.off("call:duration", handleCallDuration);
      socket.off("group-call:duration", handleGroupCallDuration);
      socket.off("group-call:participant-muted", handleGroupParticipantMuted);
      socket.off("group-call:participant-camera-off", handleGroupParticipantCameraOff);
      socket.off("group-call:incoming", handleGroupCallIncoming);
      socket.off("group-call:started", handleGroupCallStarted);
      socket.off("group-call:ended", handleGroupCallEnded);
      socket.off("group-call:upgraded", handleGroupCallUpgraded);
      socket.off("group-call:participant-joined", handleGroupParticipantJoined);
      socket.off("group-call:participant-left", handleGroupParticipantLeft);
      socket.off("connect", handleConnect);
      console.log("[CALL SOCKET] cleanup done");
    };
  }, [socket]);

  const dismissIncomingCall = useCallback((callId) => {
    setIncomingCalls((prev) => prev.filter((c) => c.callId !== callId));
  }, []);

  const dismissGroupCall = useCallback((callId) => {
    setActiveGroupCalls((prev) => prev.filter((c) => c.callId !== callId));
    setIncomingGroupCalls((prev) => prev.filter((c) => c.callId !== callId));
  }, []);

  const formatDuration = (seconds) => {
    const m = Math.floor(seconds / 60);
    const s = seconds % 60;
    return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  };

  const isInCall = callState !== "idle" || groupCallState !== "idle" || incomingCalls.length > 0 || incomingGroupCalls.length > 0;

  return (
    <CallContext.Provider
      value={{
        isInCall,
        callId,
        callState,
        callType,
        otherUser,
        localStream,
        remoteStream,
        isMuted,
        isCameraOff,
        isScreenSharing,
        screenShareStream,
        remoteScreenShareStream,
        isRemoteCameraOff,
        isRemoteMuted,
        callDuration,
        overlayPos,
        incomingCalls,
        incomingGroupCalls,
        activeGroupCalls,
        groupParticipantsMuted,
        setOverlayPos,
        startCall,
        acceptCall,
        rejectCall,
        endCall,
        toggleMute,
        toggleCamera,
        toggleScreenShare,
        toggleMinimize,
        dismissIncomingCall,
        dismissGroupCall,
        formatDuration,
        cleanup,
        callError,

        groupCallState,
        groupCallType,
        groupCallChatId,
        groupCallCallId,
        liveKitRoom,
        groupCallParticipants,
        groupCallDuration,
        groupIsMuted,
        groupIsCameraOff,
        groupCallGroupName,
        groupCallGroupPhoto,
        groupOverlayPos,
        setGroupOverlayPos,
        startGroupCall,
        joinGroupCall,
        leaveGroupCall,
        endGroupCall,
        acceptGroupCall,
        declineGroupCall,
        toggleGroupMute,
        toggleGroupCamera,
        toggleGroupScreenShare,
        toggleGroupMinimize,
        toggleGroupScreenShareView,
        groupScreenSharer,
        groupScreenShareView,
        cleanupGroupCall,
      }}
    >
      {children}
      <CallOverlay />
    </CallContext.Provider>
  );
};

export const useCall = () => {
  const ctx = useContext(CallContext);
  if (!ctx) throw new Error("useCall must be used within CallProvider");
  return ctx;
};
