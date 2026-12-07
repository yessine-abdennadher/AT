import mongoose from "mongoose";

const chatFeedbackSchema = new mongoose.Schema(
  {
    sessionId: { type: String, required: true, index: true },
    messageId: { type: String, required: true },
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: false },
    rating: { type: String, enum: ["up", "down"], required: true },
    reason: { type: String, maxlength: 300, trim: true },
    intent: { type: String, default: null },
    source: { type: String, default: null },
  },
  { timestamps: true }
);

chatFeedbackSchema.index({ sessionId: 1, messageId: 1 }, { unique: true });

export const ChatFeedback = mongoose.model("ChatFeedback", chatFeedbackSchema);
