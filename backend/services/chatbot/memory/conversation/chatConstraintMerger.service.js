const union = (a = [], b = []) => [...new Set([...a, ...b])];

/**
 * Deep Merge additif : les scalaires non nuls remplacent, les listes s'unissent,
 * une exclusion retire l'élément correspondant des critères positifs (et inversement).
 * Gère le topic shift (nouvelle catégorie explicite) et le changement de ville/quartier.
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
    inc.city.toLowerCase() !== prev.city.toLowerCase()
  );

  const hasExplicitNewCategory = Boolean(
    inc.categories?.length &&
    prev.categories?.length &&
    !inc.categories.some((c) => prev.categories.includes(c))
  );
  const hasTopicShift = Boolean(
    hasExplicitNewCategory ||
    (inc.sportType && inc.sportType !== prev.sportType) ||
    (inc.dishQuery && inc.dishQuery !== prev.dishQuery)
  );

  const prevExcludedCats = hasTopicShift ? [] : (prev.excluded?.categories || []);
  const excludedAmenities = union(prev.excluded?.amenities, inc.excluded?.amenities);
  const excludedCategories = union(prevExcludedCats, inc.excluded?.categories)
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

  // Remplacer le quartier actif si un nouveau quartier est fourni, ou le réinitialiser si la ville change
  const neighborhoods = inc.neighborhoods?.length
    ? [...new Set(inc.neighborhoods)]
    : (cityChanged ? [] : (prev.neighborhoods || []));

  const neighborhood =
    inc.neighborhood ||
    (inc.neighborhoods?.length ? inc.neighborhoods[0] : (cityChanged ? null : prev.neighborhood)) ||
    neighborhoods[0] ||
    null;

  // Si l'utilisateur passe explicitement à budgetLevel: "high" sans maxBudget, effacer l'ancien plafond bas
  const clearsPrevMaxBudget = inc.budgetLevel === "high" && !Number.isFinite(inc.maxBudget);
  const maxBudget = Number.isFinite(inc.maxBudget)
    ? inc.maxBudget
    : (!clearsPrevMaxBudget && Number.isFinite(prev.maxBudget) ? prev.maxBudget : null);

  const budgetLevel = Number.isFinite(inc.maxBudget)
    ? (inc.maxBudget <= 35 ? "low" : inc.maxBudget >= 100 ? "high" : null)
    : (inc.budgetLevel || (Number.isFinite(maxBudget) && maxBudget <= 35 ? "low" : prev.budgetLevel) || null);

  const vibes = union(prev.vibes, inc.vibes);
  const hasVibeConflict = VibesConflict(amenities, vibes);

  const hasPromo = hasTopicShift ? Boolean(inc.hasPromo) : Boolean(inc.hasPromo || prev.hasPromo);
  const hasEvent = hasTopicShift ? Boolean(inc.hasEvent) : Boolean(inc.hasEvent || prev.hasEvent);
  const eventDateScope = hasEvent
    ? (inc.eventDateScope || (hasTopicShift ? null : prev.eventDateScope) || null)
    : null;
  const isEvening = hasTopicShift ? Boolean(inc.isEvening) : Boolean(inc.isEvening || prev.isEvening);
  const nearMe = hasTopicShift ? Boolean(inc.nearMe) : Boolean(inc.nearMe || prev.nearMe);

  return {
    city: inc.city || prev.city || null,
    neighborhood,
    neighborhoods,
    districtSlug: inc.districtSlug || (cityChanged ? null : prev.districtSlug) || null,
    sportType: inc.sportType || (hasTopicShift ? null : prev.sportType) || null,
    dishQuery: inc.dishQuery || (hasTopicShift ? null : prev.dishQuery) || null,
    hasLoyalty: hasTopicShift ? Boolean(inc.hasLoyalty) : Boolean(inc.hasLoyalty || prev.hasLoyalty),
    category: categories[0] || null,
    categories,
    budgetLevel,
    maxBudget,
    maxDurationMinutes: Number.isFinite(inc.maxDurationMinutes)
      ? inc.maxDurationMinutes
      : (!hasTopicShift && Number.isFinite(prev.maxDurationMinutes) ? prev.maxDurationMinutes : null),
    nearMe,
    situation: inc.situation || (hasTopicShift ? null : prev.situation) || null,
    group,
    mood: inc.mood || (hasTopicShift ? null : prev.mood) || null,
    hasPromo,
    hasEvent,
    eventDateScope,
    isEvening,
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
