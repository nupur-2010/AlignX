import mongoose, { Schema } from "mongoose";

const callSchema = new Schema(
    {
        caller: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
            required: true,
        },
        receiver: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "User",
        },
        isGroup: {
            type: Boolean,
            default: false,
        },
        group: {
            type: mongoose.Schema.Types.ObjectId,
            ref: "Chat",
        },
        participants: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],
        answeredUsers: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],
        joinedUsers: [
            {
                type: mongoose.Schema.Types.ObjectId,
                ref: "User",
            },
        ],
        type: {
            type: String,
            enum: ["audio", "video"],
            default: "audio",
        },
        status: {
            type: String,
            enum: ["ringing", "connected", "rejected", "ended", "missed"],
            default: "ringing",
        },
        startTime: {
            type: Date,
        },
        endTime: {
            type: Date,
        },
        duration: {
            type: Number,
        },
    },
    {
        timestamps: true,
    },
);

callSchema.index({ caller: 1, startTime: -1 });
callSchema.index({ receiver: 1, startTime: -1 });
callSchema.index({ participants: 1, startTime: -1 });
callSchema.index({ group: 1, startTime: -1 });

export const Call = mongoose.model("Call", callSchema);
