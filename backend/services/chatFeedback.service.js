import { ChatFeedback } from "../models/ChatFeedback.js";

export const upsertChatFeedback = ({
  sessionId,
  messageId,
  rating,
  reason,
  userId = null,
  intent = null,
  source = null,
  FeedbackModel = ChatFeedback,
}) =>
  FeedbackModel.findOneAndUpdate(
    { sessionId, messageId: String(messageId) },
    {
      $set: {
        rating,
        reason: typeof reason === "string" ? reason.trim().slice(0, 300) : undefined,
        userId,
        intent,
        source,
      },
    },
    { upsert: true, new: true }
  );
