const EMAIL = /[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}/gi;
const SECRET = /\b(?:sessionTokenHash|password|passwordHash|apiKey|api_key|secret|bearer|authorization|token)\b\s*[:=]\s*\S+/gi;
const RAW_API_KEY = /\b(?:gsk_[A-Za-z0-9]{12,}|AIza[0-9A-Za-z_-]{16,}|sk-[A-Za-z0-9_-]{16,})\b/g;
const JWT = /\beyJ[A-Za-z0-9-_=]+\.[A-Za-z0-9-_=]+\.[A-Za-z0-9-_.+/=]+/g;
const MONGO_URI = /mongodb(?:\+srv)?:\/\/[^\s]+/gi;

const PRIVACY_MASKS = {
  fr: { token: "[token masqué]", uri: "[uri masquée]", email: "[email masqué]", data: "[donnée masquée]", key: "[clé masquée]" },
  derja: { token: "[token ma5fi]", uri: "[lien ma5fi]", email: "[email ma5fi]", data: "[ma3louma ma5fiya]", key: "[clé ma5fiya]" },
  ar: { token: "[رمز مخفي]", uri: "[رابط مخفي]", email: "[بريد مخفي]", data: "[بيانات مخفية]", key: "[مفتاح مخفي]" },
  en: { token: "[redacted token]", uri: "[redacted uri]", email: "[redacted email]", data: "[redacted data]", key: "[redacted key]" },
};

/**
 * Masque systématiquement les données privées, tokens JWT, clés d'API et identifiants sensibles.
 *
 * @param {string} text Texte de sortie du chatbot
 * @param {string} [lang="fr"] Langue cible
 * @returns {{ text: string, flagged: boolean }}
 */
export function privacyLeakGuard(text, lang = "fr") {
  if (typeof text !== "string") return { text: "", flagged: false };
  const masks = PRIVACY_MASKS[lang] || PRIVACY_MASKS.fr;

  let flagged = false;
  const cleaned = text
    .replace(JWT, () => {
      flagged = true;
      return masks.token;
    })
    .replace(MONGO_URI, () => {
      flagged = true;
      return masks.uri;
    })
    .replace(EMAIL, () => {
      flagged = true;
      return masks.email;
    })
    .replace(SECRET, () => {
      flagged = true;
      return masks.data;
    })
    .replace(RAW_API_KEY, () => {
      flagged = true;
      return masks.key;
    });

  return { text: cleaned, flagged };
}
