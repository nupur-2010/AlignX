import mongoose, { Schema } from "mongoose";

const voteSchema = new Schema({
  userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
  vote: { type: Number, enum: [1, -1], required: true },
}, { _id: false });

const queueItemSchema = new Schema({
  videoId: { type: String, required: true },
  title: { type: String, required: true },
  thumbnail: { type: String, default: "" },
  duration: { type: Number, required: true },
  addedBy: {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    username: { type: String, required: true },
  },
  owner: {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    username: { type: String, required: true },
  },
  score: { type: Number, default: 0 },
  votes: [voteSchema],
  warning: { type: Boolean, default: false },
  removalExpiresAt: { type: Date, default: null },
  addedAt: { type: Date, default: Date.now },
}, { _id: true });

const musicRoomSchema = new Schema({
  boardId: { type: Schema.Types.ObjectId, ref: "Board", required: true, unique: true },
  chatId: { type: Schema.Types.ObjectId, ref: "Chat", required: true },
  queue: [queueItemSchema],
  currentSongId: { type: String, default: null },
  isPlaying: { type: Boolean, default: false },
  currentTime: { type: Number, default: 0 },
  serverTimestamp: { type: Number, default: 0 },
}, { timestamps: true });

export const MusicRoom = mongoose.model("MusicRoom", musicRoomSchema);
