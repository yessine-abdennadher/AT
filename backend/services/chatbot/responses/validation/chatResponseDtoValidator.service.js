const TEXT_LIMIT = 2500;
const SUGGESTION_LIMIT = 6;
const SUGGESTION_LENGTH = 40;

const FALLBACK_TEXT = {
  fr: "Je n'ai pas pu générer de réponse, pouvez-vous reformuler ?",
  derja: "Ma najamtch njawebek, tnajem t3awed tsayegha ?",
  ar: "لم أتمكن من إنشاء رد، هل يمكنك إعادة الصياغة؟",
  en: "I couldn't generate a response, could you please rephrase?",
};

function truncateCleanly(text, maxLen) {
  if (text.length <= maxLen) return text;
  const slice = text.slice(0, maxLen);
  const sentenceBreak = Math.max(slice.lastIndexOf("\n"), slice.lastIndexOf(". "));
  if (sentenceBreak > maxLen * 0.6) {
    return slice.slice(0, sentenceBreak + (slice[sentenceBreak] === "." ? 1 : 0)).trim();
  }
  const wordBreak = slice.lastIndexOf(" ");
  return (wordBreak > maxLen * 0.6 ? slice.slice(0, wordBreak) : slice).trim();
}

export function validateChatResponseDto(message) {
  const lang = message?.metadata?.lang || "fr";
  const text = typeof message?.text === "string" && message.text.trim()
    ? truncateCleanly(message.text.trim(), TEXT_LIMIT)
    : (FALLBACK_TEXT[lang] || FALLBACK_TEXT.fr);
  const suggestions = (Array.isArray(message?.suggestions) ? message.suggestions : [])
    .filter((s) => typeof s === "string" && s.trim())
    .map((s) => s.trim().slice(0, SUGGESTION_LENGTH))
    .slice(0, SUGGESTION_LIMIT);
  return { sender: "bot", text, suggestions, metadata: message?.metadata && typeof message.metadata === "object" ? message.metadata : {} };
}

