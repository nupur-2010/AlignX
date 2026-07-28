import { User } from "../models/user.model.js";
import { Chat } from "../models/chat.model.js";
import { Message } from "../models/message.model.js";
import { Board } from "../models/board.model.js";
import { APIresponse } from "../utils/api-response.js";
import { APIerror } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import { generateAIsummary } from "../utils/groqai.js";

const getChatById = asyncHandler(async (req, res) => {
    const { chatId } = req.params;
    if (!chatId) {
        throw new APIerror(404, "Chat ID not found");
    }
    const chat = await Chat.findById(chatId).populate(
        "participants.user",
        "username fullname profilePhoto bio location",
    );
    if (!chat) {
        throw new APIerror(404, "Chat not found");
    }
    return res
        .status(200)
        .json(new APIresponse(200, chat, "Chat found successfully"));
});

const getChat = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const cleanId = (id) => id?.trim();
    let otherUserId = cleanId(req.params.otherUserId);
    if (!otherUserId) {
        throw new APIerror(404, "User ID not found");
    }
    const otherUser = await User.findById(otherUserId);
    if (!otherUser) {
        throw new APIerror(404, "User not found");
    }
    if (
        !req.user.friends.some((id) => id.toString() === otherUserId.toString())
    ) {
        throw new APIerror(
            400,
            "Cannot get chat for users who are not friends",
        );
    }
    if (
        req.user.blockedUsers.some(
            (id) => id.toString() === otherUserId.toString(),
        ) ||
        otherUser.blockedUsers.some((id) => id.toString() === userId.toString())
    ) {
        throw new APIerror(400, "Cannot get chat for blocked users");
    }
    let chat = await Chat.findOne({
        isGroup: false,
        "participants.user": { $all: [userId, otherUserId] },
    }).populate("participants.user", "username fullname profilePhoto bio location");
    if (chat) {
        return res
            .status(200)
            .json(new APIresponse(200, chat, "Chat found successfully"));
    }
    chat = await Chat.create({
        participants: [
            { user: userId, joinedAt: new Date() },
            { user: otherUserId, joinedAt: new Date() },
        ],
    });
    chat = await chat.populate(
        "participants.user",
        "username fullname profilePhoto bio location",
    );
    return res
        .status(200)
        .json(new APIresponse(200, chat, "Chat created successfully"));
});

const getMyChats = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const chats = await Chat.find({
        "participants.user": userId,
    })
        .populate("participants.user", "username profilePhoto")
        .populate({
            path: "lastMessage",
            populate: {
                path: "sender",
                select: "username profilePhoto",
            },
        })
        .sort({ updatedAt: -1 });

    const chatsWithUnread = await Promise.all(chats.map(async (chat) => {
        const unreadCount = await Message.countDocuments({
            chat: chat._id,
            sender: { $ne: userId },
            seenBy: { $ne: userId },
        });
        const boardCount = await Board.countDocuments({ chatId: chat._id });
        return { ...chat.toObject(), unreadCount, boardCount };
    }));

    return res
        .status(200)
        .json(new APIresponse(200, chatsWithUnread, "All chats fetched successfully"));
});

const getChatMessages = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const cleanId = (id) => id?.trim();
    let chatId = cleanId(req.params.chatId);
    const limit = 20;
    const before = req.query.before;
    if (!chatId) {
        throw new APIerror(404, "Chat Id not found");
    }
    const chat = await Chat.findById(chatId);
    if (!chat) {
        throw new APIerror(404, "Chat not found");
    }
    if (!chat.participants.some((p) => p.user.toString() === userId.toString())) {
        throw new APIerror(403, "You are not authorized to enter this chat");
    }
    const query = {
        chat: chatId,
        deleteFor: { $ne: userId },
        createdAt: { $gte: chat.participants.find((p) => p.user.toString() === userId.toString()).joinedAt },
    };
    if (before) {
        query._id = { $lt: before };
    }
    let messages = await Message.find(query)
        .sort({ createdAt: -1 })
        .limit(limit)
        .populate("sender", "username fullname profilePhoto bio location")
        .populate("replyTo")
        .populate("reactions.user", "username fullname");
    messages = messages.reverse();
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                messages,
                "Chat messages fetched successfully",
            ),
        );
});

const createGroup = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    let { groupName, groupDescription, members } = req.body;
    let groupPhoto;
    if (req.file && req.file.path) {
        groupPhoto = req.file.path;
    } else if (req.body.groupPhoto && typeof req.body.groupPhoto === "string" && req.body.groupPhoto.trim()) {
        groupPhoto = req.body.groupPhoto;
    }
    if (typeof members === "string") {
        try { members = JSON.parse(members); } catch { members = []; }
    }
    if (!groupName || !members || members.length < 2) {
        throw new APIerror(
            400,
            "Group name and atleast 2 other members are required",
        );
    }
    for (let memberId of members) {
        const member = await User.findById(memberId);
        if (!member) {
            throw new APIerror(404, "Member not found");
        }
        if (
            !req.user.friends.some(
                (id) => id.toString() === memberId.toString(),
            )
        ) {
            throw new APIerror(
                400,
                "You cannot add members who are not your friends",
            );
        }
        if (
            req.user.blockedUsers.some(
                (id) => id.toString() === memberId.toString(),
            ) ||
            member.blockedUsers.some(
                (id) => id.toString() === userId.toString(),
            )
        ) {
            throw new APIerror(
                400,
                "You cannot add members who you have blocked or who have blocked you",
            );
        }
    }
    const allMembers = [...new Set([...members, userId.toString()])];
    const group = await Chat.create({
        participants: allMembers.map(m => ({ user: m, joinedAt: new Date() })),
        isGroup: true,
        groupName: groupName,
        groupPhoto: groupPhoto || "https://placehold.co/200",
        groupDescription: groupDescription || "-",
        admins: [userId],
    });
    await group.populate("participants.user", "username profilePhoto");

    // Emit via socket.io using global io instance from index.js
    if (global.io) {
        console.log("📡 Emitting group-created via global.io to:", allMembers);
        allMembers.forEach(memberId => {
            global.io.to(memberId.toString()).emit("group-created", { group: group.toObject() });
        });
    } else {
        console.log("❌ global.io is undefined");
    }

    return res
        .status(200)
        .json(new APIresponse(200, group, "New group created successfully"));
});

const updateGroupInfo = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId, groupName, groupDescription } = req.body;
    const groupPhoto = req.file?.path || req.body.groupPhoto;
    if (!chatId) {
        throw new APIerror(404, "Chat Id not found");
    }
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isGroup) {
        throw new APIerror(404, "Chat not found");
    }
    if (!chat.admins.some((id) => id.toString() === userId.toString())) {
        throw new APIerror(
            403,
            "You are not authorized to change this group info",
        );
    }
    if (groupName) chat.groupName = groupName;
    if (groupPhoto) chat.groupPhoto = groupPhoto;
    if (groupDescription !== undefined) chat.groupDescription = groupDescription || "-";
    await chat.save();
    const updatedChat = await chat.populate("participants.user", "username fullname profilePhoto bio location");
    if (global.io) {
        global.io.to(chatId).emit("group-updated", { chatId, updatedGroup: updatedChat });
    }
    return res
        .status(200)
        .json(new APIresponse(200, updatedChat, "Group info updated successfully"));
});

const addMember = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId, memberId } = req.body;
    if (!chatId || !memberId) {
        throw new APIerror(404, "Chat ID or Member ID not found");
    }
    const chat = await Chat.findById(chatId);
    const member = await User.findById(memberId);
    if (!chat || !member || !chat.isGroup) {
        throw new APIerror(404, "Chat or Member not found");
    }
    if (!chat.admins.some((id) => id.toString() === userId.toString())) {
        throw new APIerror(
            403,
            "You are not authorized to add member to this group",
        );
    }
    if (!req.user.friends.some((id) => id.toString() === memberId.toString())) {
        throw new APIerror(
            400,
            "You cannot add members who are not your friends",
        );
    }
    if (
        req.user.blockedUsers.some(
            (id) => id.toString() === memberId.toString(),
        ) ||
        member.blockedUsers.some((id) => id.toString() === userId.toString())
    ) {
        throw new APIerror(
            400,
            "You cannot add members who you have blocked or who have blocked you",
        );
    }
    if (chat.participants.some((p) => p.user.toString() === memberId.toString())) {
        throw new APIerror(400, "This member is already in the group");
    }
    chat.participants.push({ user: memberId, joinedAt: new Date() });
    await chat.save();
    const updatedChat = await Chat.findById(chatId).populate("participants.user", "username fullname profilePhoto");

    // Emit member-added to all group members
    if (global.io) {
        global.io.to(chatId).emit("member-added", {
            chatId,
            addedUserId: memberId,
            addedBy: userId,
            updatedMembers: updatedChat.participants,
            memberCount: updatedChat.participants.length,
        });
    }

    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                { participants: updatedChat.participants, memberCount: updatedChat.participants.length },
                "Member added to the group successfully",
            ),
        );
});

const makeAdmin = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId, memberId } = req.body;
    if (!chatId || !memberId) {
        throw new APIerror(404, "Chat ID or Member ID not found");
    }
    const chat = await Chat.findById(chatId);
    const member = await User.findById(memberId);
    if (!chat || !member || !chat.isGroup) {
        throw new APIerror(404, "Chat or Member not found");
    }
    if (!chat.admins.some((id) => id.toString() === userId.toString())) {
        throw new APIerror(
            403,
            "You are not authorized to add member to this group",
        );
    }
    if (
        !chat.participants.some((p) => p.user.toString() === memberId.toString())
    ) {
        throw new APIerror(400, "This member is not in the group");
    }
    if (chat.admins.some((id) => id.toString() === memberId.toString())) {
        throw new APIerror(400, "This member is already an admin of the group");
    }
    chat.admins.push(memberId);
    await chat.save();
    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                chat.admins,
                "Member made admin of the group successfully",
            ),
        );
});

const leaveGroup = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId } = req.body;
    if (!chatId) {
        throw new APIerror(404, "Chat Id not found");
    }
    const chat = await Chat.findById(chatId);
    if (!chat || !chat.isGroup) {
        throw new APIerror(404, "Chat not found");
    }
    if (!chat.participants.some((p) => p.user.toString() === userId.toString())) {
        throw new APIerror(400, "You are not a member of this group");
    }
    chat.participants = chat.participants.filter(
        (p) => p.user.toString() !== userId.toString(),
    );
    chat.admins = chat.admins.filter(
        (id) => id.toString() !== userId.toString(),
    );
    if (chat.participants.length === 0) {
        await chat.deleteOne();
        return res
            .status(200)
            .json(
                new APIresponse(
                    200,
                    {},
                    "Group deleted as no participants left",
                ),
            );
    }
    if (chat.admins.length === 0) {
        chat.admins.push(chat.participants[0].user);
    }
    await chat.save();
    return res
        .status(200)
        .json(
            new APIresponse(200, chat.participants, "Left group successfully"),
        );
});

const removeFromGroup = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId, memberId } = req.body;
    if (!chatId || !memberId) {
        throw new APIerror(404, "Chat ID or Member ID not found");
    }
    const chat = await Chat.findById(chatId);
    const member = await User.findById(memberId);
    if (!chat || !member || !chat.isGroup) {
        throw new APIerror(404, "Chat or Member not found");
    }
    if (!chat.admins.some((id) => id.toString() === userId.toString())) {
        throw new APIerror(
            403,
            "You are not authorized to remove member from this group",
        );
    }
    if (
        !chat.participants.some((p) => p.user.toString() === memberId.toString())
    ) {
        throw new APIerror(400, "This member is not in the group");
    }
    chat.participants = chat.participants.filter(
        (p) => p.user.toString() !== memberId.toString(),
    );
    chat.admins = chat.admins.filter(
        (id) => id.toString() !== memberId.toString(),
    );
    await chat.save();
    const updatedChat = await Chat.findById(chatId).populate("participants.user", "username fullname profilePhoto");

    // Emit member-removed to all group members
    if (global.io) {
        global.io.to(chatId).emit("member-removed", {
            chatId,
            removedUserId: memberId,
            removedBy: userId,
            updatedMembers: updatedChat.participants,
            memberCount: updatedChat.participants.length,
        });
        // Also notify the removed user individually
        global.io.to(memberId.toString()).emit("removed-from-group", {
            chatId,
            groupName: chat.groupName,
        });
    }

    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                { participants: updatedChat.participants, memberCount: updatedChat.participants.length },
                "Member removed from group successfully",
            ),
        );
});

const removeFromAdmin = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId, memberId } = req.body;
    if (!chatId || !memberId) {
        throw new APIerror(404, "Chat ID or Member ID not found");
    }
    const chat = await Chat.findById(chatId);
    const member = await User.findById(memberId);
    if (!chat || !member || !chat.isGroup) {
        throw new APIerror(404, "Chat or Member not found");
    }
    if (!chat.admins.some((id) => id.toString() === userId.toString())) {
        throw new APIerror(
            403,
            "You are not authorized to remove from admin in this group",
        );
    }
    if (
        !chat.participants.some((p) => p.user.toString() === memberId.toString())
    ) {
        throw new APIerror(400, "This member is not in the group");
    }
    if (!chat.admins.some((id) => id.toString() === memberId.toString())) {
        throw new APIerror(400, "This member is not an admin of the group");
    }
    chat.admins = chat.admins.filter((id) => id.toString() !== memberId.toString());
    await chat.save();
    const updatedChat = await Chat.findById(chatId).populate("participants.user", "username fullname profilePhoto");

    // Emit admin-removed to all group members
    if (global.io) {
        global.io.to(chatId).emit("admin-removed", {
            chatId,
            removedAdminId: memberId,
            removedBy: userId,
            updatedAdmins: chat.admins,
            updatedMembers: updatedChat.participants,
        });
    }

    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                { admins: chat.admins, participants: updatedChat.participants },
                "Member removed from admin successfully",
            ),
        );
});

const getUnreadSummary = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId } = req.params;

    if (!chatId) {
        throw new APIerror(404, "Chat ID not found");
    }

    const chat = await Chat.findById(chatId);
    if (!chat) {
        throw new APIerror(404, "Chat not found");
    }

    if (!chat.participants.some((p) => p.user.toString() === userId.toString())) {
        throw new APIerror(
            403,
            "You are not authorized to get summary of chats you are not a part of",
        );
    }

    const unreadMessages = await Message.find({
        chat: chatId,
        seenBy: { $ne: userId },
        deleteFor: { $ne: userId },
    })
        .populate("sender", "username")
        .sort({ createdAt: 1 })
        .limit(200);

    if (unreadMessages.length < 12) {
        return res
            .status(200)
            .json(
                new APIresponse(
                    200,
                    { summary: null },
                    "Unread messages less than 12 so cannot give summary",
                ),
            );
    }

    const lastTime = unreadMessages[unreadMessages.length - 1].createdAt;

    if (!Array.isArray(chat.aiSummaries)) {
        chat.aiSummaries = [];
    }

    const cached = chat.aiSummaries.find(
        (s) =>
            s.user.toString() === userId.toString() &&
            s.lastMessageAt?.getTime() === lastTime.getTime(),
    );

    if (cached) {
        return res
            .status(200)
            .json(
                new APIresponse(200, { summary: cached.summary }, "Cached summary"),
            );
    }

    let summary = await generateAIsummary(unreadMessages);

    if (!summary) {
        throw new APIerror(500, "AI summary returned empty response");
    }

    chat.aiSummaries = chat.aiSummaries.filter(
        (s) => s.user.toString() !== userId.toString(),
    );
    chat.aiSummaries.push({
        user: userId,
        lastMessageAt: lastTime,
        summary,
    });

    await chat.save();

    return res
        .status(200)
        .json(
            new APIresponse(
                200,
                { summary },
                "New AI summary for chat generated successfully",
            ),
        );
});

export {
    getChatById,
    getChat,
    getMyChats,
    getChatMessages,
    createGroup,
    updateGroupInfo,
    addMember,
    makeAdmin,
    leaveGroup,
    removeFromGroup,
    removeFromAdmin,
    getUnreadSummary,
};
