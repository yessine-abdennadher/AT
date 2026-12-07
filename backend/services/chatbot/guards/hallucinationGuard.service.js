const normalizePhoneDigits = (raw) => {
  const digits = String(raw || "").replace(/[^0-9]/g, "");
  return digits.startsWith("216") && digits.length === 11 ? digits.slice(3) : digits;
};

/**
 * Anti-hallucination : les numéros (8+ chiffres) cités doivent provenir des fiches fournies.
 */
export function hallucinationGuard(text, activities = []) {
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
  let flagged = false;
  const cleaned = text.replace(/\+?\d[\d\s.-]{6,}\d/g, (match) => {
    const digits = match.replace(/[^0-9]/g, "");
    const local = normalizePhoneDigits(digits);
    if (digits.length >= 8 && !allowed.has(digits) && !allowed.has(local)) {
      flagged = true;
      return "[numéro indisponible]";
    }
    return match;
  });
  return { text: cleaned, flagged };
}

