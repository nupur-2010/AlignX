import mongoose, { Schema } from "mongoose";

const resourceSchema = new Schema(
  {
    uploadedBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    fileName:   { type: String, required: true },
    fileUrl:    { type: String, required: true },
    fileType:   { type: String, default: "" },
    filePublicId: { type: String, default: "" },
    note:       { type: String, maxlength: 500, default: "" },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

const sprintTaskSchema = new Schema(
  {
    createdBy: { type: Schema.Types.ObjectId, ref: "User", required: true },
    title:     { type: String, required: true, maxlength: 200 },
    status:    { type: String, enum: ["todo", "in_progress", "completed"] },
    order:     { type: Number, default: 0 },
    assignedTo: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: { createdAt: true, updatedAt: true } }
);

const boardSchema = new Schema(
  {
    chatId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Chat",
      required: true,
    },
    name: {
      type: String,
      default: "Untitled",
      trim: true,
    },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    type: {
      type: String,
      enum: ["canvas", "document", "presentation"],
      default: "canvas",
    },
    content: {
      type: Schema.Types.Mixed,
      default: null,
    },
    yjsState: {
      type: Buffer,
      default: null,
    },
    resources: [resourceSchema],
    sprintTasks: [sprintTaskSchema],
  },
  {
    timestamps: true,
  },
);

boardSchema.index({ chatId: 1, updatedAt: -1 });

export const Board = mongoose.model("Board", boardSchema);