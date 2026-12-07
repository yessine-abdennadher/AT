const normalizePhoneDigits = (raw) => {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  return digits.startsWith("216") && digits.length === 11 ? digits.slice(3) : digits;
};

const PHONE_MASK = {
  fr: "[numéro indisponible]",
  derja: "[noumrou mouch mawjoud]",
  ar: "[الرقم غير متوفر]",
  en: "[number unavailable]",
};

/**
 * Anti-hallucination : les numéros (8+ chiffres) cités doivent provenir des fiches fournies.
 */
export function hallucinationGuard(text, activities = [], lang = "fr") {
  const allowed = new Set(
    activities
      .flatMap((a) => [a.phone, a.whatsapp])
      .filter(Boolean)
      .flatMap((n) => {
        const raw = String(n).replace(/[^0-9]/g, "");
        const local = normalizePhoneDigits(raw);
        return local && local !== raw ? [raw, local] : [raw];
      })
  );
  const mask = PHONE_MASK[lang] || PHONE_MASK.fr;
  let flagged = false;
  const cleaned = text.replace(/\+?\d[\d \t.-]{6,}\d/g, (match) => {
    const digits = match.replace(/[^0-9]/g, "");
    const local = normalizePhoneDigits(digits);
    if (digits.length >= 8 && !allowed.has(digits) && !allowed.has(local)) {
      flagged = true;
      return mask;
    }
    return match;
  });
  return { text: cleaned, flagged };
}

