import mongoose, { Schema } from "mongoose";

const chatSchema = new Schema(
    {
        participants: [
            {
                user: {type: mongoose.Schema.Types.ObjectId, ref: "User"},
                joinedAt: {type: Date, default: Date.now},                  
            },
        ],
        isGroup: {
            type: Boolean,
            default: false,
        },
        groupName: {
            type: String,
            trim: true,
        },
        groupPhoto: {
            type: String,
            default: "https://placehold.co/200",
        },
        groupDescription: {
            type: String,
            default: "-",
        },
        admins: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],
        lastMessage: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Message",
        },
        aiSummaries: [
            {
                user: {
                    type: mongoose.Schema.Types.ObjectId,
                    ref: "User",
                },
                lastMessageAt: {
                    type: Date,
                },
                summary: {
                    type: String,
                },
                createdAt: {
                    type: Date,
                    default: Date.now,
                },
            },
        ],
    },
    {
        timestamps: true,
    },
);

chatSchema.index({ "participants.user": 1, updatedAt: -1 });
chatSchema.index({ isGroup: 1, "participants.user": 1 });

export const Chat = mongoose.model("Chat", chatSchema);
