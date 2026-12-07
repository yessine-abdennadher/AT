import { ChatSession } from "../../../models/ChatSession.js";

const EMAIL_REGEX = /[a-zA-Z0-9._%+-]+@[a-zA-Z0-9.-]+\.[a-zA-Z]{2,}/g;
const URL_REGEX = /\bhttps?:\/\/[^\s]+/gi;
const PHONE_REGEX = /(?:\+?\d{1,3}[\s.-]?)?(?:\d[\s.-]?){8,12}/g;

/**
 * Masque toute donnée personnelle (email, URL, téléphone) avant analyse/export.
 */
export function anonymizeText(rawText) {
  if (typeof rawText !== "string") return "";
  return rawText
    .replace(URL_REGEX, "[URL]")
    .replace(EMAIL_REGEX, "[EMAIL]")
    .replace(PHONE_REGEX, (match) => (match.replace(/\D/g, "").length >= 8 ? "[PHONE]" : match))
    .replace(/\s+/g, " ")
    .trim();
}

const normalizeKey = (text) =>
  text
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^\p{L}\p{N}\s\[\]]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

/**
 * Analyse pure d'une liste de sessions de chat pour en extraire des phrases d'entraînement anonymisées.
 */
export function analyzeSessionsForTrainingPhrases(
  sessions = [],
  { limit = 100, hardOnly = false, minLength = 4 } = {}
) {
  const safeLimit = Math.min(500, Math.max(1, Number.parseInt(limit, 10) || 100));
  const grouped = new Map();
  let totalUserMessages = 0;
  let totalHardCases = 0;
  let usedMiniLmCount = 0;
  let usedLlmCount = 0;
  let usedGroqCount = 0;
  const sourceBreakdown = {};

  for (const session of sessions) {
    const messages = Array.isArray(session?.messages) ? session.messages : [];
    let prevUserMsg = null;
    let prevHadIssue = false;

    for (let i = 0; i < messages.length; i += 1) {
      const msg = messages[i];
      if (msg?.sender !== "user" || typeof msg.text !== "string") continue;

      const anonymized = anonymizeText(msg.text);
      if (anonymized.length < minLength) continue;

      totalUserMessages += 1;
      const nextBotMsg =
        messages[i + 1]?.sender === "bot" ? messages[i + 1] : null;
      const botMeta = nextBotMsg?.metadata || {};
      const understandingTrace = botMeta.trace?.understanding || {};

      const detectedIntent =
        understandingTrace.intent || botMeta.intent || "unknown";
      const confidence =
        typeof understandingTrace.confidence === "number"
          ? understandingTrace.confidence
          : typeof botMeta.confidence === "number"
            ? botMeta.confidence
            : null;
      const sourceLayer = understandingTrace.source || "unknown";
      const usedMiniLm = Boolean(understandingTrace.usedMiniLm);
      const miniLmScore =
        typeof understandingTrace.miniLmScore === "number" ? understandingTrace.miniLmScore : null;
      const miniLmIntent = understandingTrace.miniLmIntent || null;
      const usedLlm = Boolean(understandingTrace.usedLlm);
      const llmModel = understandingTrace.llmModel || null;
      const llmIntent = understandingTrace.llmIntent || null;
      const usedGroq = Boolean(usedLlm && String(llmModel || "").toLowerCase().includes("groq"));

      sourceBreakdown[sourceLayer] = (sourceBreakdown[sourceLayer] || 0) + 1;
      if (usedMiniLm) usedMiniLmCount += 1;
      if (usedLlm) usedLlmCount += 1;
      if (usedGroq) usedGroqCount += 1;

      const itemsReturned = Array.isArray(botMeta.recommendations)
        ? botMeta.recommendations.length
        : Array.isArray(botMeta.activities)
          ? botMeta.activities.length
          : null;

      const hardCaseReasons = [];
      if (
        itemsReturned === 0 &&
        detectedIntent !== "greeting" &&
        detectedIntent !== "smalltalk" &&
        detectedIntent !== "HELP_GENERAL"
      ) {
        hardCaseReasons.push("no_results");
      }
      if (
        (confidence !== null && confidence < 0.65) ||
        botMeta.fallback === true ||
        sourceLayer === "fallback" ||
        detectedIntent === "UNKNOWN" ||
        detectedIntent === "unknown"
      ) {
        hardCaseReasons.push("low_confidence");
      }
      if (prevUserMsg?.createdAt && msg.createdAt) {
        const deltaMs = new Date(msg.createdAt).getTime() - new Date(prevUserMsg.createdAt).getTime();
        if (deltaMs >= 0 && deltaMs <= 20_000 && (prevHadIssue || confidence === null || confidence < 0.75)) {
          hardCaseReasons.push("short_reformulation");
        }
      }

      if (hardCaseReasons.length > 0) {
        totalHardCases += 1;
      }

      prevUserMsg = msg;
      prevHadIssue = hardCaseReasons.includes("no_results") || hardCaseReasons.includes("low_confidence");

      if (hardOnly && hardCaseReasons.length === 0) continue;

      const key = normalizeKey(anonymized);
      if (!key) continue;

      const existing = grouped.get(key);
      const msgTime = msg.createdAt ? new Date(msg.createdAt).toISOString() : null;
      const traceSummary = {
        usedMiniLm,
        miniLmScore,
        miniLmIntent,
        usedLlm,
        usedGroq,
        llmModel,
        llmIntent,
        language: understandingTrace.language || null,
        isAradarja: Boolean(understandingTrace.isAradarja),
        extractedConstraints: understandingTrace.extractedConstraints || null,
      };

      if (!existing) {
        grouped.set(key, {
          phrase: anonymized,
          normalizedKey: key,
          count: 1,
          detectedIntent,
          sourceLayer,
          confidence,
          pipelineTrace: traceSummary,
          hardCaseReasons: Array.from(new Set(hardCaseReasons)),
          botReplyPreview: typeof nextBotMsg?.text === "string" ? nextBotMsg.text.slice(0, 120) : "",
          lastSeenAt: msgTime,
        });
      } else {
        existing.count += 1;
        for (const reason of hardCaseReasons) {
          if (!existing.hardCaseReasons.includes(reason)) {
            existing.hardCaseReasons.push(reason);
          }
        }
        if (msgTime && (!existing.lastSeenAt || msgTime > existing.lastSeenAt)) {
          existing.lastSeenAt = msgTime;
          if (sourceLayer !== "unknown") {
            existing.detectedIntent = detectedIntent;
            existing.sourceLayer = sourceLayer;
            existing.confidence = confidence;
            existing.pipelineTrace = traceSummary;
            existing.botReplyPreview =
              typeof nextBotMsg?.text === "string" ? nextBotMsg.text.slice(0, 120) : existing.botReplyPreview;
          }
        }
      }
    }
  }

  const phrases = Array.from(grouped.values())
    .sort((a, b) => {
      const hardDiff = (b.hardCaseReasons.length > 0 ? 1 : 0) - (a.hardCaseReasons.length > 0 ? 1 : 0);
      if (hardDiff !== 0) return hardDiff;
      if (b.count !== a.count) return b.count - a.count;
      return b.hardCaseReasons.length - a.hardCaseReasons.length;
    })
    .slice(0, safeLimit);

  return {
    summary: {
      sessionsScanned: sessions.length,
      totalUserMessages,
      totalHardCases,
      uniquePhrasesReturned: phrases.length,
      sourceBreakdown,
      usedMiniLmCount,
      usedLlmCount,
      usedGroqCount,
    },
    phrases,
  };
}

/**
 * Extrait les phrases anonymisées depuis MongoDB sur les N derniers jours.
 */
export async function extractUserTrainingPhrases({
  days = 30,
  limit = 100,
  hardOnly = false,
} = {}) {
  const safeDays = Math.min(365, Math.max(1, Number.parseInt(days, 10) || 30));
  const since = new Date(Date.now() - safeDays * 24 * 60 * 60 * 1000);

  const sessions = await ChatSession.find({ updatedAt: { $gte: since } })
    .select("messages.sender messages.text messages.metadata messages.createdAt -_id")
    .sort({ updatedAt: -1 })
    .limit(1000)
    .lean();

  return analyzeSessionsForTrainingPhrases(sessions, { limit, hardOnly });
}
