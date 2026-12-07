import mongoose from "mongoose";

const messageSchema = new mongoose.Schema(
  {
    sender: {
      type: String,
      enum: ["user", "bot", "system"],
      required: true,
    },
    text: {
      type: String,
      required: true,
      maxlength: 4000,
    },
    suggestions: [String],
    isThinking: {
      type: Boolean,
      default: false,
    },
    metadata: {
      type: Object,
      default: {},
    },
  },
  { timestamps: true }
);

const chatSessionSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: false,
    },
    sessionId: {
      type: String,
      required: true,
      unique: true,
    },
    sessionTokenHash: {
      type: String,
      required: true,
      select: false,
    },
    roleContext: {
      type: String,
      enum: ["explorer", "partner", "admin", "anonyme"],
      default: "anonyme",
    },
    workflowState: {
      type: mongoose.Schema.Types.Mixed,
      default: null,
    },
    messages: [messageSchema],
    isArchived: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    toJSON: { transform: (_doc, ret) => { delete ret.sessionTokenHash; return ret; } },
    toObject: { transform: (_doc, ret) => { delete ret.sessionTokenHash; return ret; } },
  }
);

chatSessionSchema.index({ userId: 1 });
chatSessionSchema.index({ updatedAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 60 });

export const ChatSession = mongoose.model("ChatSession", chatSessionSchema);
