import { createHash } from "node:crypto";

const RAG_TIMEOUT_MS = 1800;
const RAG_CACHE_TTL_MS = 10 * 60 * 1000;
const RAG_CACHE_MAX = 500;

const ragCache = new Map();
const circuit = {
  gemini: { failures: 0, openUntil: 0 },
  groq: { failures: 0, openUntil: 0 },
};

const LANG_LABEL = {
  fr: "français naturel",
  en: "natural English",
  ar: "arabe clair et naturel",
  derja: "derja tunisienne naturelle (arabizi)",
};

export const RAG_ELIGIBLE_INTENTS = new Set([
  "COMPARE_ACTIVITIES",
  "ASK_REVIEWS_SUMMARY",
  "ASK_MENU_OR_PRICE",
  "DISCOVER_RELAXED",
  "PLAN_MULTI_STEP_OUTING",
  "UNKNOWN",
]);

function isCircuitOpen(provider) {
  return Date.now() < (circuit[provider]?.openUntil || 0);
}

function recordFailure(provider) {
  const c = circuit[provider];
  if (!c) return;
  c.failures += 1;
  if (c.failures >= 3) {
    c.openUntil = Date.now() + 60_000;
    c.failures = 0;
  }
}

function recordSuccess(provider) {
  if (circuit[provider]) {
    circuit[provider].failures = 0;
    circuit[provider].openUntil = 0;
  }
}

function compactActivities(activities = []) {
  return (activities || []).slice(0, 5).map((a) => ({
    name: a.name,
    category: a.category,
    city: a.city,
    district: a.district || undefined,
    price: a.price,
    priceMin: a.priceMin,
    priceMax: a.priceMax,
    rating: a.rating,
    reviewsCount: a.reviewsCount,
    amenities: Array.isArray(a.amenities) ? a.amenities.slice(0, 5) : undefined,
    powerConfirmed: Boolean(a.powerBackupMode || a.powerReports?.lastReportStatus === "light_on"),
    promotion: a.promotion?.isPromo ? a.promotion.promoLabel || `-${a.promotion.discountPercent || 0}%` : undefined,
    loyalty: a.loyaltyProgram?.isActive ? a.loyaltyProgram.rewardLabel : undefined,
    menuHighlights: Array.isArray(a.menu?.sections)
      ? a.menu.sections.flatMap((s) => s.items || []).slice(0, 3).map((i) => ({ name: i.name, price: i.price }))
      : undefined,
  }));
}

function buildCacheKey({ intent, lang, groundingBundle }) {
  const ids = (groundingBundle.activities || []).map((a) => String(a._id || a.id || a.name || "")).sort();
  const payload = JSON.stringify({
    intent,
    lang,
    ids,
    relaxed: groundingBundle.relaxed || [],
    reviewsCount: (groundingBundle.reviews || []).length,
    criteria: groundingBundle.userCriteria || {},
  });
  return createHash("sha256").update(payload).digest("hex");
}

function readCache(key) {
  const entry = ragCache.get(key);
  if (!entry) return null;
  if (Date.now() >= entry.expiresAt) {
    ragCache.delete(key);
    return null;
  }
  return entry.text;
}

function writeCache(key, text) {
  if (ragCache.size >= RAG_CACHE_MAX) {
    const firstKey = ragCache.keys().next().value;
    if (firstKey) ragCache.delete(firstKey);
  }
  ragCache.set(key, { text, expiresAt: Date.now() + RAG_CACHE_TTL_MS });
}

function buildPrompt({ intent, lang, userText, groundingBundle }) {
  const compact = {
    intent,
    userQuery: String(userText || "").slice(0, 200),
    activities: compactActivities(groundingBundle.activities),
    reviews: (groundingBundle.reviews || []).slice(0, 8).map((r) => ({
      rating: r.rating,
      comment: String(r.comment || "").slice(0, 180),
    })),
    relaxed: groundingBundle.relaxed || [],
    planSteps: (groundingBundle.planSteps || []).map((s) => ({
      category: s.category,
      name: s.activity?.name || s.activityName || null,
    })),
    userCriteria: groundingBundle.userCriteria || {},
  };

  return [
    `Tu es KharjaBot (Tfarhida Tunisie). Réponds en 2 phrases maximum (3 max pour un programme) en ${LANG_LABEL[lang] || "français naturel"}.`,
    "RÈGLES STRICTES : Zéro emoji. Utilise UNIQUEMENT les faits présents dans GROUNDING_JSON. Interdiction absolue d'inventer un nom de lieu, un prix, un numéro, une adresse, un horaire ou un avis.",
    `GROUNDING_JSON=${JSON.stringify(compact)}`,
  ].join("\n");
}

async function callGemini({ prompt, apiKey, fetchImpl, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl(
      "https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent",
      {
        method: "POST",
        headers: { "Content-Type": "application/json", "x-goog-api-key": apiKey },
        signal: controller.signal,
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: {
            temperature: 0.3,
            maxOutputTokens: 180,
            thinkingConfig: { thinkingBudget: 0 },
          },
        }),
      }
    );
    if (!res.ok) throw new Error(`Gemini HTTP ${res.status}`);
    const data = await res.json();
    return data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || null;
  } finally {
    clearTimeout(timer);
  }
}

async function callGroq({ prompt, apiKey, fetchImpl, timeoutMs }) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetchImpl("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${apiKey}`,
      },
      signal: controller.signal,
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        temperature: 0.3,
        max_tokens: 180,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) throw new Error(`Groq HTTP ${res.status}`);
    const data = await res.json();
    return data?.choices?.[0]?.message?.content?.trim() || null;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Génère une réponse RAG strictement ancrée dans `groundingBundle`.
 * Retourne `{ text, provider, cached }` ou `null` en cas de désactivation, timeout ou erreur.
 */
export async function generateGroundedResponse({
  intent,
  lang = "fr",
  userText = "",
  groundingBundle = {},
  env = process.env,
  fetchImpl = globalThis.fetch,
  timeoutMs = RAG_TIMEOUT_MS,
  bypassEnabledFlag = false,
} = {}) {
  if (!RAG_ELIGIBLE_INTENTS.has(intent)) return null;
  if (!bypassEnabledFlag && env.CHATBOT_RAG_ENABLED !== "1") return null;

  const geminiKey = env.GEMINI_API_KEY || env.GOOGLE_API_KEY;
  const groqKey = env.GROQ_API_KEY;
  if ((!geminiKey && !groqKey) || typeof fetchImpl !== "function") return null;

  const cacheKey = buildCacheKey({ intent, lang, groundingBundle });
  const cached = readCache(cacheKey);
  if (cached) return { text: cached, provider: "cache", cached: true };

  const prompt = buildPrompt({ intent, lang, userText, groundingBundle });

  if (geminiKey && !isCircuitOpen("gemini")) {
    try {
      const text = await callGemini({ prompt, apiKey: geminiKey, fetchImpl, timeoutMs });
      if (text) {
        recordSuccess("gemini");
        writeCache(cacheKey, text);
        return { text, provider: "gemini-2.5-flash", cached: false };
      }
    } catch {
      recordFailure("gemini");
    }
  }

  if (groqKey && !isCircuitOpen("groq")) {
    try {
      const text = await callGroq({ prompt, apiKey: groqKey, fetchImpl, timeoutMs });
      if (text) {
        recordSuccess("groq");
        writeCache(cacheKey, text);
        return { text, provider: "groq-llama-3.3", cached: false };
      }
    } catch {
      recordFailure("groq");
    }
  }

  return null;
}

export function clearRagCache() {
  ragCache.clear();
}
