import { hallucinationGuard } from "./hallucinationGuard.service.js";

const EMOJI_REGEX = /\p{Extended_Pictographic}/u;
const PRICE_MENTION_REGEX = /\b(\d+(?:[.,]\d+)?)\s*(?:dt|tnd|dinars?|dinar|دينار|دنانير)\b/gi;
const MAX_RAG_LENGTH = 450;

function collectAllowedPrices(groundingBundle = {}) {
  const prices = new Set();
  const addNum = (v) => {
    const num = Number(v);
    if (Number.isFinite(num) && num >= 0) prices.add(num);
  };

  for (const act of groundingBundle.activities || []) {
    addNum(act.price);
    addNum(act.priceMin);
    addNum(act.priceMax);
    addNum(act.promotion?.promoPrice);
    addNum(act.promotion?.originalPrice);
    for (const ev of act.events || []) addNum(ev.price);
    for (const item of act.menuItems || []) addNum(item.price);
    for (const sec of act.menu?.sections || []) {
      for (const item of sec.items || []) addNum(item.price);
    }
  }
  if (groundingBundle.userCriteria?.maxBudget !== undefined) {
    addNum(groundingBundle.userCriteria.maxBudget);
  }
  return prices;
}

/**
 * Garde-fou strict pour les réponses générées par le RAG :
 * - zéro emoji,
 * - longueur bornée,
 * - aucun numéro de téléphone inventé,
 * - aucun prix (DT/TND) absent du groundingBundle.
 */
export function ragGroundingGuard(text, groundingBundle = {}) {
  const reasons = [];
  if (typeof text !== "string" || !text.trim()) {
    return { ok: false, text: "", reasons: ["empty"] };
  }

  let cleaned = text.trim();
  if (cleaned.length > MAX_RAG_LENGTH) {
    reasons.push("too_long");
  }
  if (EMOJI_REGEX.test(cleaned)) {
    reasons.push("emoji_detected");
  }

  const phoneCheck = hallucinationGuard(cleaned, groundingBundle.activities || []);
  cleaned = phoneCheck.text;
  if (phoneCheck.flagged) {
    reasons.push("ungrounded_phone");
  }

  const allowedPrices = collectAllowedPrices(groundingBundle);
  if (allowedPrices.size > 0) {
    for (const match of cleaned.matchAll(PRICE_MENTION_REGEX)) {
      const value = Number(String(match[1]).replace(",", "."));
      if (Number.isFinite(value) && !allowedPrices.has(value)) {
        reasons.push(`ungrounded_price:${value}`);
      }
    }
  }

  return {
    ok: reasons.length === 0,
    text: cleaned,
    reasons,
  };
}
