import { User } from "../models/user.model.js";
import { Chat } from "../models/chat.model.js";
import { Message } from "../models/message.model.js";
import { Call } from "../models/call.model.js";
import { APIresponse } from "../utils/api-response.js";
import { APIerror } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";

const getCallHistory = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const calls = await Call.find({
        $or: [
            { caller: userId },
            { receiver: userId },
            { participants: userId },
        ],
    })
        .populate("caller", "username profilePhoto")
        .populate("receiver", "username profilePhoto")
        .populate("group", "groupName groupPhoto")
        .sort({ startTime: -1 });
    const callHistory = [];
    for (const call of calls) {
        if (!call.isGroup) {
            const isCaller = call.caller._id.toString() === userId.toString();
            const otherUser = isCaller ? call.receiver : call.caller;
            callHistory.push({
                callId: call._id,
                isGroup: false,
                type: call.type,
                status: call.status,
                startTime: call.startTime,
                duration: call.duration,
                role: isCaller ? "outgoing" : "incoming",
                user: {
                    _id: otherUser?._id,
                    username: otherUser?.username,
                    profilePhoto: otherUser.profilePhoto,
                },
            });
        } else {
            const isCaller = call.caller._id.toString() === userId.toString();
            const userAnswered = call.answeredUsers.some(
                (id) => id.toString() === userId.toString(),
            );
            const hadMultipleParticipants = (call.answeredUsers?.length || 0) >= 2;
            const hasGroup = call.group?._id;
            callHistory.push({
                callId: call._id,
                isGroup: true,
                type: call.type,
                status: userAnswered && hadMultipleParticipants
                    ? "ended"
                    : "missed",
                startTime: call.startTime,
                duration: call.duration,
                role: isCaller ? "outgoing" : "incoming",
                ...(hasGroup
                    ? {
                        group: {
                            _id: call.group._id,
                            groupName: call.group.groupName,
                            groupPhoto: call.group.groupPhoto,
                        },
                    }
                    : {
                        caller: {
                            _id: call.caller._id,
                            username: call.caller.username,
                            profilePhoto: call.caller.profilePhoto,
                        },
                    }
                ),
                participants: call.participants,
                answeredUsers: call.answeredUsers,
                joinedUsers: call.joinedUsers,
            });
        }
    }
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                callHistory,
                "Call hsitory fetched successfully",
            ),
        );
});

const getUserAnalytics = asyncHandler(async (req, res) => {
    const userId = req.user._id;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const chatIds = await Chat.find({ "participants.user": userId }).distinct("_id");
    const messages = await Message.find({
        $or: [{ sender: userId }, { chat: { $in: chatIds } }],
        createdAt: { $gte: todayStart, $lte: todayEnd },
    });
    const totalMessages = messages.length;
    const totalMessagesSent = messages.filter(
        (message) => message.sender.toString() === userId.toString(),
    ).length;
    const totalMessagesReceived = totalMessages - totalMessagesSent;
    const privateChats = await Chat.find({
        "participants.user": userId,
        isGroup: false,
    }).populate("participants.user", "_id username");
    let maxPrivateChatMessages = 0;
    let mostActivePrivateChat = null;
    for (const privateChat of privateChats) {
        const otherParticipant = privateChat.participants.find(
            (p) => p.user.toString() !== userId.toString(),
        );
        const otherUser = otherParticipant?.user;
        const count = await Message.countDocuments({
            chat: privateChat._id,
            createdAt: { $gte: todayStart, $lte: todayEnd },
        });
        if (count > maxPrivateChatMessages) {
            maxPrivateChatMessages = count;
            mostActivePrivateChat = {
                _id: otherUser?._id,
                username: otherUser?.username,
                messageCount: maxPrivateChatMessages,
            };
        }
    }
    const groupChats = await Chat.find({
        "participants.user": userId,
        isGroup: true,
    });
    let maxGroupChatMessages = 0;
    let mostActiveGroupChat = null;
    for (const groupChat of groupChats) {
        const count = await Message.countDocuments({
            chat: groupChat._id,
            createdAt: { $gte: todayStart, $lte: todayEnd },
        });
        if (count > maxGroupChatMessages) {
            maxGroupChatMessages = count;
            mostActiveGroupChat = {
                _id: groupChat._id,
                groupName: groupChat.groupName,
                messageCount: maxGroupChatMessages,
            };
        }
    }

    const calls = await Call.find({
        $or: [
            { caller: userId },
            { receiver: userId },
            { participants: userId },
        ],
        startTime: { $gte: todayStart, $lte: todayEnd },
    })
        .populate("caller", "_id")
        .populate("receiver", "_id")
        .populate("group", "_id groupName");
    let totalCalls = 0,
        totalPrivateCalls = 0,
        totalGroupCalls = 0,
        totalOutgoingCalls = 0,
        totalIncomingCalls = 0,
        totalAnsweredCalls = 0,
        totalMissedCalls = 0,
        totalDuration = 0,
        mostActivePrivateCall = null,
        mostActiveGroupCall = null;
    const privateCallsDuration = new Map();
    const groupCallsDuration = new Map();
    for (const call of calls) {
        totalCalls++;
        if (!call.isGroup) {
            totalPrivateCalls++;
            if (call.status === "missed") {
                totalMissedCalls++;
            } else if (call.status === "ended") {
                totalAnsweredCalls++;
                totalDuration += call.duration;
                const otherUser =
                    call.caller._id.toString() === userId.toString()
                        ? call.receiver._id.toString()
                        : call.caller._id.toString();
                privateCallsDuration.set(
                    otherUser,
                    (privateCallsDuration.get(otherUser) || 0) + call.duration,
                );
            }
        } else {
            totalGroupCalls++;
            const userAnswered = call.answeredUsers.some(
                (id) => id.toString() === userId.toString(),
            );
            const hadMultipleParticipants = (call.answeredUsers?.length || 0) >= 2;
            if (
                !userAnswered ||
                !hadMultipleParticipants
            ) {
                totalMissedCalls++;
            } else if (
                userAnswered &&
                hadMultipleParticipants &&
                call.status === "ended"
            ) {
                totalAnsweredCalls++;
                totalDuration += call.duration;
            }
            groupCallsDuration.set(
                call.group._id.toString(),
                (groupCallsDuration.get(call.group._id.toString()) || 0) +
                    call.duration,
            );
        }
        if (call.caller._id.toString() === userId.toString()) {
            totalOutgoingCalls++;
        } else {
            totalIncomingCalls++;
        }
    }
    let maxPrivateCallDuration = 0;
    for (const [id, duration] of privateCallsDuration) {
        if (duration > maxPrivateCallDuration) {
            const otherUser = await User.findById(id).select("_id username");
            maxPrivateCallDuration = duration;
            mostActivePrivateCall = {
                _id: otherUser._id,
                username: otherUser.username,
                callDuration: maxPrivateCallDuration,
            };
        }
    }
    let maxGroupCallDuration = 0;
    for (const [id, duration] of groupCallsDuration) {
        if (duration > maxGroupCallDuration) {
            const group = await Chat.findById(id).select("_id groupName");
            maxGroupCallDuration = duration;
            mostActiveGroupCall = {
                _id: group._id,
                groupName: group.groupName,
                callDuration: maxGroupCallDuration,
            };
        }
    }

    const userAnalytics = {
        totalMessages,
        totalMessagesSent,
        totalMessagesReceived,
        totalPrivateChats: privateChats.length,
        mostActivePrivateChat,
        totalGroupChats: groupChats.length,
        mostActiveGroupChat,
        totalCalls,
        totalPrivateCalls,
        totalGroupCalls,
        totalOutgoingCalls,
        totalIncomingCalls,
        totalAnsweredCalls,
        totalMissedCalls,
        totalDuration,
        mostActivePrivateCall,
        mostActiveGroupCall,
    };

    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                userAnalytics,
                "User analytics fetched successfully",
            ),
        );
});

const getPerChatAnalytics = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId } = req.body;

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const chat = await Chat.findById(chatId);
    if (
        !chat ||
        !chat.participants.some((p) => p.user.toString() === userId.toString())
    ) {
        throw new APIerror(
            403,
            "Not authorized to get analytics of a chat you are not part of",
        );
    }
    const totalMessages = await Message.countDocuments({
        chat: chatId,
    });
    const totalMessagesSent = await Message.countDocuments({
        chat: chatId,
        sender: userId,
    });
    const totalMessagesReceived = totalMessages - totalMessagesSent;
    let totalCalls = 0,
        totalOutgoingCalls = 0,
        totalIncomingCalls = 0,
        totalMissedCalls = 0,
        totalDuration = 0;
    if (!chat.isGroup) {
        const otherParticipant = chat.participants.find(
            (p) => p.user.toString() !== userId.toString(),
        );
        const otherUserId = otherParticipant?.user;
        const calls = await Call.find({
            $or: [
                { caller: userId, receiver: otherUserId },
                { caller: otherUserId, receiver: userId },
            ],
        });
        for (const call of calls) {
            totalCalls++;
            if (call.caller.toString() === userId.toString()) {
                totalOutgoingCalls++;
            } else {
                totalIncomingCalls++;
            }
            if (call.status === "missed") {
                totalMissedCalls++;
            }
            if (call.status === "ended") {
                totalDuration += call.duration;
            }
        }
    } else {
        const calls = await Call.find({
            group: chatId,
        });
        for (const call of calls) {
            totalCalls++;
            if (call.caller.toString() === userId.toString()) {
                totalOutgoingCalls++;
            } else {
                totalIncomingCalls++;
            }
            const userAnswered = call.answeredUsers.some(
                (id) => id.toString() === userId.toString(),
            );
            const hadMultipleParticipants = (call.answeredUsers?.length || 0) >= 2;
            if (
                !userAnswered ||
                !hadMultipleParticipants
            ) {
                totalMissedCalls++;
            } else if (
                userAnswered &&
                hadMultipleParticipants &&
                call.status === "ended"
            ) {
                totalDuration += call.duration;
            }
        }
    }

    const perChatAnalytics = {
        totalMessages,
        totalMessagesSent,
        totalMessagesReceived,
        totalCalls,
        totalOutgoingCalls,
        totalIncomingCalls,
        totalMissedCalls,
        totalDuration,
    };

    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                perChatAnalytics,
                "Per chat analytics fetched successfully",
            ),
        );
});

export { getCallHistory, getUserAnalytics, getPerChatAnalytics };
