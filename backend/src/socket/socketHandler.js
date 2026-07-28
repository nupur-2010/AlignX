import {
    sendMessage,
    markAsSeen,
    deleteMessage,
    editMessage,
    reactOnMessage,
} from "../controllers/message.controller.js";
import { getUnreadSummary } from "../controllers/chat.controller.js";
import { User } from "../models/user.model.js";
import { Call } from "../models/call.model.js";
import { Chat } from "../models/chat.model.js";
import { Meeting } from "../models/meeting.model.js";
import { createLiveKitToken } from "../utils/livekit.js";

export const setupSocket = (io) => {
    const onlineUsers = new Map();
    const lastSeen = new Map();
    const activeCalls = new Map();

    const clearActiveCallEntries = (callId) => {
        const target = callId?.toString?.() || callId;
        for (const [userId, active] of activeCalls) {
            const entry = active.callId?.toString?.() || active.callId;
            if (entry === target) {
                activeCalls.delete(userId);
            }
        }
    };

    const groupCallDurations = new Map();
    const groupCallTimers = new Map();

    const checkGroupCallSolo = (callId, chatId, participants) => {
        const existing = groupCallTimers.get(callId);
        if (existing) { clearTimeout(existing); groupCallTimers.delete(callId); }
        const timer = setTimeout(async () => {
            try {
                const freshCall = await Call.findById(callId);
                if (!freshCall || freshCall.status !== "connected") return;
                if (freshCall.joinedUsers.length <= 1) {
                    freshCall.status = "ended";
                    freshCall.endTime = new Date();
                    freshCall.duration = Math.floor((freshCall.endTime - freshCall.startTime) / 1000);
                    await freshCall.save();
                    clearGroupDurationInterval(callId);
                    clearActiveCallEntries(callId);
                    const participantList = participants || (await Chat.findById(chatId))?.participants || [];
                    for (const p of participantList) {
                        const pid = (p.user?._id || p.user || p).toString();
                        emitToUser(pid, "group-call:ended", { callId, chatId });
                    }
                    try { await Meeting.deleteMany({ chat: chatId, status: "completed" }); } catch (_) {}
                }
            } catch (e) { console.error("solo timer error:", e); }
            groupCallTimers.delete(callId);
        }, 30000);
        groupCallTimers.set(callId, timer);
    };

    const clearGroupDurationInterval = (callId) => {
        const existing = groupCallDurations.get(callId);
        if (existing) { clearInterval(existing.interval || existing); groupCallDurations.delete(callId); }
    };

    const startGroupDurationInterval = (callId, chatId) => {
        clearGroupDurationInterval(callId);
        const entry = groupCallDurations.get(callId) || { startedAt: Date.now() };
        const interval = setInterval(() => {
            const elapsed = Math.floor((Date.now() - (entry.startedAt || Date.now())) / 1000);
            for (const [uid, ac] of activeCalls) {
                if (ac.callId === callId && ac.isGroup) {
                    emitToUser(uid, "group-call:duration", { elapsed, callId });
                }
            }
        }, 1000);
        groupCallDurations.set(callId, { interval, startedAt: entry.startedAt });
    };

    const emitToUser = (userId, event, ...args) => {
        const sockets = onlineUsers.get(userId);
        if (!sockets || sockets.size === 0) return;
        for (const sid of sockets) {
            io.to(sid).emit(event, ...args);
        }
    };

    io.on("connection", async (socket) => {
        const user = socket.user;
        if (!user) return;
        const userId = user._id.toString();
        if (!onlineUsers.has(userId)) {
            onlineUsers.set(userId, new Set());
        }
        onlineUsers.get(userId).add(socket.id);
        lastSeen.delete(user._id.toString());
        io.emit("userOnline", {
            userId: user._id.toString(),
        });
        io.emit("onlineUsers", Array.from(onlineUsers.keys()));

        socket.join(user._id.toString());

        socket.on("join-chat", (chatId) => {
            if (!chatId) return;
            socket.join(chatId.trim());
        });

        socket.on("leave-chat", (chatId) => {
            if (!chatId) return;
            socket.leave(chatId);
        });



        socket.on("get-online-users", () => {
            socket.emit("onlineUsers", Array.from(onlineUsers.keys()));
        });

        socket.on("typing", (data) => {
            if (!data?.chatId) return;
            socket.to(data.chatId.trim()).emit("user-typing", {
                chatId: data.chatId,
                userId: user._id,
                username: user.username,
            });
        });

        socket.on("not-typing", (data) => {
            if (!data?.chatId) return;
            socket.to(data.chatId.trim()).emit("stop-typing", {
                chatId: data.chatId,
                userId: user._id,
                username: user.username,
            });
        });

        socket.on("get-last-seen", async (targetUserId, callback) => {
            try {
                if (typeof callback !== "function") return;
                const isOnline = onlineUsers.has(targetUserId.toString());
                if (isOnline) {
                    return callback({ success: true, status: "online" });
                }
                const time = lastSeen.get(targetUserId.toString());
                return callback({
                    success: true,
                    status: "offline",
                    lastSeen: time || null,
                });
            } catch (error) {
                if (typeof callback === "function") {
                    callback({
                        success: false,
                        message: error.message || "Could not get last seen",
                    });
                }
            }
        });

        socket.on("floating-reaction", ({ chatId, emoji }) => {
            if (!chatId) return;
            socket.to(chatId.trim()).emit("floating-reaction", {
                chatId: chatId.trim(),
                emoji
            });
        });

        const callController = async (controller, req) => {
            return new Promise(async (resolve, reject) => {
                const res = {
                    status: function () {
                        return this;
                    },
                    json: function (data) {
                        resolve(data);
                        return this;
                    },
                };
                const next = (err) => {
                    if (err) reject(err);
                };
                try {
                    await controller(req, res, next);
                } catch (error) {
                    reject(error);
                }
            });
        };

        socket.on("send-message", async (data, callback) => {
            try {
                if (data._id) {
                    const chat = await Chat.findById(data.chat || data.chatId);
                    const userId = user._id.toString();
                    const isParticipant = chat && chat.participants.some(p =>
                        (p.user?._id || p.user)?.toString() === userId
                    );
                    if (!isParticipant) {
                        return callback?.({ success: false, message: "Not a participant" });
                    }
                    io.to((data.chatId || data.chat)?.toString()).emit("receive-message", data);
                    return callback?.({ success: true, data });
                }
                socket.join(data.chatId.trim());
                const req = {
                    user,
                    body: data,
                    params: { chatId: data.chatId },
                    io,
                };
                const result = await callController(sendMessage, req);
                const message = result.data;
                io.to(data.chatId.trim()).emit("receive-message", message);
                if (typeof callback === "function") {
                    callback({ success: true, data: message });
                }
            } catch (error) {
                console.error("send-message error:", error?.message || error);
                if (typeof callback === "function") {
                    callback({
                        success: false,
                        message: error.message || "Send message failed",
                    });
                }
            }
        });

        socket.on("mark-seen", async (data, callback) => {
            try {
                const req = {
                    user,
                    params: { chatId: data.chatId },
                };
                await callController(markAsSeen, req);
                socket.to(data.chatId.trim()).emit("messagesSeen", {
                    chatId: data.chatId,
                    userId: user._id,
                });
                if (typeof callback === "function") {
                    callback({ success: true });
                }
            } catch (error) {
                if (typeof callback === "function") {
                    callback({ success: false });
                }
            }
        });

        socket.on("delete-message", async (data, callback) => {
            try {
                const req = {
                    user,
                    body: data,
                    io,
                };
                await callController(deleteMessage, req);
                if (data.type === "everyone") {
                    io.to(data.chatId.trim()).emit("message-deleted", {
                        messageId: data.messageId,
                        type: data.type,
                    });
                }
                if (typeof callback === "function") {
                    callback({ success: true });
                }
            } catch (error) {
                if (typeof callback === "function") {
                    callback({ success: false });
                }
            }
        });

        socket.on("edit-message", async (data, callback) => {
            try {
                const req = {
                    user,
                    body: data,
                };
                const result = await callController(editMessage, req);
                io.to(data.chatId.trim()).emit("message-edited", result.data);
                if (typeof callback === "function") {
                    callback({ success: true, data: result.data });
                }
            } catch (error) {
                if (typeof callback === "function") {
                    callback({
                        success: false,
                        message: error.message || "Edit message failed",
                    });
                }
            }
        });

        socket.on("react-message", async (data, callback) => {
            try {
                const req = {
                    user,
                    body: data,
                };
                const result = await callController(reactOnMessage, req);
                const message = result.data;
                io.to(data.chatId.trim()).emit("message-reacted", message);
                if (typeof callback === "function") {
                    callback({ success: true, data: message });
                }
            } catch (error) {
                if (typeof callback === "function") {
                    callback({
                        success: false,
                        message: error.message || "Reaction not sent on message",
                    });
                }
            }
        });

        socket.on("get-unread-summary", async ({ chatId }, callback) => {
            try {
                const req = {
                    user,
                    params: { chatId },
                };
                const result = await callController(getUnreadSummary, req);
                if (typeof callback === "function") {
                    callback({
                        success: true,
                        data: result.data,
                        message: "Unread summary fetched successfully",
                    });
                }
            } catch (error) {
                if (typeof callback === "function") {
                    callback({
                        success: false,
                        message: "Unread summary fetch failed",
                    });
                }
            }
        });

        socket.on("group-action", async (data, callback) => {
            try {
                const { action, chatId, targetUserId, adminUserId } = data;
                if (!chatId || !action) {
                    return callback?.({ success: false, message: "Invalid data" });
                }
                const chat = await Chat.findById(chatId);
                if (!chat || !chat.isGroup) {
                    return callback?.({ success: false, message: "Group not found" });
                }
                const targetUser = await User.findById(targetUserId);
                if (action === "member-added") {
                    io.to(chatId).emit("member-added", {
                        chatId,
                        userId: targetUserId,
                        username: targetUser?.username,
                        addedBy: user._id,
                    });
                } else if (action === "member-removed") {
                    io.to(chatId).emit("member-removed", {
                        chatId,
                        userId: targetUserId,
                        removedBy: user._id,
                    });
                } else if (action === "admin-added") {
                    io.to(chatId).emit("admin-added", {
                        chatId,
                        userId: targetUserId,
                        username: targetUser?.username,
                        adminUserId,
                    });
                } else if (action === "admin-removed") {
                    const updatedChat = await Chat.findById(chatId);
                    io.to(chatId).emit("admin-removed", {
                        chatId,
                        removedAdminId: targetUserId,
                        updatedAdmins: updatedChat.admins,
                        updatedMembers: updatedChat.participants,
                    });
                } else if (action === "group-updated") {
                    const updatedChat = await Chat.findById(chatId).populate("participants.user", "username fullname profilePhoto bio location");
                    io.to(chatId).emit("group-updated", {
                        chatId,
                        updatedGroup: updatedChat,
                        adminUserId,
                    });
                }
                if (typeof callback === "function") {
                    callback({ success: true });
                }
            } catch (error) {
                if (typeof callback === "function") {
                    callback({ success: false, message: error.message });
                }
            }
        });

        socket.on("call:start", async ({ to, type }, callback) => {
            try {
                if (!onlineUsers.has(to)) {
                    return callback?.({
                        success: false,
                        message: "User is offline",
                    });
                }
                if (
                    activeCalls.has(to) ||
                    activeCalls.has(user._id.toString())
                ) {
                    await Call.create({
                        caller: user._id,
                        receiver: to,
                        type,
                        startTime: new Date(),
                        endTime: new Date(),
                        duration: 0,
                        status: "missed",
                    });
                    return callback?.({
                        success: false,
                        message: "User is busy on another call",
                    });
                }
                const otherUser = await User.findById(to);
                if (!otherUser) {
                    return callback?.({
                        success: false,
                        message: "User not found",
                    });
                }
                if (!user.friends.some((id) => id.toString() === to)) {
                    return callback?.({
                        success: false,
                        message: "Cannot call users who are not your friends",
                    });
                }
                if (
                    user.blockedUsers.some((id) => id.toString() === to) ||
                    otherUser.blockedUsers.some(
                        (id) => id.toString() === user._id.toString(),
                    )
                ) {
                    return callback?.({
                        success: false,
                        message:
                            "Cannot call users who you have blocked or who have blocked you",
                    });
                }
                const newCall = await Call.create({
                    caller: user._id,
                    receiver: to,
                    type,
                    startTime: new Date(),
                });
                const timeout = setTimeout(async () => {
                    const call = activeCalls.get(user._id.toString());
                    if (call && call.status === "ringing") {
                        await Call.findByIdAndUpdate(call.callId, {
                            status: "missed",
                            endTime: new Date(),
                            duration: 0,
                        });
                        activeCalls.delete(user._id.toString());
                        activeCalls.delete(to);
                        emitToUser(to, "call:missed", { callId: call.callId });
                        socket.emit("call:missed", { callId: call.callId });
                    }
                }, 30000);
                activeCalls.set(user._id.toString(), {
                    with: to,
                    type,
                    status: "ringing",
                    callId: newCall._id,
                    timeout,
                    muted: false,
                    cameraOff: false,
                });
                activeCalls.set(to, {
                    with: user._id.toString(),
                    type,
                    status: "ringing",
                    callId: newCall._id,
                    timeout,
                    muted: false,
                    cameraOff: false,
                });
                if (!onlineUsers.has(to)) {
                    clearTimeout(timeout);
                    activeCalls.delete(user._id.toString());
                    activeCalls.delete(to);
                    await Call.findByIdAndUpdate(newCall._id, {
                        status: "missed",
                        endTime: new Date(),
                        duration: 0,
                    });
                    return callback?.({ success: false, message: "User went offline" });
                }
                emitToUser(to, "call-incoming", {
                    from: user._id,
                    username: user.username,
                    profilePhoto: user.profilePhoto,
                    type,
                    callId: newCall._id,
                });
                return callback?.({ success: true, callId: newCall._id });
            } catch (error) {
                return callback?.({ success: false, message: "Call failed" });
            }
        });

        socket.on("call:accept", async ({ from }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== from) return;
            clearTimeout(call.timeout);
            await Call.findByIdAndUpdate(call.callId, {
                status: "connected",
                startTime: new Date(),
            });
            const now = Date.now();
            const myCall = activeCalls.get(user._id.toString());
            if (myCall) { myCall.status = "connected"; myCall.startedAt = now; }
            const theirCall = activeCalls.get(from);
            if (theirCall) { theirCall.status = "connected"; theirCall.startedAt = now; }
            const durationInterval = setInterval(() => {
                const myEntry = activeCalls.get(user._id.toString());
                const theirEntry = activeCalls.get(from);
                if (!myEntry || !theirEntry) { clearInterval(durationInterval); return; }
                const elapsed = Math.floor((Date.now() - myEntry.startedAt) / 1000);
                emitToUser(user._id.toString(), "call:duration", { elapsed, callId: call.callId });
                emitToUser(from, "call:duration", { elapsed, callId: call.callId });
            }, 1000);
            if (myCall) myCall.durationInterval = durationInterval;
            if (theirCall) theirCall.durationInterval = durationInterval;
            emitToUser(from, "call:accepted", {
                by: user._id,
                status: "connected",
                callId: call.callId,
            });
        });

        socket.on("call:peer-connected", ({ to, callId }) => {
            emitToUser(to, "call:peer-connected", {
                callId,
                from: user._id,
            });
        });

        socket.on("call:reject", async ({ from, callId }) => {
            if (callId) {
                await Call.findByIdAndUpdate(callId, {
                    status: "missed",
                    endTime: new Date(),
                    duration: 0,
                });
                const callerEntry = activeCalls.get(from);
                if (callerEntry && callerEntry.callId === callId) {
                    clearTimeout(callerEntry.timeout);
                    activeCalls.delete(from);
                }
                const receiverEntry = activeCalls.get(user._id.toString());
                if (receiverEntry && receiverEntry.callId === callId) {
                    clearTimeout(receiverEntry.timeout);
                    activeCalls.delete(user._id.toString());
                }
                emitToUser(from, "call:missed", { callId });
                return;
            }
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== from) return;
            clearTimeout(call.timeout);
            await Call.findByIdAndUpdate(call.callId, {
                status: "rejected",
                endTime: new Date(),
                duration: 0,
            });
            activeCalls.delete(user._id.toString());
            activeCalls.delete(from);
            emitToUser(from, "call:rejected", {
                by: user._id,
                status: "rejected",
                callId: call.callId,
            });
        });

        socket.on("call:offer", ({ to, offer }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            if (call.status !== "connected") return;
            emitToUser(to, "call:offer", {
                from: user._id,
                offer,
            });
        });

        socket.on("call:answer", ({ to, answer }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            if (call.status !== "connected") return;
            emitToUser(to, "call:answer", {
                from: user._id,
                answer,
            });
        });

        socket.on("call:renegotiate-offer", ({ to, offer }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            if (call.status !== "connected") return;
            emitToUser(to, "call:renegotiate-offer", {
                from: user._id,
                offer,
            });
        });

        socket.on("call:renegotiate-answer", ({ to, answer }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            if (call.status !== "connected") return;
            emitToUser(to, "call:renegotiate-answer", {
                from: user._id,
                answer,
            });
        });

        socket.on("call:ice", ({ to, candidate }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            if (call.status !== "connected") return;
            emitToUser(to, "call:ice", {
                from: user._id,
                candidate,
            });
        });

        socket.on("call:camera-toggle", ({ to, enabled }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            call.cameraOff = !enabled;
            emitToUser(to, "call:camera-toggle", {
                from: user._id,
                enabled,
            });
        });

        socket.on("call:mute-toggle", ({ to, muted }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            call.muted = muted;
            emitToUser(to, "call:mute-toggle", {
                from: user._id,
                muted,
            });
        });

        socket.on("call:screen-share-ended", ({ to }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            if (call.status !== "connected") return;
            emitToUser(to, "call:screen-share-ended", {
                from: user._id,
            });
        });

        socket.on("call:reconnect-offer", async ({ callId, to, offer }) => {
            try {
                const call = await Call.findById(callId);
                if (!call || call.status !== "connected") return;
                const isParticipant =
                    call.caller.toString() === user._id.toString() ||
                    call.receiver.toString() === user._id.toString();
                if (!isParticipant) return;
                const existing = activeCalls.get(user._id.toString());
                const muted = existing?.muted ?? false;
                const cameraOff = existing?.cameraOff ?? false;
                const entry = {
                    with: to,
                    status: "connected",
                    callId: call._id,
                    muted,
                    cameraOff,
                    reconnecting: false,
                    startedAt: existing?.startedAt || Date.now(),
                };
                if (existing?.reconnectTimeout) clearTimeout(existing.reconnectTimeout);
                if (existing?.durationInterval) clearInterval(existing.durationInterval);
                activeCalls.set(user._id.toString(), entry);
                const theirEntry = activeCalls.get(to);
                if (entry.startedAt) {
                    const newInterval = setInterval(() => {
                        const me = activeCalls.get(user._id.toString());
                        const them = activeCalls.get(to);
                        if (!me || !them) { clearInterval(newInterval); return; }
                        const elapsed = Math.floor((Date.now() - (me.startedAt || Date.now())) / 1000);
                        emitToUser(user._id.toString(), "call:duration", { elapsed, callId });
                        emitToUser(to, "call:duration", { elapsed, callId });
                    }, 1000);
                    entry.durationInterval = newInterval;
                    if (theirEntry) theirEntry.durationInterval = newInterval;
                }
                emitToUser(to, "call:reconnect-offer", {
                    from: user._id,
                    offer,
                    callId: call._id,
                    muted,
                    cameraOff,
                });
            } catch (_) {}
        });

        socket.on("call:reconnect-answer", ({ to, answer }) => {
            if (!activeCalls.has(user._id.toString())) return;
            emitToUser(to, "call:reconnect-answer", {
                from: user._id,
                answer,
            });
        });

        socket.on("call:end", async ({ to }) => {
            if (!activeCalls.has(user._id.toString())) return;
            const call = activeCalls.get(user._id.toString());
            if (call.with !== to) return;
            clearTimeout(call.timeout);
            if (call.reconnectTimeout) clearTimeout(call.reconnectTimeout);
            if (call.status === "ringing") {
                await Call.findByIdAndUpdate(call.callId, {
                    status: "missed",
                    endTime: new Date(),
                    duration: 0,
                });
                activeCalls.delete(user._id.toString());
                activeCalls.delete(to);
                emitToUser(to, "call:missed", { callId: call.callId });
                socket.emit("call:missed", { callId: call.callId });
                return;
            }
            if (call.status !== "connected") return;
            if (call.durationInterval) clearInterval(call.durationInterval);
            const peerCall = activeCalls.get(to);
            if (peerCall?.durationInterval) clearInterval(peerCall.durationInterval);
            const callData = await Call.findById(call.callId);
            if (!callData) return;
            const startTime = callData.startTime;
            const endTime = new Date();
            const duration = Math.floor((endTime - startTime) / 1000);
            callData.status = "ended";
            callData.endTime = endTime;
            callData.duration = duration;
            await callData.save();
            activeCalls.delete(user._id.toString());
            activeCalls.delete(to);
            emitToUser(to, "call:ended", {
                by: user._id,
                callId: call.callId,
            });
            // Clean up completed meetings for the direct chat
            try {
                const p2pChat = await Chat.findOne({
                    isGroup: false,
                    "participants.user": { $all: [callData.caller, callData.receiver] },
                });
                if (p2pChat) await Meeting.deleteMany({ chat: p2pChat._id, status: "completed" });
            } catch (_) {}
        });

        socket.on("call:get-active", async (data, callback) => {
            try {
                const calls = await Call.find({
                    $or: [
                        { receiver: user._id, status: "ringing" },
                        { caller: user._id, status: "ringing" },
                        { receiver: user._id, status: "connected" },
                        { caller: user._id, status: "connected" },
                        {
                            isGroup: true,
                            status: "connected",
                            $or: [
                                { joinedUsers: user._id },
                                { participants: user._id },
                            ],
                        },
                    ],
                }).populate("caller receiver", "username profilePhoto")
                  .populate("group", "groupName groupPhoto")
                  .sort({ startTime: -1 });

                const formatted = calls.map((c) => {
                    if (!c.isGroup) {
                        const isCaller = c.caller?._id?.toString() === user._id.toString();
                        const other = isCaller ? c.receiver : c.caller;
                        const otherId = other?._id?.toString();
                        const peerEntry = otherId ? activeCalls.get(otherId) : null;
                        const myEntry = activeCalls.get(user._id.toString());
                        return {
                            callId: c._id,
                            isGroup: false,
                            type: c.type,
                            status: c.status,
                            role: isCaller ? "outgoing" : "incoming",
                            user: other
                                ? { _id: other._id, username: other.username, profilePhoto: other.profilePhoto }
                                : null,
                            otherMuted: peerEntry?.muted ?? false,
                            otherCameraOff: peerEntry?.cameraOff ?? false,
                            myMuted: myEntry?.muted ?? false,
                            myCameraOff: myEntry?.cameraOff ?? false,
                            startedAt: myEntry?.startedAt || null,
                            elapsedSeconds: myEntry?.startedAt ? Math.floor((Date.now() - myEntry.startedAt) / 1000) : 0,
                        };
                    }
                    const groupEntry = activeCalls.get(user._id.toString());
                    const gDuration = groupCallDurations.get(c._id.toString());
                    const isJoined = c.joinedUsers.some((id) => id.toString() === user._id.toString());
                    return {
                        callId: c._id,
                        isGroup: true,
                        isJoined,
                        type: c.type,
                        status: c.status,
                        group: c.group
                            ? { _id: c.group._id, groupName: c.group.groupName, groupPhoto: c.group.groupPhoto }
                            : null,
                        myMuted: groupEntry?.muted ?? false,
                        myCameraOff: groupEntry?.cameraOff ?? false,
                        startedAt: groupEntry?.startedAt || null,
                        elapsedSeconds: gDuration?.startedAt
                            ? Math.floor((Date.now() - gDuration.startedAt) / 1000)
                            : c.startTime && c.status === "connected"
                                ? Math.floor((Date.now() - c.startTime) / 1000)
                                : 0,
                    };
                });

                callback?.({ success: true, calls: formatted });
            } catch (error) {
                callback?.({ success: false, message: error.message });
            }
        });

        // ── Group Call Events ──

        socket.on("group-call:start", async ({ chatId, type }, callback) => {
            try {
                if (!chatId) return callback?.({ success: false, message: "chatId required" });

                const chat = await Chat.findById(chatId);
                if (!chat || !chat.isGroup) return callback?.({ success: false, message: "Invalid group" });

                const now = Date.now();
                const newCall = await Call.create({
                    caller: user._id,
                    isGroup: true,
                    group: chatId,
                    participants: chat.participants.map((p) => p.user),
                    type: type || "video",
                    status: "connected",
                    startTime: new Date(now),
                });

                activeCalls.set(user._id.toString(), {
                    callId: newCall._id,
                    isGroup: true,
                    chatId,
                    muted: false,
                    cameraOff: false,
                    startedAt: now,
                });

                // 30s auto-end if no one joins
                const ringTimer = setTimeout(async () => {
                    try {
                        const freshCall = await Call.findById(newCall._id);
                        if (!freshCall || freshCall.status !== "connected") return;
                        if (freshCall.joinedUsers.length < 2) {
                            freshCall.status = "ended";
                            freshCall.endTime = new Date();
                            freshCall.duration = Math.floor((freshCall.endTime - freshCall.startTime) / 1000);
                            await freshCall.save();
                            clearGroupDurationInterval(newCall._id.toString());
                            clearActiveCallEntries(newCall._id.toString());
                            for (const p of chat.participants) {
                                const pid = (p.user?._id || p.user || p).toString();
                                emitToUser(pid, "group-call:ended", { callId: newCall._id, chatId });
                            }
                        }
                    } catch (e) { console.error("group call ring timer error:", e); }
                    groupCallTimers.delete(newCall._id.toString());
                }, 30000);
                groupCallTimers.set(newCall._id.toString(), ringTimer);

                io.to(chatId).emit("group-call:started", {
                    chatId,
                    callId: newCall._id,
                    startedBy: user._id,
                    username: user.username,
                    type: newCall.type,
                    groupName: chat.groupName,
                    groupPhoto: chat.groupPhoto,
                });

                for (const p of chat.participants) {
                    const pid = (p.user?._id || p.user || p).toString();
                    if (pid === user._id.toString()) continue;
                    emitToUser(pid, "group-call:incoming", {
                        chatId,
                        callId: newCall._id,
                        startedBy: user._id,
                        username: user.username,
                        type: newCall.type,
                        groupName: chat.groupName,
                        groupPhoto: chat.groupPhoto,
                    });
                }

                callback?.({ success: true, callId: newCall._id, groupName: chat.groupName, groupPhoto: chat.groupPhoto });
            } catch (error) {
                callback?.({ success: false, message: "Group call start failed" });
            }
        });

        socket.on("group-call:join", async ({ callId }) => {
            try {
                if (!callId) return;
                const call = await Call.findById(callId);
                if (!call || !call.isGroup) return;

                if (!call.answeredUsers.some((id) => id.toString() === user._id.toString())) {
                    call.answeredUsers.push(user._id);
                }
                if (!call.joinedUsers.some((id) => id.toString() === user._id.toString())) {
                    call.joinedUsers.push(user._id);
                }
                await call.save();

                const existing = activeCalls.get(user._id.toString());
                const muted = existing?.muted ?? false;
                const cameraOff = existing?.cameraOff ?? false;
                if (existing?.reconnectTimeout) clearTimeout(existing.reconnectTimeout);

                const chatId = call.group?.toString() || "";

                activeCalls.set(user._id.toString(), {
                    callId,
                    isGroup: true,
                    chatId,
                    muted,
                    cameraOff,
                });

                if (call.joinedUsers.length >= 2) {
                    const existingTimer = groupCallTimers.get(callId);
                    if (existingTimer) { clearTimeout(existingTimer); groupCallTimers.delete(callId); }
                }

                if (call.joinedUsers.length >= 2 && !groupCallDurations.has(callId)) {
                    const anchorTime = call.startTime?.getTime() || Date.now();
                    groupCallDurations.set(callId, { startedAt: anchorTime });
                    if (chatId) startGroupDurationInterval(callId, chatId);
                }

                if (chatId) {
                    io.to(chatId).emit("group-call:participant-joined", {
                        callId,
                        userId: user._id,
                        username: user.username,
                        muted,
                        cameraOff,
                    });
                } else {
                    for (const pid of call.participants) {
                        const pStr = pid.toString();
                        if (pStr !== user._id.toString()) {
                            emitToUser(pStr, "group-call:participant-joined", {
                                callId,
                                userId: user._id,
                                username: user.username,
                                muted,
                                cameraOff,
                            });
                        }
                    }
                }
            } catch (error) {
                console.error("group-call:join error:", error);
            }
        });

        socket.on("group-call:accept", async ({ callId }) => {
            try {
                if (!callId) return;
                const call = await Call.findById(callId);
                if (!call || !call.isGroup) return;

                if (!call.answeredUsers.some((id) => id.toString() === user._id.toString())) {
                    call.answeredUsers.push(user._id);
                }
                await call.save();
            } catch (error) {
                console.error("group-call:accept error:", error);
            }
        });

        socket.on("group-call:reject", ({ callId }) => {
            console.log(`[GROUP] ${user.username} rejected group call ${callId}`);
        });

        socket.on("group-call:mute-toggle", ({ callId, muted, chatId }) => {
            const entry = activeCalls.get(user._id.toString());
            if (entry && entry.callId === callId) {
                entry.muted = muted;
            }
            const targetRoom = chatId || entry?.chatId;
            if (targetRoom) {
                io.to(targetRoom).emit("group-call:participant-muted", {
                    callId,
                    userId: user._id,
                    muted,
                });
            }
        });

        socket.on("group-call:camera-toggle", ({ callId, cameraOff, chatId }) => {
            const entry = activeCalls.get(user._id.toString());
            if (entry && entry.callId === callId) {
                entry.cameraOff = cameraOff;
            }
            const targetRoom = chatId || entry?.chatId;
            if (targetRoom) {
                io.to(targetRoom).emit("group-call:participant-camera-off", {
                    callId,
                    userId: user._id,
                    cameraOff,
                });
            }
        });

        socket.on("group-call:leave", async ({ callId }) => {
            try {
                if (!callId) return;
                activeCalls.delete(user._id.toString());

                const call = await Call.findById(callId);
                if (!call) return;

                call.joinedUsers = call.joinedUsers.filter(
                    (id) => id.toString() !== user._id.toString(),
                );
                await call.save();

                const chatId = call.group?.toString() || "";
                let participants = call.participants || [];
                let groupName, groupPhoto;

                if (chatId) {
                    const chat = await Chat.findById(chatId);
                    if (chat) {
                        participants = chat.participants || participants;
                        groupName = chat.groupName;
                        groupPhoto = chat.groupPhoto;
                    }
                    io.to(chatId).emit("group-call:participant-left", {
                        callId,
                        userId: user._id,
                        username: user.username,
                        chatId,
                        groupName,
                        groupPhoto,
                        type: call.type,
                    });
                } else {
                    for (const pid of participants) {
                        const pStr = pid.toString();
                        if (pStr !== user._id.toString()) {
                            emitToUser(pStr, "group-call:participant-left", {
                                callId,
                                userId: user._id,
                                username: user.username,
                                chatId: "",
                                groupName: null,
                                groupPhoto: null,
                                type: call.type,
                            });
                        }
                    }
                }

                socket.emit("group-call:participant-left", {
                    callId,
                    userId: user._id,
                    username: user.username,
                    chatId,
                    groupName,
                    groupPhoto,
                    type: call.type,
                });

                if (call.joinedUsers.length === 0) {
                    call.status = "ended";
                    call.endTime = new Date();
                    call.duration = Math.floor((call.endTime - call.startTime) / 1000);
                    await call.save();
                    clearGroupDurationInterval(callId);
                    clearActiveCallEntries(callId);
                    const notifyIds = new Set(participants.map(p => p.user?._id?.toString?.() || p.user?.toString() || p.toString()));
                    for (const pid of notifyIds) {
                        emitToUser(pid, "group-call:ended", { callId, chatId });
                    }
                    // Clean up completed meetings
                    try { await Meeting.deleteMany({ chat: chatId, status: "completed" }); } catch (_) {}
                } else {
                    if (chatId) checkGroupCallSolo(callId, chatId, participants);
                }
            } catch (error) {
                console.error("group-call:leave error:", error);
            }
        });

        socket.on("group-call:end", async ({ callId }) => {
            try {
                if (!callId) return;
                const call = await Call.findById(callId);
                if (!call) return;

                call.status = "ended";
                call.endTime = new Date();
                call.duration = Math.floor((call.endTime - call.startTime) / 1000);
                await call.save();

                const t = groupCallTimers.get(callId);
                if (t) { clearTimeout(t); groupCallTimers.delete(callId); }
                clearGroupDurationInterval(callId);
                clearActiveCallEntries(callId);

                const chatId = call.group?.toString();
                if (chatId) {
                    const chat = await Chat.findById(chatId);
                    const participants = chat?.participants || [];
                    for (const p of participants) {
                        const pid = (p.user?._id || p.user || p).toString();
                        emitToUser(pid, "group-call:ended", { callId, chatId });
                    }
                }
                // Clean up completed meetings for this chat
                try { await Meeting.deleteMany({ chat: chatId, status: "completed" }); } catch (_) {}
            } catch (error) {
                console.error("group-call:end error:", error);
            }
        });

        // ── Add Participants to P2P — upgrade to group call ──
        socket.on("call:add-participants", async ({ callId, participants: newParticipantIds }, callback) => {
            try {
                if (!callId || !newParticipantIds?.length) return callback?.({ success: false, message: "Missing data" });

                const call = await Call.findById(callId);
                if (!call) return callback?.({ success: false, message: "Call not found" });
                if (call.caller.toString() !== user._id.toString() && call.receiver?.toString() !== user._id.toString())
                    return callback?.({ success: false, message: "Not in this call" });

                const originalCaller = call.caller.toString();
                const originalReceiver = call.receiver?.toString();

                // End the original P2P call
                call.status = "ended";
                call.endTime = new Date();
                call.duration = Math.floor((call.endTime - call.startTime) / 1000);
                await call.save();

                clearActiveCallEntries(callId);

                // Create a new group call
                const adderId = user._id.toString();
                const newCall = await Call.create({
                    caller: user._id,
                    isGroup: true,
                    participants: [...new Set([originalCaller, originalReceiver, ...newParticipantIds].filter(Boolean))],
                    type: call.type,
                    status: "connected",
                    startTime: new Date(),
                });

                const roomName = newCall._id.toString();
                const type = call.type || "video";

                // Notify the original P2P partner about the upgrade
                const partnerId = originalCaller === adderId ? originalReceiver : originalCaller;
                if (partnerId && onlineUsers.has(partnerId)) {
                    const partnerToken = await createLiveKitToken(partnerId, roomName, "", "");
                    emitToUser(partnerId, "group-call:upgraded", {
                        callId: newCall._id,
                        chatId: null,
                        type,
                        groupName: null,
                        groupPhoto: null,
                        liveKitToken: partnerToken,
                    });
                }

                // Notify new participants (incoming call from the adder)
                for (const pid of newParticipantIds) {
                    if (pid === adderId) continue;
                    if (!onlineUsers.has(pid)) continue;
                    const token = await createLiveKitToken(pid, roomName, "", "");
                    emitToUser(pid, "group-call:incoming", {
                        chatId: null,
                        callId: newCall._id,
                        startedBy: user._id,
                        username: user.username,
                        type,
                        groupName: null,
                        groupPhoto: null,
                        liveKitToken: token,
                    });
                }

                // Update the caller's activeCalls entry
                activeCalls.set(adderId, {
                    callId: newCall._id,
                    isGroup: true,
                    chatId: null,
                    muted: false,
                    cameraOff: false,
                    startedAt: Date.now(),
                });

                // Generate token for the caller (who triggered this)
                const callerToken = await createLiveKitToken(adderId, roomName, "", "");
                callback?.({ success: true, callId: newCall._id, chatId: null, type, groupName: null, groupPhoto: null, liveKitToken: callerToken });
            } catch (error) {
                console.error("call:add-participants error:", error);
                callback?.({ success: false, message: error.message || "Failed to add participants" });
            }
        });

        // ── Add Participants to Group Call ──
        socket.on("group-call:add-participants", async ({ callId, chatId, participants: newParticipantIds }, callback) => {
            try {
                if (!callId || !newParticipantIds?.length) return callback?.({ success: false, message: "Missing data" });

                const call = await Call.findById(callId);
                if (!call) return callback?.({ success: false, message: "Call not found" });
                if (!call.participants.some(p => p.toString() === user._id.toString()))
                    return callback?.({ success: false, message: "Not in this call" });

                // Add new participants to the call
                const existingIds = new Set(call.participants.map(p => p.toString()));
                const toAdd = newParticipantIds.filter(pid => !existingIds.has(pid));
                if (toAdd.length === 0) return callback?.({ success: false, message: "Already in the call" });

                call.participants.push(...toAdd);
                await call.save();

                // Get the group info for the incoming call notification
                let groupName = null, groupPhoto = null;
                if (chatId) {
                    const chat = await Chat.findById(chatId);
                    if (chat) {
                        groupName = chat.groupName;
                        groupPhoto = chat.groupPhoto;
                    }
                }

                // Notify each new participant
                for (const pid of toAdd) {
                    if (!onlineUsers.has(pid)) continue;
                    const token = await createLiveKitToken(pid, chatId || callId, "", "");
                    emitToUser(pid, "group-call:incoming", {
                        chatId,
                        callId,
                        startedBy: user._id,
                        username: user.username,
                        type: call.type || "video",
                        groupName,
                        groupPhoto,
                        liveKitToken: token,
                    });
                }

                callback?.({ success: true });
            } catch (error) {
                console.error("group-call:add-participants error:", error);
                callback?.({ success: false, message: error.message || "Failed to add participants" });
            }
        });

        // ── Schedule Meeting ────────────────────────────────────
        socket.on("schedule-meeting", async (data, callback) => {
            try {
                const { chatId, title, description, scheduledAt, duration, type } = data;
                if (!chatId || !title || !scheduledAt) {
                    return callback?.({ success: false, message: "chatId, title, and scheduledAt are required" });
                }

                const chat = await Chat.findById(chatId);
                if (!chat) return callback?.({ success: false, message: "Chat not found" });
                if (!chat.participants.some((p) => (p.user?._id || p.user).toString() === user._id.toString())) {
                    return callback?.({ success: false, message: "Not a participant of this chat" });
                }

                const existing = await Meeting.findOne({ chat: chatId, status: "scheduled" });
                if (existing) {
                    return callback?.({ success: false, message: "A meeting is already scheduled for this chat. Please wait for it to complete before scheduling a new one." });
                }

                const meeting = await Meeting.create({
                    chat: chatId,
                    scheduledBy: user._id,
                    title: title.trim(),
                    description: description?.trim() || "",
                    scheduledAt: new Date(scheduledAt),
                    duration: duration || 30,
                    type: type || "audio",
                });

                const full = await Meeting.populate(meeting, { path: "scheduledBy", select: "username fullname profilePhoto" });

                io.to(chatId.toString()).emit("meeting:scheduled", { chatId });

                callback?.({ success: true, data: full });
            } catch (error) {
                console.error("schedule-meeting error:", error);
                callback?.({ success: false, message: error.message || "Failed to schedule meeting" });
            }
        });

        socket.on("disconnect", async () => {
            const activeCall = activeCalls.get(user._id.toString());
            if (activeCall) {
                clearTimeout(activeCall.timeout);

                if (activeCall.isGroup) {
                    try {
                        const call = await Call.findById(activeCall.callId);
                        if (call) {
                            const chatId = call.group?.toString() || "";
                            const chat = chatId ? await Chat.findById(chatId) : null;

                            // If the caller disconnects while call is still ringing (no one joined), end it immediately
                            if (call.caller.toString() === user._id.toString() && call.joinedUsers.length < 2) {
                                call.status = "ended";
                                call.endTime = new Date();
                                call.duration = Math.floor((call.endTime - call.startTime) / 1000);
                                await call.save();

                                const t = groupCallTimers.get(activeCall.callId);
                                if (t) { clearTimeout(t); groupCallTimers.delete(activeCall.callId); }
                                clearGroupDurationInterval(activeCall.callId);
                                clearActiveCallEntries(activeCall.callId);

                                const pList = chat?.participants || [];
                                for (const p of pList) {
                                    const pid = (p.user?._id || p.user || p).toString();
                                    emitToUser(pid, "group-call:ended", { callId: activeCall.callId, chatId });
                                }
                                try { await Meeting.deleteMany({ chat: chatId, status: "completed" }); } catch (_) {}
                                activeCalls.delete(user._id.toString());
                                return;
                            }

                            if (activeCall.reconnectTimeout) clearTimeout(activeCall.reconnectTimeout);
                            activeCall.reconnecting = true;
                            activeCall.reconnectTimeout = setTimeout(async () => {
                                try {
                                    const stillThere = activeCalls.get(user._id.toString());
                                    if (stillThere?.reconnecting) {
                                        const callDoc = await Call.findById(activeCall.callId);
                                        if (callDoc) {
                                            callDoc.joinedUsers = callDoc.joinedUsers.filter(
                                                (id) => id.toString() !== user._id.toString(),
                                            );
                                            await callDoc.save();

                                            const cId = callDoc.group?.toString() || "";

                                            if (cId) {
                                                io.to(cId).emit("group-call:participant-left", {
                                                    callId: activeCall.callId,
                                                    userId: user._id,
                                                });
                                            }
                                            const pList = chat?.participants || [];
                                            if (callDoc.joinedUsers.length === 0) {
                                                callDoc.status = "ended";
                                                callDoc.endTime = new Date();
                                                callDoc.duration = Math.floor((callDoc.endTime - callDoc.startTime) / 1000);
                                                await callDoc.save();
                                                clearGroupDurationInterval(activeCall.callId);
                                                clearActiveCallEntries(activeCall.callId);
                                                for (const p of pList) {
                                                    const pid = (p.user?._id || p.user || p).toString();
                                                    emitToUser(pid, "group-call:ended", { callId: activeCall.callId, chatId: cId });
                                                }
                                                try { await Meeting.deleteMany({ chat: cId, status: "completed" }); } catch (_) {}
                                            } else {
                                                checkGroupCallSolo(activeCall.callId, cId, pList);
                                            }
                                        }
                                        activeCalls.delete(user._id.toString());
                                    }
                                } catch (_) {}
                            }, 60000);
                        }
                    } catch (_) {}
                } else {
                    const otherUser = activeCall.with;
                    if (activeCall.status === "ringing") {
                        const callData = await Call.findById(activeCall.callId);
                        if (callData) {
                            callData.status = "missed";
                            callData.duration = 0;
                            callData.endTime = new Date();
                            await callData.save();
                        }
                        if (otherUser) {
                            emitToUser(otherUser, "call:missed", {
                                callId: activeCall.callId,
                            });
                        }
                        if (otherUser) activeCalls.delete(otherUser);
                        activeCalls.delete(user._id.toString());
                    } else {
                        if (activeCall.durationInterval) clearInterval(activeCall.durationInterval);
                        const peerCall = otherUser ? activeCalls.get(otherUser) : null;
                        if (peerCall?.durationInterval) clearInterval(peerCall.durationInterval);
                        activeCall.reconnecting = true;
                        activeCall.reconnectTimeout = setTimeout(() => {
                            const stillThere = activeCalls.get(user._id.toString());
                            if (stillThere?.reconnecting) {
                                activeCalls.delete(user._id.toString());
                                if (otherUser) activeCalls.delete(otherUser);
                            }
                        }, 60000);
                        if (otherUser) {
                            emitToUser(otherUser, "call:user-disconnected", {
                                userId: user._id,
                                callId: activeCall.callId,
                            });
                        }
                    }
                }
            }
            const userId = user._id.toString();
            if (onlineUsers.has(userId)) {
                const sockets = onlineUsers.get(userId);
                sockets.delete(socket.id);
                if (sockets.size === 0) {
                    onlineUsers.delete(userId);
                    const time = new Date();
                    lastSeen.set(userId, time);
                    io.emit("lastSeenUpdate", {
                        userId,
                        lastSeen: time,
                    });
                }
            }
            io.emit("onlineUsers", Array.from(onlineUsers.keys()));
        });
    });
};
