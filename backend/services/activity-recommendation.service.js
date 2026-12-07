import { Activity } from "../models/Activity.js";
import "../models/User.js";
import { escapeRegex } from "./activity.utils.js";
import { resolveGeoLocation, cleanGeoString } from "./geo/tunisiaGeoRegistry.js";
import { calculateHaversineDistanceKm, getProximityScore } from "./geo/geoDistance.js";

/**
 * Normalisation géographique robuste et stable via le registre centralisé.
 */
export const normalizeCity = (cityStr = "") => {
  const resolved = resolveGeoLocation(cityStr);
  if (resolved) {
    return cleanGeoString(resolved.governorateName);
  }
  return cleanGeoString(cityStr);
};

export const isPromoValid = (activity) => {
  if (!activity?.promotion?.isPromo || !activity.promotion.discountPercent) return false;
  if (!activity.promotion.validUntil) return true;
  const expiry = Date.parse(activity.promotion.validUntil);
  return Number.isNaN(expiry) || expiry >= Date.now();
};

export const hasUpcomingEvents = (activity) => {
  if (!activity?.events || !Array.isArray(activity.events) || activity.events.length === 0) return false;
  return activity.events.some((e) => {
    if (!e || !e.date) return true;
    const parsed = Date.parse(e.date);
    return Number.isNaN(parsed) || parsed >= Date.now() - 24 * 60 * 60 * 1000;
  });
};

export const computeBayesianRating = (rating = 0, reviewCount = 0, m = 5, C = 3.8) => {
  const v = Math.max(0, Number(reviewCount) || 0);
  const R = Math.max(0, Math.min(5, Number(rating) || 0));
  if (v === 0) return 0;
  return (v / (v + m)) * R + (m / (v + m)) * C;
};

export const isColdStartActivity = (activity) => {
  if (!activity) return false;
  if (activity.isNew) return true;
  if (activity.createdAt) {
    const createdTime = new Date(activity.createdAt).getTime();
    if (!Number.isNaN(createdTime)) {
      const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
      return Date.now() - createdTime <= thirtyDaysMs;
    }
  }
  return false;
};

export const diversifyRecommendations = (items, hasExplicitCategory) => {
  if (hasExplicitCategory) return items;
  const categoryCounts = {};
  const primary = [];
  const secondary = [];

  for (const entry of items) {
    const act = entry.activity || entry.item || entry;
    const cat = act.category || "other";
    const count = categoryCounts[cat] || 0;
    if (count < 3) {
      categoryCounts[cat] = count + 1;
      primary.push(entry);
    } else {
      secondary.push(entry);
    }
  }
  return [...primary, ...secondary];
};

export const getRecommendationWindow = ({ page = 1, limit = 20 } = {}) => {
  const pageNum = Math.max(1, Number.parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, Number.parseInt(limit, 10) || 20));
  return { page: pageNum, limit: limitNum, candidateLimit: limitNum * 10 };
};

export const getStableSurpriseScore = (id) => {
  let hash = 0;
  for (const character of String(id)) hash = (Math.imul(hash, 31) + character.charCodeAt(0)) | 0;
  return Math.abs(hash) % 5;
};

/**
 * Construction de la requête MongoDB candidat.
 */
export const buildRecommendationQuery = (filters = {}) => {
  const query = { isApproved: true };

  // 1. Filtrage géographique via registre canonique
  if (typeof filters.city === "string" && filters.city.trim()) {
    const rawCity = filters.city.trim();
    const resolvedGeo = resolveGeoLocation(rawCity);
    const escaped = escapeRegex(rawCity);
    const cityRegex = new RegExp(escaped, "i");
    if (!filters.strictMode) {
      query.city = { $regex: escaped, $options: "i" };
    }

    const cityFields = [
      "city",
      "cityFr",
      "cityAr",
      "cityEn",
      "locationName",
      "locationNameAr",
      "locationNameFr",
      "translations.fr.city",
      "translations.ar.city",
      "translations.en.city",
    ];

    const cityOr = cityFields.map((field) => ({ [field]: cityRegex }));

    // Si résolu dans le registre, ajouter la recherche sur le nom canonique et ses alias
    if (resolvedGeo) {
      const canonicalRegex = new RegExp(escapeRegex(resolvedGeo.delegationName || resolvedGeo.governorateName), "i");
      cityOr.push({ city: canonicalRegex });
      cityOr.push({ locationName: canonicalRegex });
    }

    query.$and = [{ $or: cityOr }];
  }

  // 2. Budget strict vs flexible
  const isBudgetStrict = filters.strictBudget === true || (filters.budgetMax !== undefined && filters.budgetFlexible !== true);
  if (isBudgetStrict && filters.budgetMax !== undefined && Number.isFinite(Number(filters.budgetMax))) {
    query.price = { $lte: Number(filters.budgetMax) };
  }

  const strictAnd = [];
  const possibleMatches = [];
  if (filters.category) {
    if (filters.strictMode) strictAnd.push({ category: filters.category });
    else possibleMatches.push({ category: filters.category });
  }
  if (filters.type) {
    if (filters.strictMode) strictAnd.push({ type: filters.type });
    else possibleMatches.push({ type: filters.type });
  }

  // Si le budget est flexible
  if (!isBudgetStrict && filters.budgetMax !== undefined && Number.isFinite(Number(filters.budgetMax))) {
    possibleMatches.push({ price: { $lte: Math.round(Number(filters.budgetMax) * 1.15) } });
  } else if (filters.budget) {
    possibleMatches.push({ $or: [{ priceTag: filters.budget }, { badge: filters.budget }] });
  }

  if (filters.durationMin !== undefined || filters.durationMax !== undefined) {
    const duration = {};
    if (Number.isFinite(Number(filters.durationMin))) duration.$gte = Number(filters.durationMin);
    if (Number.isFinite(Number(filters.durationMax))) duration.$lte = Number(filters.durationMax);
    if (Object.keys(duration).length) possibleMatches.push({ durationMinutes: duration });
  } else if (filters.duration) possibleMatches.push({ duration: filters.duration });

  if (filters.distanceMax !== undefined && Number.isFinite(Number(filters.distanceMax))) {
    possibleMatches.push({ distanceKm: { $lte: Number(filters.distanceMax) } });
  } else if (filters.distance) possibleMatches.push({ distance: filters.distance });

  if (filters.group) possibleMatches.push({ suitableFor: filters.group });
  if (filters.situation === "powercut") possibleMatches.push({ $or: [{ hasPowerBackup: true }, { isIndoor: false }] });
  if (filters.situation === "hot") possibleMatches.push({ $or: [{ hasAirConditioning: true }, { category: "outdoor" }] });
  if (filters.situation === "rain") possibleMatches.push({ isIndoor: true });

  if (filters.situation === "open_now" || filters.when === "now") {
    possibleMatches.push({ isOpenNow: true });
  }

  if (filters.hasPromo) {
    const now = new Date();
    const promoClause = {
      "promotion.isPromo": true,
      "promotion.isExpired": { $ne: true },
      $or: [
        { "promotion.validUntilDate": null },
        { "promotion.validUntilDate": { $exists: false } },
        { "promotion.validUntilDate": { $gte: now } },
      ],
    };
    if (filters.strictMode) strictAnd.push(promoClause);
    else possibleMatches.push({ "promotion.isPromo": true });
  }

  if (filters.hasEvent) {
    if (filters.strictMode) strictAnd.push({ events: { $elemMatch: { isArchived: { $ne: true } } } });
    else possibleMatches.push({ "events.0": { $exists: true } });
  }

  if (filters.strictMode && Array.isArray(filters.excluded?.categories) && filters.excluded.categories.length) {
    for (const exCat of filters.excluded.categories) {
      const rxEx = new RegExp(escapeRegex(exCat), "i");
      strictAnd.push({ category: { $not: rxEx }, type: { $not: rxEx } });
    }
  }

  if (filters.strictMode && Array.isArray(filters.amenities) && filters.amenities.length) {
    for (const am of filters.amenities) {
      if (am === "wifi") strictAnd.push({ $or: [{ wifiQuality: { $in: ["fair", "good", "excellent"] } }, { amenities: /wifi/i }] });
      else if (am === "climatisation") strictAnd.push({ $or: [{ hasAirConditioning: true }, { amenities: /clim/i }] });
      else if (am === "power_backup") strictAnd.push({ $or: [{ hasPowerBackup: true }, { amenities: /backup|electrog/i }] });
      else if (am === "parking") strictAnd.push({ $or: [{ parkingAccess: { $in: ["easy", "limited"] } }, { amenities: /parking/i }] });
      else if (am === "calme") strictAnd.push({ $or: [{ noiseLevel: "low" }, { amenities: /calme/i }] });
      else if (am === "music") strictAnd.push({ $or: [{ liveMusic: true }, { amenities: /musi/i }] });
      else strictAnd.push({ amenities: new RegExp(escapeRegex(String(am).replace(/_/g, " ")), "i") });
    }
  }

  // Sortie ce soir
  if (filters.situation === "night" || filters.when === "tonight") {
    possibleMatches.push({
      $or: [
        { "events.0": { $exists: true } },
        { "promotion.isPromo": true },
        { closingTime: { $gte: "21:00" } },
      ],
    });
  }

  // Sortie week-end
  if (filters.when === "weekend") {
    possibleMatches.push({
      $or: [
        { category: { $in: ["fun", "outdoor", "sport"] } },
        { suitableFor: { $in: ["Famille", "Amis"] } },
        { openDays: { $in: ["Samedi", "Dimanche", "Tous les jours", "Week-end"] } },
      ],
    });
  }

  if (strictAnd.length) {
    query.$and = [...(query.$and || []), ...strictAnd];
  }

  if (possibleMatches.length) {
    query.$and = [...(query.$and || []), { $or: possibleMatches }];
  }

  return query;
};

/**
 * Calcul du score mathématique unifié (79 pts max) et classement final.
 */
export const getRecommendations = async (filters = {}, sortBy = "rating", pagination = {}) => {
  const { page, limit, candidateLimit } = getRecommendationWindow(pagination);
  const activities = await Activity.find(buildRecommendationQuery(filters))
    .populate("createdBy", "name role establishmentName partnerTier subscriptionStatus")
    .sort({ rating: -1, _id: 1 })
    .limit(candidateLimit)
    .lean();

  // Résolution géographique pour calcul de distance GPS
  const userGeo = typeof filters.city === "string" ? resolveGeoLocation(filters.city) : null;
  const userCoords = filters.userLatitude && filters.userLongitude
    ? { latitude: Number(filters.userLatitude), longitude: Number(filters.userLongitude) }
    : userGeo?.coords || null;

  const scoredActivities = activities
    .map((activity) => {
      let score = 0;

      // 1. Pilier Affinité Thématique, Budget & Proximité GPS (max 26 pts)
      if (filters.type && activity.type === filters.type) score += 6;
      if (filters.category && activity.category === filters.category) score += 6;

      const hasBudgetConstraint = filters.budgetMax !== undefined && Number.isFinite(Number(filters.budgetMax));
      if (hasBudgetConstraint && activity.price !== undefined) {
        if (activity.price <= Number(filters.budgetMax)) {
          score += 6;
        } else if (filters.budgetFlexible && activity.price <= Number(filters.budgetMax) * 1.15) {
          score += 3;
        }
      } else if (filters.budget && (activity.priceTag === filters.budget || activity.badge === filters.budget)) {
        score += 4;
      }

      if (filters.durationMin !== undefined || filters.durationMax !== undefined) {
        const minutes = activity.durationMinutes ?? 90;
        const minOk = filters.durationMin === undefined || minutes >= Number(filters.durationMin);
        const maxOk = filters.durationMax === undefined || minutes <= Number(filters.durationMax);
        if (minOk && maxOk) score += 3;
      } else if (filters.duration && activity.duration === filters.duration) {
        score += 2;
      }

      // Proximité GPS réelle (Haversine) ou Distance déclarée
      const actCoords = activity.coordinates?.latitude && activity.coordinates?.longitude
        ? activity.coordinates
        : null;
      let calculatedDistance = null;

      if (userCoords && actCoords) {
        calculatedDistance = calculateHaversineDistanceKm(userCoords, actCoords);
      }

      if (calculatedDistance !== null) {
        score += getProximityScore(calculatedDistance); // 1 à 4 pts
      } else if (filters.distanceMax !== undefined && activity.distanceKm !== undefined) {
        if (activity.distanceKm <= Number(filters.distanceMax)) score += 3;
      } else if (filters.distance && (activity.distance === filters.distance || `${activity.distanceKm} km` === filters.distance)) {
        score += 2;
      }

      if (filters.group && Array.isArray(activity.suitableFor) && activity.suitableFor.includes(filters.group)) {
        score += 4;
      }

      // 2. Pilier Qualité & Preuve Sociale (max 20 pts)
      const currentRating = typeof activity.rating === "number" ? activity.rating : 0;
      const reviewsCount = typeof activity.reviewsCount === "number"
        ? activity.reviewsCount
        : typeof activity.reviewCount === "number"
          ? activity.reviewCount
          : 0;

      const bayesianRating = computeBayesianRating(currentRating, reviewsCount);
      const ratingScore = Math.min(15, bayesianRating * 3);
      const reviewsBonus = Math.min(5, Math.log10(reviewsCount + 1) * 2.5);

      const isCold = isColdStartActivity(activity);
      const coldStartBonus = isCold && reviewsCount < 3 ? 3 : 0;

      score += Math.min(20, ratingScore + reviewsBonus + coldStartBonus);

      // 3. Pilier Temporalité Réelle (« C'est pour quand ? ») - max 10 pts
      if (filters.when === "now" || filters.situation === "open_now") {
        if (activity.isOpenNow === true) score += 6;
        if (activity.hasPowerBackup || activity.powerBackupMode) score += 4;
      } else if (filters.when === "tonight" || filters.situation === "night") {
        if (hasUpcomingEvents(activity)) score += 6;
        if (activity.closingTime && activity.closingTime >= "21:00") score += 4;
      } else if (filters.when === "weekend") {
        if (activity.category === "fun" || activity.category === "outdoor") score += 4;
        const openDays = Array.isArray(activity.openDays) ? activity.openDays : [];
        const isOpenWeekend = openDays.some((d) => ["Samedi", "Dimanche", "Tous les jours", "Week-end"].includes(d));
        if (isOpenWeekend || openDays.length === 0) score += 3;
        if (Array.isArray(activity.suitableFor) && (activity.suitableFor.includes("Famille") || activity.suitableFor.includes("Amis"))) {
          score += 3;
        }
      }

      // Situations Climat & Urgence
      if (filters.situation === "powercut") {
        score += activity.hasPowerBackup || !activity.isIndoor ? 6 : -8;
      } else if (filters.situation === "hot") {
        if (activity.hasAirConditioning || activity.category === "outdoor") score += 4;
      } else if (filters.situation === "rain") {
        score += activity.isIndoor ? 5 : -8;
      } else if (filters.situation === "surprise_me") {
        score += getStableSurpriseScore(activity._id);
      }

      // 4. Pilier Fraîcheur & Live Réel (max 6 pts)
      if (isPromoValid(activity)) score += 6;

      // 5. Pilier Engagement Réel Normalisé sur 30 jours (max 9 pts - P1)
      const whatsappClicks = activity.analytics?.whatsappClicks30d ?? activity.analytics?.whatsappClicks ?? 0;
      const viewsCount = activity.analytics?.viewsCount30d ?? activity.analytics?.viewsCount ?? 0;
      const engagementScore =
        Math.min(6, Math.log2(whatsappClicks + 1) * 2) +
        Math.min(3, Math.log10(viewsCount + 1) * 1.5);
      score += engagementScore;

      const passesRelevance = score > 0 || Object.keys(filters).length === 0 || Boolean(filters.city);

      // 6. Pilier Abonnement Partenaire Rééquilibré (max 8 pts - P1)
      if (passesRelevance) {
        const ownerTier = activity.createdBy?.partnerTier || activity.partnerTier || "standard";
        const subStatus = activity.createdBy?.subscriptionStatus;
        const isTierActive = !subStatus || subStatus === "active" || activity.createdBy?.role === "admin";
        const effectiveTier = isTierActive ? ownerTier : "standard";

        const isQualityAcceptable = Number.isFinite(currentRating) && currentRating >= 3.5 && reviewsCount >= 1;

        if (isQualityAcceptable) {
          if (effectiveTier === "premium" || activity.isFeatured) {
            score += 8;
          } else if (effectiveTier === "pro") {
            score += 4;
          }
        }
      }

      return {
        activity: {
          ...activity,
          realDistanceKm: calculatedDistance,
        },
        score,
        passesRelevance,
      };
    })
    .filter(({ passesRelevance }) => passesRelevance)
    .sort((a, b) => {
      let order;
      if (sortBy === "price") order = (a.activity.price ?? 0) - (b.activity.price ?? 0);
      else if (sortBy === "distance") order = (a.activity.realDistanceKm ?? a.activity.distanceKm ?? 0) - (b.activity.realDistanceKm ?? b.activity.distanceKm ?? 0);
      else order = b.score - a.score || (b.activity.rating ?? 0) - (a.activity.rating ?? 0);
      return order || String(a.activity._id).localeCompare(String(b.activity._id));
    });

  // 7. Diversification Post-Scoring (P2)
  const diversified = diversifyRecommendations(scoredActivities, Boolean(filters.category))
    .map(({ activity, score }) => ({ ...activity, matchScore: score }));

  const offset = (page - 1) * limit;
  return {
    activities: diversified.slice(offset, offset + limit),
    page,
    limit,
    hasMore: diversified.length > offset + limit || activities.length === candidateLimit,
    totalCount: diversified.length,
  };
};
