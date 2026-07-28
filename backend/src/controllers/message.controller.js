import { User } from "../models/user.model.js";
import { Chat } from "../models/chat.model.js";
import { Message } from "../models/message.model.js";
import { APIresponse } from "../utils/api-response.js";
import { APIerror } from "../utils/api-error.js";
import { asyncHandler } from "../utils/async-handler.js";
import cloudinary from "../utils/cloudinary.js";
import { generateEmbedding } from "../utils/embedding.js";
import { rewriteQuery } from "../utils/groqai.js";
import mongoose from "mongoose";

const sendMessage = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const cleanId = (id) => id?.trim();
    let chatId = cleanId(req.params.chatId);
    if (!chatId) {
        throw new APIerror(404, "Chat Id not found");
    }
    const chat = await Chat.findById(chatId);
    if (!chat) {
        throw new APIerror(404, "Chat not found");
    }
    const { text, replyTo } = req.body;
    let type = "text";
    let fileUrl = null;
    let fileName = null;
    let fileSize = null;
    let filePublicId = null;
    if (req.file) {
        fileUrl = req.file.path;
        fileName = req.file.originalname;
        fileSize = req.file.size;
        filePublicId = req.file.filename || req.file.public_id;
        if (req.file.mimetype.startsWith("image")) {
            type = "image";
        } else if (req.file.mimetype.startsWith("video")) {
            type = "video";
        } else if (req.file.mimetype.startsWith("audio")) {
            type = "audio";
        } else {
            type = "file";
        }
    }
    if ((!text || !text.trim()) && !fileUrl) {
        throw new APIerror(
            400,
            "Message content is required for sending message",
        );
    }
    if (!chat.participants.some((p) => p.user.toString() === userId.toString())) {
        throw new APIerror(403, "You are not authorized to enter this chat");
    }
    if (!chat.isGroup) {
        const otherParticipant = chat.participants.find(
            (p) => p.user.toString() !== userId.toString(),
        );
        const otherUserId = otherParticipant.user;
        const otherUser = await User.findById(otherUserId);
        if (
            !req.user.friends.some(
                (id) => id.toString() === otherUserId.toString(),
            )
        ) {
            throw new APIerror(
                400,
                "Cannot send message for users who are not friends",
            );
        }
        if (
            req.user.blockedUsers.some(
                (id) => id.toString() === otherUserId.toString(),
            ) ||
            otherUser.blockedUsers.some(
                (id) => id.toString() === userId.toString(),
            )
        ) {
            throw new APIerror(400, "Cannot send message for blocked users");
        }
    }
    const message = await Message.create({
        chat: chatId,
        sender: userId,
        type,
        text: text || null,
        fileUrl,
        fileName,
        fileSize,
        filePublicId,
        replyTo,
        seenBy: [userId],
    });
    await Chat.findByIdAndUpdate(chatId, {
        lastMessage: message._id,
    });
    await message.populate("sender", "username profilePhoto");
    await message.populate("reactions.user", "username fullname");
    if (text?.trim()) {
        generateEmbedding(text)
        .then((embedding) => {
            if (embedding) {
            Message.updateOne(
                { _id: message._id },
                { $set: { embedding } }
            ).exec();
            }
        })
        .catch((err) => console.error("Background embedding error:", err));
    }
    return res
        .status(200)
        .json(new APIresponse(200, message, "Message sent successfully"));
});

const markAsSeen = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const cleanId = (id) => id?.trim();
    let chatId = cleanId(req.params.chatId);
    if (!chatId) {
        throw new APIerror(404, "Chat Id not found");
    }
    const chat = await Chat.findById(chatId);
    if (!chat) {
        throw new APIerror(404, "Chat not found");
    }
    await Message.updateMany(
        {
            chat: chatId,
            sender: { $ne: userId },
            seenBy: { $ne: userId },
        },
        {
            $addToSet: { seenBy: userId },
            status: "seen",
        },
    );
    return res
        .status(200)
        .json(new APIresponse(200, {}, "Messages marked as seen"));
});

const deleteMessage = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { messageId, type } = req.body;
    if (!messageId) {
        throw new APIerror(404, "Message ID not found");
    }
    const message = await Message.findById(messageId);
    if (!message) {
        throw new APIerror(404, "Message not found");
    }
    if (type === "everyone") {
        if (message.sender.toString() !== userId.toString()) {
            throw new APIerror(
                403,
                "You are not authorized to delete this message for everyone",
            );
        }
        if (message.filePublicId) {
            try {
                await cloudinary.uploader.destroy(message.filePublicId);
            } catch (error) {
                throw new APIerror(
                    400,
                    "Error occured while deleting from cloudinary",
                );
            }
        }
        await Message.findByIdAndUpdate(messageId, {
            type: "text",
            text: "This message was deleted",
            fileUrl: null,
            fileName: null,
            fileSize: null,
            filePublicId: null,
        });
    } else {
        await Message.findByIdAndUpdate(messageId, {
            $addToSet: { deleteFor: userId },
        });
    }
    return res
        .status(200)
        .json(new APIresponse(200, {}, "Message deleted successfully"));
});

const editMessage = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { messageId, newText } = req.body;
    if (!messageId) {
        throw new APIerror(404, "Message ID not found");
    }
    const message = await Message.findById(messageId);
    if (!message) {
        throw new APIerror(404, "Message not found");
    }
    if (message.sender.toString() !== userId.toString()) {
        throw new APIerror(403, "You are not authorized to edit this message");
    }
    if (!newText || !newText.trim()) {
        throw new APIerror(
            400,
            "Message content is required for sending message",
        );
    }
    message.text = newText;
    message.edited = true;
    await message.save();
    await message.populate("sender", "username profilePhoto");
    return res
        .status(200)
        .json(new APIresponse(200, message, "Message edited successfully"));
});

const reactOnMessage = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { messageId, emoji } = req.body;
    if (!messageId) {
        throw new APIerror(404, "Message ID not found");
    }
    const message = await Message.findById(messageId);
    if (!message) {
        throw new APIerror(404, "Message not found");
    }
    const reactionExists = message.reactions.find(
        (reaction) => reaction.user.toString() === userId.toString(),
    );
    if (reactionExists) {
        reactionExists.emoji = emoji;
    } else {
        message.reactions.push({
            user: userId,
            emoji,
        });
    }
    await message.save();
    const populatedMessage = await Message.findById(messageId)
        .populate("sender", "username fullname")
        .populate("reactions.user", "username fullname");
    return res
        .status(200)
        .json(new APIresponse(200, populatedMessage, "Reacted on message successfully"));
});

const searchMessages = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId, q, page = 1, limit = 20 } = req.query;
    if (!chatId || !q?.trim()) {
        throw new APIerror(404, "Chat ID or Query not found");
    }
    const chat = await Chat.findById(chatId);
    if (!chat) {
        throw new APIerror(404, "Chat not found");
    }
    if (!chat.participants.some((p) => p.user.toString() === userId.toString())) {
        throw new APIerror(
            403,
            "You are not authorized to search messages in a chat you are not part of",
        );
    }
    const escapedQ = q.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(escapedQ, "i");
    const skip = (page - 1) * limit;
    const messages = await Message.find({
        chat: chatId,
        deleteFor: { $ne: userId },
        text: { $regex: regex },
    })
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(Number(limit))
        .populate("sender", "username profilePhoto")
        .populate("replyTo");
    const total = await Message.countDocuments({
        chat: chatId,
        deleteFor: { $ne: userId },
        text: { $regex: regex },
    });
    return res.status(200).json(
        new APIresponse(
            200,
            {
                messages,
                pagination: {
                    page: Number(page),
                    limit: Number(limit),
                    total,
                    hasMore: skip + messages.length < total,
                },
            },
            "Message found successfully",
        ),
    );
});

const semanticSearchMessages = asyncHandler(async (req, res) => {
    const userId = req.user._id;
    const { chatId, q } = req.query;
    if (!chatId || !q?.trim()) {
        throw new APIerror(404, "Chat ID or Query not found");
    }
    const chat = await Chat.findById(chatId);
    if (!chat) {
        throw new APIerror(404, "Chat not found");
    }
    if (!chat.participants.some((p) => p.user.toString() === userId.toString())) {
        throw new APIerror(403, "You are not authorized to search messages in a chat you are not part of");
    }
    const cosineSimilarity = (a, b) => {
        if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return 0;
        let dot = 0;
        let normA = 0;
        let normB = 0;
        for (let i = 0; i < a.length; i++) {
            dot += a[i] * b[i];
            normA += a[i] * a[i];
            normB += b[i] * b[i];
        }
        const denom = Math.sqrt(normA) * Math.sqrt(normB);
        return denom === 0 ? 0 : dot / denom;
    };
    const combineEmbeddingScores = (msgEmbedding, queryEmbeddings) => {
        const scores = queryEmbeddings.map(({ embedding }) =>
            cosineSimilarity(embedding, msgEmbedding)
        );
        const max = Math.max(...scores);
        const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
        return max * 0.7 + avg * 0.3;
    };
    const textMatchScore = (text, rawQuery) => {
        if (!text || !rawQuery) return 0;
        const words = rawQuery.toLowerCase().match(/\b[\w']+\b/g) || [];
        const meaningful = words.filter((w) => w.length > 2);
        if (!meaningful.length) return 0;
        const lowerText = text.toLowerCase();
        let hits = 0;
        for (const w of meaningful) {
            if (lowerText.includes(w)) hits++;
        }
        return hits / meaningful.length;
    };
    const recencyScore = (createdAt, oldestMs, newestMs) => {
        const range = newestMs - oldestMs;
        if (range === 0) return 1;
        return (new Date(createdAt).getTime() - oldestMs) / range;
    };
    const expandedQueries = await rewriteQuery(q);
    const queryEmbeddings = await Promise.all(
        expandedQueries.map(async (query) => ({
            query,
            embedding: await generateEmbedding(query),
        }))
    );
    const validEmbeddings = queryEmbeddings.filter(
        (e) => e.embedding && e.embedding.length > 0
    );
    if (!validEmbeddings.length) {
        throw new APIerror(500, "Failed to generate embeddings for the query");
    }
    const messages = await Message.find({
        chat: chatId,
        deleteFor: { $ne: userId },
        embedding: { $exists: true, $ne: [] },
    })
        .populate("sender", "username fullname profilePhoto")
        .lean();
    if (!messages.length) {
        return res.status(200).json(
            new APIresponse(200, { messages: [], expandedQueries }, "No messages with embeddings found")
        );
    }
    const timestamps = messages.map((m) => new Date(m.createdAt).getTime());
    const oldestMs = Math.min(...timestamps);
    const newestMs = Math.max(...timestamps);
    const WEIGHTS = {
        semantic: 0.75,
        text: 0.15,
        recency: 0.10,
    };
    const THRESHOLD = 0.38;
    const scoredMessages = messages
        .map((msg) => {
            const semantic = combineEmbeddingScores(msg.embedding, validEmbeddings);
            const text = textMatchScore(msg.text, q);
            const recency = recencyScore(msg.createdAt, oldestMs, newestMs);
            const finalScore =
                semantic * WEIGHTS.semantic +
                text * WEIGHTS.text +
                recency * WEIGHTS.recency;
            return { ...msg, score: finalScore };
        })
        .filter((msg) => msg.score >= THRESHOLD)
        .sort((a, b) => b.score - a.score)
        .map(({ embedding, score, ...rest }) => ({ ...rest, score }));
    return res.status(200).json(
        new APIresponse(
            200,
            { messages: scoredMessages, expandedQueries },
            "Semantic search completed successfully"
        )
    );
});

export {
    sendMessage,
    markAsSeen,
    deleteMessage,
    editMessage,
    reactOnMessage,
    searchMessages,
    semanticSearchMessages,
};
