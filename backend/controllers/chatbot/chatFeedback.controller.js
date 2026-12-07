import { upsertChatFeedback } from "../../services/chatFeedback.service.js";
import { getSessionToken, hasValidCapability, notFound } from "./chatController.shared.js";

export const createChatFeedbackController = ({ sessionStore, FeedbackModel } = {}) => ({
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

      let matchedIntent = null;
      let matchedSource = null;
      if (sessionStore) {
        const session = await sessionStore.getChatSession(sessionId, sessionToken);
        if (!session) return notFound(res);
        if (session.userId && String(session.userId) !== String(req.user?.id || "")) {
          return notFound(res);
        }
        if (Array.isArray(session.messages) && session.messages.length > 0) {
          const matched = session.messages.find(
            (m) => String(m?._id || "") === String(messageId) || String(m?.id || "") === String(messageId)
          );
          if (!matched) {
            return res.status(404).json({
              success: false,
              message: "Message introuvable dans cette session.",
            });
          }
          matchedIntent = matched.metadata?.intentKey || null;
          matchedSource = matched.metadata?.source || null;
        }
      }

      await upsertChatFeedback({
        sessionId,
        messageId,
        rating,
        reason,
        userId: req.user?.id || null,
        intent: matchedIntent,
        source: matchedSource,
        ...(FeedbackModel ? { FeedbackModel } : {}),
      });

      return res.json({ success: true });
    } catch (error) {
      return next(error);
    }
  },
});
