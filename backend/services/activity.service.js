import { Activity } from "../models/Activity.js";
import { User } from "../models/User.js";
import { escapeRegex } from "./activity.utils.js";
import { resolveSfaxDiscoveryDistrict } from "./geo/tunisiaGeoRegistry.js";
import { scheduleImagesCleanup } from "./upload.service.js";

const buildPublicActivityFilter = ({ type, city, category, search, district, intent, parking, wifi, maxPrice } = {}) => {
  const filter = { isApproved: true };
  const andFilters = [];
  if (type) filter.type = type;
  if (city) {
    const cityRegex = new RegExp(escapeRegex(city), "i");
    andFilters.push({ $or: ["city", "cityFr", "cityAr", "cityEn", "translations.fr.city", "translations.ar.city", "translations.en.city"].map((field) => ({ [field]: cityRegex })) });
  }
  if (category) filter.category = category;
  if (district) {
    const resolvedDistrict = resolveSfaxDiscoveryDistrict(district);
    if (!resolvedDistrict) {
      const error = new Error("Quartier de Sfax invalide.");
      error.statusCode = 400;
      throw error;
    }
    filter.district = resolvedDistrict.slug;
  }
  if (parking === "true") filter.parkingAccess = { $in: ["easy", "limited"] };
  if (wifi === "true") filter.wifiQuality = { $in: ["fair", "good", "excellent"] };
  if (maxPrice !== undefined && maxPrice !== null && maxPrice !== "") {
    const cap = Number(maxPrice);
    if (!Number.isNaN(cap) && cap >= 0) {
      andFilters.push({
        $or: [
          { price: { $lte: cap } },
          { priceMin: { $lte: cap } },
        ],
      });
    }
  }
  const intentFilters = {
    study_work: { powerOutlets: true, wifiQuality: { $in: ["good", "excellent"] }, noiseLevel: "low" },
    match_tonight: { sportsBroadcast: true },
    family: { familyFriendly: true },
    nightlife: { liveMusic: true },
    sports_activities: { $or: [{ sportTypes: { $exists: true, $ne: [] } }, { category: "sport" }] },
  };
  if (intent && !Object.prototype.hasOwnProperty.call(intentFilters, intent)) {
    const error = new Error("Filtre d’intention invalide.");
    error.statusCode = 400;
    throw error;
  }
  if (intentFilters[intent]) andFilters.push(intentFilters[intent]);
  if (search && search.trim()) {
    const searchRegex = new RegExp(escapeRegex(search), "i");
    andFilters.push({ $or: [
      { name: searchRegex },
      { nameFr: searchRegex },
      { nameAr: searchRegex },
      { nameEn: searchRegex },
      { description: searchRegex },
      { descriptionFr: searchRegex },
      { descriptionAr: searchRegex },
      { descriptionEn: searchRegex },
      { locationName: searchRegex },
      { locationNameFr: searchRegex },
      { address: searchRegex },
      { tags: { $in: [searchRegex] } },
    ] });
  }
  if (andFilters.length) filter.$and = andFilters;
  return filter;
};

const buildPublicActivityQuery = (id) => ({ _id: id, isApproved: true });

const validateActivityDiscoveryData = (data, existing = {}) => {
  const value = (key) => Object.hasOwn(data, key) ? data[key] : existing[key];
  const city = value("city") || "";
  const district = value("district");
  const priceMin = value("priceMin");
  const priceMax = value("priceMax");
  if (district && !/(sfax|صفاقس)/i.test(city)) {
    const error = new Error("Un quartier de Sfax ne peut être associé qu’à un établissement situé à Sfax.");
    error.statusCode = 400;
    throw error;
  }
  if (priceMin != null && priceMax != null && Number(priceMin) > Number(priceMax)) {
    const error = new Error("Le prix maximum doit être supérieur ou égal au prix minimum.");
    error.statusCode = 400;
    throw error;
  }
};

const buildActivityCreationData = (data, userId, userRole) => ({
  ...data,
  locationName: data.locationName || data.address || `${data.city || "Tunisie"}`,
  imageUrl: data.imageUrl || data.image || "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80",
  description: data.description || `Offre proposée par ${data.name || "l'établissement"}`,
  // Every new activity enters moderation; approval is only changed by the dedicated admin flow.
  isApproved: false,
  createdBy: userId,
  coordinatesVerified: false,
});

const ALLOWED_ACTIVITY_UPDATE_FIELDS = new Set([
  "name", "nameAr", "nameFr", "nameEn",
  "category", "type", "city", "cityFr", "cityAr", "cityEn", "district",
  "locationName", "locationNameFr", "locationNameAr", "locationNameEn", "address",
  "description", "descriptionFr", "descriptionAr", "descriptionEn",
  "price", "priceMin", "priceMax", "priceUnit", "currency",
  "imageUrl", "image", "photos",
  "phone", "whatsapp", "instagram", "tiktok", "website", "mapsUrl", "coordinates",
  "openingHours", "isOpenNow", "hasAirConditioning",
  "parkingAccess", "wifiQuality", "powerOutlets", "noiseLevel",
  "familyFriendly", "kidsArea", "smokeFree", "sportsBroadcast", "liveMusic", "sportTypes",
  "tags", "suitableFor", "menu", "highlight", "badgeFr",
]);

const buildActivityUpdateData = (data = {}) => {
  const safeData = {};
  for (const key of Object.keys(data)) {
    if (ALLOWED_ACTIVITY_UPDATE_FIELDS.has(key) && data[key] !== undefined) {
      safeData[key] = data[key];
    }
  }
  if (!safeData.imageUrl && safeData.image) {
    safeData.imageUrl = safeData.image;
  }
  if (safeData.coordinates) safeData.coordinatesVerified = false;
  return safeData;
};

export const sanitizePublicActivityDates = (activityDoc) => {
  if (!activityDoc) return activityDoc;
  const act = activityDoc.toObject ? activityDoc.toObject() : { ...activityDoc };
  const now = new Date();

  // Filtrer les événements passés / archivés pour le public
  if (act.events && Array.isArray(act.events)) {
    act.events = act.events.filter((evt) => {
      if (evt.isArchived) return false;
      if (evt.endDate && new Date(evt.endDate).getTime() < now.getTime()) return false;
      return true;
    });
  }

  // Désactiver les promotions périmées pour le public
  if (act.promotion && act.promotion.isPromo) {
    if (act.promotion.validUntilDate && new Date(act.promotion.validUntilDate).getTime() < now.getTime()) {
      act.promotion = {
        ...act.promotion,
        isPromo: false,
        isExpired: true,
      };
    }
  }

  // Public activity responses expose aggregate power reports only, never voter IDs.
  if (act.powerReports) {
    act.powerReports = {
      yesVotes: Number(act.powerReports.yesVotes) || 0,
      noVotes: Number(act.powerReports.noVotes) || 0,
      lastReportAt: act.powerReports.lastReportAt || null,
      lastReportStatus: act.powerReports.lastReportStatus || null,
    };
  }

  return act;
};

export const getAllActivities = async ({ type, city, category, search, district, intent, parking, wifi, maxPrice, page = 1, limit = 20 }) => {
  const filter = buildPublicActivityFilter({ type, city, category, search, district, intent, parking, wifi, maxPrice });
  const pageNum = Math.max(1, parseInt(page, 10) || 1);
  const limitNum = Math.min(100, Math.max(1, parseInt(limit, 10) || 20));
  const skip = (pageNum - 1) * limitNum;
  const { getElectricityAlertStatus } = await import("./systemSetting.service.js");
  const [total, rawActivities, electricityAlertActive] = await Promise.all([
    Activity.countDocuments(filter),
    Activity.find(filter)
      .populate("createdBy", "name role establishmentName partnerTier subscriptionStatus")
      .sort({ isFeatured: -1, createdAt: -1 })
      .skip(skip)
      .limit(limitNum),
    getElectricityAlertStatus(),
  ]);
  const totalPages = Math.ceil(total / limitNum) || 1;
  const hasMore = pageNum < totalPages;
  const activities = rawActivities.map(sanitizePublicActivityDates);
  return {
    activities,
    total,
    page: pageNum,
    totalPages,
    hasMore,
    electricityAlertActive,
  };
};

export const getActivityById = async (id) => {
  const activity = await Activity.findOne(buildPublicActivityQuery(id)).populate("createdBy", "name role establishmentName partnerTier subscriptionStatus");
  if (!activity) {
    const error = new Error("Activité introuvable.");
    error.statusCode = 404;
    throw error;
  }
  return sanitizePublicActivityDates(activity);
};

export const createActivity = async (data, userId, userRole) => {
  validateActivityDiscoveryData(data);
  return Activity.create(buildActivityCreationData(data, userId, userRole));
};

export const updateActivity = async (id, data, user) => {
  const activity = await Activity.findById(id);
  if (!activity) {
    const error = new Error("Activité introuvable.");
    error.statusCode = 404;
    throw error;
  }
  if (user.role !== "admin" && activity.createdBy?.toString() !== user.id) {
    const error = new Error("Accès refusé : vous ne pouvez modifier que vos propres activités.");
    error.statusCode = 403;
    throw error;
  }
  validateActivityDiscoveryData(data, activity);

  // Nettoyage de l'ancienne image principale si remplacée
  if (data.imageUrl && activity.imageUrl && data.imageUrl !== activity.imageUrl) {
    scheduleImagesCleanup(activity.imageUrl);
  }

  const updated = await Activity.findByIdAndUpdate(id, buildActivityUpdateData(data), { new: true, runValidators: true });
  if (activity.createdBy) await User.findByIdAndUpdate(activity.createdBy, { lastActivityUpdate: new Date() });
  return updated;
};

export const deleteActivity = async (id, user) => {
  const activity = await Activity.findById(id);
  if (!activity) {
    const error = new Error("Activité introuvable.");
    error.statusCode = 404;
    throw error;
  }
  if (user.role !== "admin" && activity.createdBy?.toString() !== user.id) {
    const error = new Error("Accès refusé : vous ne pouvez supprimer que vos propres activités.");
    error.statusCode = 403;
    throw error;
  }

  // Collecte de toutes les images à purger (principale, galerie, affiches d'événements)
  const imagesToPurge = [
    activity.imageUrl,
    ...(Array.isArray(activity.photos) ? activity.photos : []),
    ...(Array.isArray(activity.events) ? activity.events.map((e) => e.image) : []),
  ].filter(Boolean);

  await activity.deleteOne();

  if (imagesToPurge.length > 0) {
    scheduleImagesCleanup(imagesToPurge);
  }

  return true;
};

export const getSearchSuggestions = async ({ query = "", limit = 6 } = {}) => {
  const limitNum = Math.min(20, Math.max(1, parseInt(limit, 10) || 6));
  const filter = { isApproved: true };

  if (query && typeof query === "string" && query.trim()) {
    const searchRegex = new RegExp(escapeRegex(query.trim()), "i");
    filter.$or = [
      { name: searchRegex },
      { nameFr: searchRegex },
      { nameAr: searchRegex },
      { nameEn: searchRegex },
      { description: searchRegex },
      { locationName: searchRegex },
      { category: searchRegex },
      { city: searchRegex },
      { tags: { $in: [searchRegex] } },
    ];
  }

  const activities = await Activity.find(filter)
    .populate("createdBy", "name role establishmentName partnerTier")
    .limit(limitNum * 2);

  const sorted = activities.sort((a, b) => {
    const aTier = a.createdBy?.partnerTier;
    const bTier = b.createdBy?.partnerTier;
    const aIsPremium = aTier === "premium" || aTier === "pro" || a.isFeatured;
    const bIsPremium = bTier === "premium" || bTier === "pro" || b.isFeatured;

    if (aIsPremium && !bIsPremium) return -1;
    if (!aIsPremium && bIsPremium) return 1;
    return (b.rating || 0) - (a.rating || 0);
  }).slice(0, limitNum);

  return sorted.map((act) => ({
    _id: act._id,
    id: act._id,
    name: act.nameFr || act.name,
    nameAr: act.nameAr || act.name,
    city: act.city,
    locationName: act.locationName || act.city,
    category: act.category,
    price: act.price,
    rating: act.rating,
    imageUrl: act.imageUrl,
    powerBackupMode: Boolean(act.powerBackupMode || act.hasPowerBackup),
    isPremium: Boolean(act.createdBy?.partnerTier === "premium" || act.createdBy?.partnerTier === "pro" || act.isFeatured),
    partnerTier: act.createdBy?.partnerTier || (act.isFeatured ? "premium" : "standard"),
  }));
};

// Stable facade for existing controller imports; implementations live by domain.
export {
  buildPublicActivityFilter,
  buildPublicActivityQuery,
  buildActivityCreationData,
  buildActivityUpdateData,
};
export {
  getRecommendations,
  getRecommendationWindow,
  getStableSurpriseScore,
  buildRecommendationQuery,
} from "./activity-recommendation.service.js";
export {
  getReviews,
  getRecentPublicReviews,
  addReview,
  updateReview,
  deleteReview,
  reactToReview,
  buildReactionTogglePipeline,
  MAX_REACTIONS_PER_REVIEW,
} from "./activity-review.service.js";
export { toggleActivityFavorite } from "./activity-favorite.service.js";
export {
  getActivitiesByCreator,
  updateActivityPromotion,
  deleteActivityPromotion,
  addActivityEvent,
  updateActivityEvent,
  deleteActivityEvent,
} from "./activity-partner.service.js";
export const trackActivityInteraction = async (activityId, eventType, req = null, userId = null) => {
  const { recordInteraction } = await import("./activity-interaction.service.js");
  return recordInteraction({ activityId, eventType, req, userId });
};

export { updatePowerMode, recordPowerReport } from "./activity-power.service.js";
