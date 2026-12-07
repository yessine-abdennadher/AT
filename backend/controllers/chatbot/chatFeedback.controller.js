import { ChatFeedback } from "../../models/ChatFeedback.js";
import { getSessionToken, hasValidCapability, notFound } from "./chatController.shared.js";

export const createChatFeedbackController = ({ sessionStore, FeedbackModel = ChatFeedback } = {}) => ({
  submitFeedback: async (req, res, next) => {
    try {
      const { sessionId, messageId, rating, reason } = req.body || {};
      const sessionToken = getSessionToken(req);
      if (!hasValidCapability(sessionId, sessionToken)) return notFound(res);
      if (!messageId || !["up", "down"].includes(rating)) {
        return res.status(400).json({
          success: false,
          message: "Identifiant de message et évaluation ('up' ou 'down') requis.",
        });
      }

      if (sessionStore) {
        const session = await sessionStore.getChatSession(sessionId, sessionToken);
        if (!session) return notFound(res);
      }

      await FeedbackModel.findOneAndUpdate(
        { sessionId, messageId: String(messageId) },
        {
          $set: {
            rating,
            reason: typeof reason === "string" ? reason.trim().slice(0, 300) : undefined,
            userId: req.user?.id || null,
          },
        },
        { upsert: true, new: true }
      );

      return res.json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
});
