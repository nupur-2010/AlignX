import mongoose, { Schema } from "mongoose";

const workspaceMessageSchema = new Schema({
  boardId: { type: Schema.Types.ObjectId, ref: "Board", required: true },
  sender:  { type: Schema.Types.ObjectId, ref: "User", required: true },
  content: { type: String, required: true, maxlength: 300 },
  mentions: [{ type: Schema.Types.ObjectId, ref: "User" }],
}, { timestamps: true });

workspaceMessageSchema.index({ boardId: 1, createdAt: -1 });

workspaceMessageSchema.post("save", async function () {
  const count = await mongoose.model("WorkspaceMessage").countDocuments({ boardId: this.boardId });
  if (count > 100) {
    const oldest = await mongoose.model("WorkspaceMessage")
      .findOne({ boardId: this.boardId })
      .sort({ createdAt: 1 });
    if (oldest) await mongoose.model("WorkspaceMessage").deleteOne({ _id: oldest._id });
  }
});

export const WorkspaceMessage = mongoose.model("WorkspaceMessage", workspaceMessageSchema);
