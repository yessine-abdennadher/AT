import {
  MESSAGE_LIMIT,
  getSessionToken,
  hasValidCapability,
  notFound,
} from "./chatController.shared.js";
import { createLegacyBotReply } from "./legacyBotReply.js";

const FALLBACK_ERROR_TEXT = {
  fr: "Désolé, un incident technique momentané est survenu. Veuillez réessayer dans un instant.",
  derja: "Samahni, sar mochkel technique sghir. 3awed jarrab ba3d chwaya.",
  ar: "عذراً، حدث عطل تقني مؤقت. يرجى المحاولة مرة أخرى بعد قليل.",
  en: "Sorry, a temporary technical issue occurred. Please try again in a moment.",
};

function sanitizeCoords(raw) {
  if (!raw || typeof raw !== "object") return null;
  const lat = Number(raw.latitude ?? raw.lat);
  const lng = Number(raw.longitude ?? raw.lng ?? raw.lon);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { latitude: lat, longitude: lng };
}

export function stripPublicTrace(botMessage, allowDebug = false) {
  if (!botMessage || allowDebug || !botMessage.metadata?.trace) return botMessage;
  const { trace: _removed, ...restMeta } = botMessage.metadata;
  return { ...botMessage, metadata: restMeta };
}

const idempotencyCache = new Map();
const IDEMPOTENCY_TTL_MS = 60_000;

function getCachedIdempotent(key) {
  const entry = idempotencyCache.get(key);
  if (!entry) return null;
  if (Date.now() - entry.at > IDEMPOTENCY_TTL_MS) {
    idempotencyCache.delete(key);
    return null;
  }
  return entry.payload;
}

function setCachedIdempotent(key, payload) {
  idempotencyCache.set(key, { payload, at: Date.now() });
  if (idempotencyCache.size > 500) {
    const now = Date.now();
    for (const [k, v] of idempotencyCache) {
      if (now - v.at > IDEMPOTENCY_TTL_MS) idempotencyCache.delete(k);
    }
  }
}

/**
 * @param replyProvider async ({ text, session, sessionId }) => botMessage
 */
export const createChatMessageController = ({ sessionStore, replyProvider = createLegacyBotReply }) => ({
  sendMessage: async (req, res, next) => {
    try {
      const { sessionId, text, hasGps, coords, userCity, lang } = req.body || {};
      const sessionToken = getSessionToken(req);
      if (!hasValidCapability(sessionId, sessionToken)) return notFound(res);
      if (typeof text !== "string" || !text.trim() || text.trim().length > MESSAGE_LIMIT) {
        return res.status(400).json({
          success: false,
          message: `Le message doit contenir entre 1 et ${MESSAGE_LIMIT} caractères.`,
        });
      }

      const idemKey = req.get?.("Idempotency-Key") || req.headers?.["idempotency-key"];
      const cacheKey = idemKey ? `${sessionId}:${String(idemKey).slice(0, 64)}` : null;
      if (cacheKey) {
        const cached = getCachedIdempotent(cacheKey);
        if (cached) return res.json(cached);
      }

      const session = await sessionStore.getChatSession(sessionId, sessionToken);
      if (!session) return notFound(res);
      if (session.userId && String(session.userId) !== String(req.user?.id || "")) {
        return notFound(res);
      }

      const userText = text.trim();
      const safeLang = ["fr", "derja", "ar", "en"].includes(lang) ? lang : "fr";
      const allowDebug = req.query?.debug === "1" && req.user?.role === "admin";

      let rawBotMessage;
      try {
        rawBotMessage = await replyProvider({
          text: userText,
          session,
          sessionId,
          userContext: {
            hasGps: Boolean(hasGps),
            coords: sanitizeCoords(coords),
            userCity: typeof userCity === "string" ? userCity.trim() : null,
            lang: safeLang,
            userId: req.user?.id || null,
            role: req.user?.role || (session.roleContext === "partner" || session.roleContext === "admin" ? session.roleContext : "explorer"),
            sessionState: session.workflowState ?? null,
            persistInline: true,
          },
        });
      } catch (providerErr) {
        console.error("[chatMessage.controller] replyProvider error:", providerErr?.message || providerErr);
        rawBotMessage = {
          sender: "bot",
          text: FALLBACK_ERROR_TEXT[safeLang] || FALLBACK_ERROR_TEXT.fr,
          suggestions: [],
          metadata: { intentKey: "TECHNICAL_FALLBACK", lang: safeLang, cards: [] },
        };
      }

      const nextWorkflowState = rawBotMessage?._workflowState;
      const sanitizedRaw = rawBotMessage && "_workflowState" in rawBotMessage
        ? (({ _workflowState, ...rest }) => rest)(rawBotMessage)
        : rawBotMessage;
      const botMessage = stripPublicTrace(sanitizedRaw, allowDebug);
      const updatedSession = await sessionStore.appendChatExchange({
        sessionId,
        sessionToken,
        userText,
        botMessage,
        workflowState: nextWorkflowState,
      });
      if (!updatedSession) return notFound(res);

      const reply = updatedSession.messages[updatedSession.messages.length - 1];
      const payload = {
        success: true,
        sessionId,
        reply,
      };
      if (cacheKey) setCachedIdempotent(cacheKey, payload);
      return res.json(payload);
    } catch (error) {
      return next(error);
    }
  },
});

