import { KNOWN_CATEGORIES } from "../../constraints/chatOutingConstraints.service.js";
import { LLM_CLASSIFIER_CONFIG } from "../config/llmClassifier.config.js";

const VALID_AMENITIES = new Set(LLM_CLASSIFIER_CONFIG.VALID_AMENITIES);
const VALID_BUDGETS = new Set(LLM_CLASSIFIER_CONFIG.VALID_BUDGETS);

const VALID_GROUPS = new Set(["couple", "friends", "family", "solo"]);
const VALID_SITUATIONS = new Set(["night", "rain", "hot", "cold", "open_now", "powercut"]);

/**
 * Validation stricte de la sortie LLM contre le contrat `supportedIntentContract.json`.
 * Toute valeur hors contrat est neutralisée (intent -> UNKNOWN, champs -> null / []).
 */
export function sanitizeClassifiedPayload(raw, allowedIntentsSet) {
  if (!raw || typeof raw !== "object") return null;
  const intent = typeof raw.intent === "string" && allowedIntentsSet.has(raw.intent) ? raw.intent : "UNKNOWN";
  const category = typeof raw.category === "string" && KNOWN_CATEGORIES.includes(raw.category) ? raw.category : null;
  const city = typeof raw.city === "string" && raw.city.trim().length > 1 ? raw.city.trim() : null;
  const neighborhood = typeof raw.neighborhood === "string" && raw.neighborhood.trim().length > 1 ? raw.neighborhood.trim() : null;
  const maxBudget = Number.isFinite(Number(raw.maxBudget)) && Number(raw.maxBudget) > 0 && Number(raw.maxBudget) <= 2000
    ? Number(raw.maxBudget)
    : null;
  const maxDurationMinutes = Number.isFinite(Number(raw.maxDurationMinutes)) && Number(raw.maxDurationMinutes) >= 10 && Number(raw.maxDurationMinutes) <= 600
    ? Number(raw.maxDurationMinutes)
    : null;
  const budgetLevel = VALID_BUDGETS.has(raw.budgetLevel) ? raw.budgetLevel : (maxBudget && maxBudget <= 35 ? "low" : null);
  const group = VALID_GROUPS.has(raw.group) ? raw.group : null;
  const situation = VALID_SITUATIONS.has(raw.situation) ? raw.situation : null;
  const amenities = Array.isArray(raw.amenities) ? raw.amenities.filter((a) => VALID_AMENITIES.has(a)) : [];
  const excludedCategories = Array.isArray(raw.excludedCategories)
    ? raw.excludedCategories.filter((c) => KNOWN_CATEGORIES.includes(c))
    : [];
  const excludedAmenities = Array.isArray(raw.excludedAmenities)
    ? raw.excludedAmenities.filter((a) => VALID_AMENITIES.has(a))
    : [];

  return {
    intent,
    confidence: intent !== "UNKNOWN" ? LLM_CLASSIFIER_CONFIG.DEFAULT_CONFIDENCE : LLM_CLASSIFIER_CONFIG.UNKNOWN_CONFIDENCE,
    source: "llm_intent_classifier",
    constraints: {
      city,
      cities: city ? [city] : [],
      neighborhood,
      neighborhoods: neighborhood ? [neighborhood] : [],
      category,
      categories: category ? [category] : [],
      maxBudget,
      budgetLevel,
      maxDurationMinutes,
      group,
      situation,
      hasPromo: Boolean(raw.hasPromo),
      hasEvent: Boolean(raw.hasEvent),
      amenities,
      excluded: { amenities: excludedAmenities, categories: excludedCategories },
    },
  };
}

