const esc = (v) => String(v).replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const rx = (v) => new RegExp(esc(v), "i");

const CATEGORY_ALIASES = Object.freeze({
  cafe: ["cafe", "café", "coffee", "salon de thé"],
  restaurant: ["restaurant", "resto"],
  plage: ["plage", "beach"],
  parc: ["parc", "park", "jardin", "nature"],
  gaming: ["gaming", "jeux", "game"],
  sport: ["sport", "fitness", "gym"],
  culture: ["culture", "musée", "cinéma", "théâtre"],
  "bien-etre": ["bien-être", "bien-etre", "spa", "wellness"],
});

const categoryRegex = (category) => new RegExp((CATEGORY_ALIASES[category] || [category]).map(esc).join("|"), "i");

function amenityClause(amenity) {
  switch (amenity) {
    case "wifi": return { $or: [{ wifiQuality: { $in: ["fair", "good", "excellent"] } }, { amenities: rx("wifi") }] };
    case "climatisation": return { $or: [{ hasAirConditioning: true }, { amenities: rx("clim") }] };
    case "power_backup":
      return {
        $or: [
          { powerBackupMode: true },
          { hasPowerBackup: true },
          { "powerReports.lastReportStatus": "light_on" },
          { amenities: rx("backup|electrog|générateur") },
        ],
      };
    case "sports_broadcast":
      return { $or: [{ sportsBroadcast: true }, { amenities: rx("match|sports") }] };
    case "coworking":
      return {
        $and: [
          { powerOutlets: true },
          { wifiQuality: { $in: ["good", "excellent"] } },
          { noiseLevel: "low" },
        ],
      };
    case "kids_area":
      return { $or: [{ kidsArea: true }, { familyFriendly: true }] };
    case "smoke_free":
      return { smokeFree: true };
    case "parking": return { $or: [{ parkingAccess: { $in: ["easy", "limited"] } }, { amenities: rx("parking") }] };
    case "calme": return { $or: [{ noiseLevel: "low" }, { amenities: rx("calme") }] };
    case "music": return { $or: [{ liveMusic: true }, { amenities: rx("musi") }] };
    default: return { amenities: rx(amenity.replace("_", " ")) };
  }
}

/**
 * Transforme les contraintes actives en filtre MongoDB. `skip` permet de relâcher des critères.
 */
export function buildActivityQuery(constraints = {}, { skip = [] } = {}) {
  const and = [];
  if (constraints.categories?.length && !skip.includes("category")) {
    const catClauses = constraints.categories.map((c) => {
      if (c === "cafe") {
        return { $or: [{ type: "cafe" }, { name: rx("café|cafe|coffee|salon de thé|lounge") }, { category: "cafe" }] };
      }
      if (c === "restaurant") {
        return { $or: [{ type: "restaurant" }, { name: rx("restaurant|resto|pizzeria|snack|grill") }, { category: "restaurant" }] };
      }
      if (c === "culture" || c === "creative") {
        return { $or: [{ category: { $in: ["culture", "creative"] } }, { category: categoryRegex(c) }] };
      }
      return { category: categoryRegex(c) };
    });
    and.push({ $or: catClauses });
  }
  if (constraints.city && !skip.includes("city")) {
    const cityRx = rx(constraints.city);
    and.push({ $or: [{ city: cityRx }, { locationName: cityRx }, { address: cityRx }] });
  }
  const neighborhood = constraints.neighborhood || (constraints.neighborhoods?.[0]);
  if ((neighborhood || constraints.districtSlug) && !skip.includes("neighborhood")) {
    const orList = [];
    if (constraints.districtSlug) orList.push({ district: constraints.districtSlug });
    if (neighborhood) {
      const neighRx = rx(neighborhood);
      orList.push({ district: neighRx }, { address: neighRx }, { locationName: neighRx }, { name: neighRx }, { description: neighRx });
    }
    and.push({ $or: orList });
  }
  if (constraints.sportType && !skip.includes("sportType")) {
    const sportRx = rx(constraints.sportType);
    and.push({ $or: [{ sportTypes: sportRx }, { tags: sportRx }, { name: sportRx }, { description: sportRx }] });
  }
  if (constraints.hasLoyalty && !skip.includes("loyalty")) {
    and.push({ "loyaltyProgram.isActive": true });
  }
  if (constraints.dishQuery && !skip.includes("dish")) {
    const dishRx = rx(constraints.dishQuery);
    const budgetCap = Number.isFinite(constraints.maxBudget) && constraints.maxBudget > 0 ? constraints.maxBudget : null;
    const itemMatch = {
      $or: [{ name: dishRx }, { nameAr: dishRx }, { description: dishRx }],
      ...(budgetCap !== null ? { price: { $lte: budgetCap } } : {}),
    };
    and.push({
      $or: [
        { "menu.sections": { $elemMatch: { items: { $elemMatch: itemMatch } } } },
        { tags: dishRx },
        { description: dishRx },
      ],
    });
  }
  if (!skip.includes("budget")) {
    // Un montant explicite ("moins de 20 dt") prime sur le palier générique "low".
    const budgetCap = Number.isFinite(constraints.maxBudget) && constraints.maxBudget > 0
      ? constraints.maxBudget
      : (constraints.budgetLevel === "low" ? 35 : null);
    if (budgetCap !== null) {
      and.push({ $or: [{ price: { $lte: budgetCap } }, { priceMin: { $lte: budgetCap } }, { priceMax: { $lte: budgetCap } }] });
    }
  }
  if (Number.isFinite(constraints.maxDurationMinutes) && constraints.maxDurationMinutes > 0 && !skip.includes("duration")) {
    and.push({ durationMinutes: { $lte: constraints.maxDurationMinutes } });
  }
  if ((constraints.situation === "cold" || constraints.situation === "rain") && !skip.includes("situation")) {
    and.push({ $or: [{ isIndoor: true }, { category: { $ne: "outdoor" } }] });
  }
  if (constraints.situation === "hot" && !skip.includes("situation")) {
    and.push({ $or: [{ hasAirConditioning: true }, { isIndoor: true }, { category: { $in: ["plage", "beach", "pool", "outdoor"] } }] });
  }
  if (constraints.group && !skip.includes("group")) {
    and.push({
      $or: [
        { suitableFor: constraints.group },
        { category: constraints.group },
        { name: rx(constraints.group) },
        { description: rx(constraints.group) },
      ],
    });
  }
  if (constraints.hasPromo && !skip.includes("promo")) {
    const now = new Date();
    and.push({
      "promotion.isPromo": true,
      "promotion.isExpired": { $ne: true },
      $or: [
        { "promotion.validUntilDate": null },
        { "promotion.validUntilDate": { $exists: false } },
        { "promotion.validUntilDate": { $gte: now } },
      ],
    });
  }
  if (constraints.hasEvent && !skip.includes("event")) {
    const now = new Date();
    if (constraints.eventDateScope === "today") {
      const tunisParts = new Intl.DateTimeFormat("en-CA", {
        timeZone: "Africa/Tunis",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
      }).formatToParts(now);
      const y = tunisParts.find((p) => p.type === "year")?.value;
      const m = tunisParts.find((p) => p.type === "month")?.value;
      const d = tunisParts.find((p) => p.type === "day")?.value;
      const dateStr = `${y}-${m}-${d}`;
      const startOfToday = new Date(`${dateStr}T00:00:00.000+01:00`);
      const endOfToday = new Date(`${dateStr}T23:59:59.999+01:00`);
      and.push({
        events: {
          $elemMatch: {
            isArchived: { $ne: true },
            $or: [
              { date: dateStr },
              {
                startDate: { $lte: endOfToday },
                $or: [{ endDate: { $gte: startOfToday } }, { endDate: null }, { endDate: { $exists: false } }],
              },
            ],
          },
        },
      });
    } else {
      and.push({
        events: {
          $elemMatch: {
            isArchived: { $ne: true },
            $or: [{ endDate: null }, { endDate: { $exists: false } }, { endDate: { $gte: now } }],
          },
        },
      });
    }
  }
  if (!skip.includes("amenities")) {
    for (const amenity of constraints.amenities || []) and.push(amenityClause(amenity));
  }
  for (const category of constraints.excluded?.categories || []) {
    if (category === "cafe") {
      and.push({
        type: { $not: rx("cafe|café") },
        name: { $not: rx("café|cafe|coffee|salon de thé") },
        category: { $not: categoryRegex("cafe") },
      });
    } else if (category === "restaurant") {
      and.push({
        type: { $not: rx("restaurant|resto") },
        name: { $not: rx("restaurant|resto|pizzeria") },
        category: { $not: categoryRegex("restaurant") },
      });
    } else {
      and.push({
        category: { $not: categoryRegex(category) },
        name: { $not: categoryRegex(category) },
      });
    }
  }
  return and.length ? { $and: and } : {};
}

