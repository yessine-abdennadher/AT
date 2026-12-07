const union = (a = [], b = []) => [...new Set([...a, ...b])];

/**
 * Deep Merge additif : les scalaires non nuls remplacent, les listes s'unissent,
 * une exclusion retire l'élément correspondant des critères positifs (et inversement).
 */
export function deepMergeConstraints(previous, incoming = {}) {
  const resetSet = new Set(Array.isArray(incoming?._resetFields) ? incoming._resetFields : []);
  const prev = { ...(previous || {}) };
  for (const field of resetSet) {
    if (Array.isArray(prev[field])) prev[field] = [];
    else if (typeof prev[field] === "boolean") prev[field] = false;
    else prev[field] = null;
  }

  const inc = incoming || {};
  const hasIncomingNeighborhood = Boolean(inc.neighborhood || inc.neighborhoods?.length);
  const cityChanged = Boolean(
    !hasIncomingNeighborhood &&
    inc.city &&
    prev.city &&
    inc.city.toLowerCase() !== prev.city.toLowerCase() &&
    inc.city.toLowerCase() !== "sfax"
  );
  const excludedAmenities = union(prev.excluded?.amenities, inc.excluded?.amenities);
  const excludedCategories = union(prev.excluded?.categories, inc.excluded?.categories)
    .filter((c) => !(inc.categories || []).includes(c));

  const newAmenities = inc.amenities || [];
  const cleanedExcludedAmenities = excludedAmenities.filter((a) => !newAmenities.includes(a));
  const amenities = union(prev.amenities, newAmenities).filter((a) => !cleanedExcludedAmenities.includes(a));

  let categories = inc.categories?.length
    ? inc.categories.filter((c) => !excludedCategories.includes(c))
    : (prev.categories || []).filter((c) => !excludedCategories.includes(c));

  const group = inc.group || prev.group || null;
  if (inc.group === "couple" && prev.group === "friends") {
    categories = categories.filter((c) => c !== "friends");
  }

  const neighborhoods = inc.neighborhoods?.length
    ? union(inc.neighborhoods, cityChanged ? [] : prev.neighborhoods)
    : (cityChanged ? [] : (prev.neighborhoods || []));

  const maxBudget = Number.isFinite(inc.maxBudget)
    ? inc.maxBudget
    : Number.isFinite(prev.maxBudget)
    ? prev.maxBudget
    : null;

  const budgetLevel = Number.isFinite(inc.maxBudget)
    ? (inc.maxBudget <= 35 ? "low" : inc.maxBudget >= 100 ? "high" : null)
    : (inc.budgetLevel || prev.budgetLevel || (Number.isFinite(maxBudget) && maxBudget <= 35 ? "low" : null));

  const vibes = union(prev.vibes, inc.vibes);
  const hasVibeConflict = VibesConflict(amenities, vibes);

  return {
    city: inc.city || prev.city || null,
    neighborhood: inc.neighborhood || (cityChanged ? null : prev.neighborhood) || neighborhoods[0] || null,
    neighborhoods,
    category: categories[0] || null,
    categories,
    budgetLevel,
    maxBudget,
    budgetMax: maxBudget ?? (budgetLevel === "low" ? 30 : null),
    maxDurationMinutes: Number.isFinite(inc.maxDurationMinutes)
      ? inc.maxDurationMinutes
      : Number.isFinite(prev.maxDurationMinutes)
      ? prev.maxDurationMinutes
      : null,
    nearMe: Boolean(inc.nearMe || prev.nearMe),
    situation: inc.situation || prev.situation || null,
    group,
    mood: inc.mood || prev.mood || null,
    hasPromo: Boolean(inc.hasPromo || prev.hasPromo),
    hasEvent: Boolean(inc.hasEvent || prev.hasEvent),
    eventDateScope: inc.eventDateScope || prev.eventDateScope || null,
    isEvening: Boolean(inc.isEvening || prev.isEvening),
    amenities,
    vibes,
    urgency: inc.urgency || prev.urgency || null,
    excluded: { amenities: cleanedExcludedAmenities, categories: excludedCategories },
    hasContradiction: Boolean(inc.hasContradiction || hasVibeConflict),
    contradictionType: inc.contradictionType || (hasVibeConflict ? "vibe_quiet_vs_loud" : null),
  };
}

function VibesConflict(amenities = [], vibes = []) {
  return amenities.includes("calme") && amenities.includes("music") && vibes.includes("festif");
}

import mongoose from "mongoose";

// Store en mémoire (remplaçable par un store Mongo/Redis via l'interface get/set).
export function createInMemoryStateStore({ maxSessions = 5000, ttlMs = 6 * 60 * 60 * 1000 } = {}) {
  const map = new Map();
  const sweep = () => {
    const now = Date.now();
    for (const [key, entry] of map) if (now - entry.at > ttlMs) map.delete(key);
    while (map.size > maxSessions) map.delete(map.keys().next().value);
  };
  return {
    get: async (sessionId) => {
      const entry = map.get(sessionId);
      if (!entry) return null;
      if (Date.now() - entry.at > ttlMs) {
        map.delete(sessionId);
        return null;
      }
      return entry.state || null;
    },
    set: async (sessionId, state) => {
      map.set(sessionId, { state, at: Date.now() });
      sweep();
    },
    delete: async (sessionId) => map.delete(sessionId),
  };
}

/**
 * Store persistant MongoDB (sur `ChatSession.workflowState`) avec repli automatique en mémoire
 * lorsque Mongoose n'est pas connecté (tests unitaires / mode hors-ligne).
 */
export function createMongoStateStore({
  fallbackStore = createInMemoryStateStore({ maxSessions: 500, ttlMs: 15 * 60 * 1000 }),
} = {}) {
  return {
    get: async (sessionId) => {
      if (mongoose.connection?.readyState === 1 && sessionId) {
        try {
          const { ChatSession } = await import("../../../../models/ChatSession.js");
          const doc = await ChatSession.findOne({ sessionId }).select("workflowState").lean();
          if (doc?.workflowState) return doc.workflowState;
        } catch (err) {
          console.warn("[chatSessionStatePersistence] Mongo get fallback:", err?.message || err);
        }
      }
      return fallbackStore.get(sessionId);
    },
    set: async (sessionId, state) => {
      await fallbackStore.set(sessionId, state);
      if (mongoose.connection?.readyState === 1 && sessionId) {
        try {
          const { ChatSession } = await import("../../../../models/ChatSession.js");
          await ChatSession.updateOne({ sessionId }, { $set: { workflowState: state } });
        } catch (err) {
          console.warn("[chatSessionStatePersistence] Mongo set fallback:", err?.message || err);
        }
      }
    },
    delete: async (sessionId) => {
      await fallbackStore.delete(sessionId);
      if (mongoose.connection?.readyState === 1 && sessionId) {
        try {
          const { ChatSession } = await import("../../../../models/ChatSession.js");
          await ChatSession.updateOne({ sessionId }, { $unset: { workflowState: "" } });
        } catch {
          // ignore
        }
      }
    },
  };
}
