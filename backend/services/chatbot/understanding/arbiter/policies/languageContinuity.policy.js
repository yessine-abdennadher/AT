const EXPLICIT_FRENCH_REGEX = /\b(je|nous|vous|pour|dans|avec|une|des|les|est-ce|bonjour|bonsoir|merci beaucoup|salut|svp)\b/i;
const EXPLICIT_ENGLISH_REGEX = /\b(hello|hi|where|what|which|looking|please|thanks|thank you|recommend|suggest|near me)\b/i;

/**
 * Politique de continuité linguistique.
 * Si l'utilisateur parlait déjà une langue (derja/ar/en/fr) et envoie un mot court ou neutre
 * (ex. "horaires", "menu", "wifi", "oui", "Gremda"), on conserve sa langue de conversation.
 */
export function resolveLanguage({ fastPath, normalized, memory = {} }) {
  let resolvedLanguage = fastPath?.matched && fastPath.lang ? fastPath.lang : normalized.detectedLanguage;
  const raw = normalized.originalText || "";
  const tokenCount = raw.trim() ? raw.trim().split(/\s+/).length : 0;

  if (memory.preferredLanguage && resolvedLanguage !== memory.preferredLanguage) {
    const hasExplicitFr = EXPLICIT_FRENCH_REGEX.test(raw);
    const hasExplicitEn = EXPLICIT_ENGLISH_REGEX.test(raw);
    const isShortOrAmbiguous = tokenCount <= 3 && !hasExplicitFr && !hasExplicitEn && !/[\u0600-\u06FF]/.test(raw);
    if ((resolvedLanguage === "fr" && !hasExplicitFr) || isShortOrAmbiguous) {
      resolvedLanguage = memory.preferredLanguage;
    }
  }

  return resolvedLanguage;
}

