import { Activity } from "../models/Activity.js";
import { User } from "../models/User.js";
import { scheduleTargetedOfferNotification } from "./notification.service.js";
import { scheduleImagesCleanup } from "./upload.service.js";

/**
 * Normalise et calcule les dates réelles (startDate, endDate) pour un événement.
 * Prend en charge :
 * - Dates ISO (ex: "2026-11-28", "2026-11-28T20:00:00Z")
 * - Formats textuels français (ex: "29 Novembre 2026", "Samedi 29 Novembre 2026")
 * - Raccourcis relatifs (ex: "Ce soir", "Vendredi soir", "Samedi soir", "Dimanche")
 */
export const resolveEventDates = (dateStr = "", timeStr = "20:00", customStartDate = null) => {
  const now = new Date();
  let baseDate = customStartDate ? new Date(customStartDate) : new Date();

  if (!customStartDate) {
    const cleanDate = (dateStr || "").trim();
    const lower = cleanDate.toLowerCase();

    if (/^\d{4}-\d{2}-\d{2}/.test(cleanDate) && !isNaN(new Date(cleanDate).getTime())) {
      baseDate = new Date(cleanDate);
    } else if (lower.includes("ce soir") || lower.includes("aujourd'hui")) {
      baseDate = new Date();
    } else if (lower.includes("demain")) {
      baseDate = new Date(now.getTime() + 24 * 60 * 60 * 1000);
    } else if (lower.includes("vendredi")) {
      const day = now.getDay();
      const diff = (5 - day + 7) % 7 || 7;
      baseDate = new Date(now.getTime() + diff * 24 * 60 * 60 * 1000);
    } else if (lower.includes("samedi") || lower.includes("ce week-end")) {
      const day = now.getDay();
      const diff = (6 - day + 7) % 7 || 7;
      baseDate = new Date(now.getTime() + diff * 24 * 60 * 60 * 1000);
    } else if (lower.includes("dimanche")) {
      const day = now.getDay();
      const diff = (0 - day + 7) % 7 || 7;
      baseDate = new Date(now.getTime() + diff * 24 * 60 * 60 * 1000);
    } else {
      const frenchMonths = {
        janvier: 0, février: 1, mars: 2, avril: 3, mai: 4, juin: 5,
        juillet: 6, août: 7, septembre: 8, octobre: 9, novembre: 10, décembre: 11,
      };
      const frMatch = cleanDate.match(/(\d{1,2})\s+([a-zA-Zéû]+)\s*(\d{4})?/i);
      if (frMatch) {
        const day = parseInt(frMatch[1], 10);
        const mStr = frMatch[2].toLowerCase();
        const year = frMatch[3] ? parseInt(frMatch[3], 10) : now.getFullYear();
        if (frenchMonths[mStr] !== undefined) {
          baseDate = new Date(year, frenchMonths[mStr], day);
        }
      } else {
        const ddmmyyyy = cleanDate.match(/(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})/);
        if (ddmmyyyy) {
          baseDate = new Date(parseInt(ddmmyyyy[3], 10), parseInt(ddmmyyyy[2], 10) - 1, parseInt(ddmmyyyy[1], 10));
        }
      }
    }
  }

  let hours = 20;
  let minutes = 0;
  if (timeStr) {
    const timeMatch = timeStr.match(/(\d{1,2})[:h](\d{2})?/i);
    if (timeMatch) {
      hours = parseInt(timeMatch[1], 10);
      minutes = timeMatch[2] ? parseInt(timeMatch[2], 10) : 0;
    }
  }

  const startDate = new Date(baseDate.getFullYear(), baseDate.getMonth(), baseDate.getDate(), hours, minutes, 0, 0);
  const endDate = new Date(startDate.getTime() + 6 * 60 * 60 * 1000);

  return { startDate, endDate };
};

/**
 * Calcule la date réelle de fin de validité d'une promotion pour l'expiration automatique.
 */
export const resolvePromoValidUntilDate = (validUntilStr = "", customDate = null) => {
  if (customDate && !isNaN(new Date(customDate).getTime())) {
    const d = new Date(customDate);
    d.setHours(23, 59, 59, 999);
    return d;
  }

  const now = new Date();
  const clean = (validUntilStr || "").trim();
  const lower = clean.toLowerCase();

  if (/^\d{4}-\d{2}-\d{2}/.test(clean) && !isNaN(new Date(clean).getTime())) {
    const d = new Date(clean);
    d.setHours(23, 59, 59, 999);
    return d;
  }
  if (lower.includes("week-end") || lower.includes("cette semaine")) {
    const day = now.getDay();
    const diff = (7 - day) % 7;
    const sunday = new Date(now.getTime() + diff * 24 * 60 * 60 * 1000);
    sunday.setHours(23, 59, 59, 999);
    return sunday;
  }
  if (lower.includes("fin du mois")) {
    return new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999);
  }
  if (lower.includes("permanente")) {
    return new Date(now.getFullYear() + 2, now.getMonth(), now.getDate());
  }

  const frMatch = clean.match(/(\d{1,2})\s+([a-zA-Zéû]+)\s*(\d{4})?/i);
  if (frMatch) {
    const frenchMonths = {
      janvier: 0, février: 1, mars: 2, avril: 3, mai: 4, juin: 5,
      juillet: 6, août: 7, septembre: 8, octobre: 9, novembre: 10, décembre: 11,
    };
    const day = parseInt(frMatch[1], 10);
    const mStr = frMatch[2].toLowerCase();
    const year = frMatch[3] ? parseInt(frMatch[3], 10) : now.getFullYear();
    if (frenchMonths[mStr] !== undefined) {
      return new Date(year, frenchMonths[mStr], day, 23, 59, 59, 999);
    }
  }

  return new Date(now.getTime() + 30 * 24 * 60 * 60 * 1000);
};

/** Compute reliable partner-level statistics from a list of activities. */
export const computePartnerStats = (activities = []) => {
  const total = activities.length;
  const approved = activities.filter((activity) => activity.isApproved).length;
  const pending = activities.filter((activity) => !activity.isApproved).length;
  const totalReviews = activities.reduce((sum, activity) => sum + (activity.reviewsCount || 0), 0);
  const weightedRatingSum = activities.reduce(
    (sum, activity) => sum + ((activity.reviewsCount || 0) > 0 ? (activity.rating || 0) * (activity.reviewsCount || 0) : 0),
    0
  );
  const averageRating = totalReviews > 0
    ? Number((weightedRatingSum / totalReviews).toFixed(1))
    : 0;
  return { total, approved, pending, totalReviews, averageRating };
};

/** List a partner's activities and account-level activity statistics. */
export const getActivitiesByCreator = async (userId) => {
  const activities = await Activity.find({ createdBy: userId })
    .populate("createdBy", "name role establishmentName phone")
    .sort({ createdAt: -1 })
    .lean();

  const now = new Date();
  const enrichedActivities = activities.map((act) => {
    const events = (act.events || []).map((evt) => {
      const isPast = Boolean(
        evt.isArchived || (evt.endDate && new Date(evt.endDate).getTime() < now.getTime())
      );
      return { ...evt, isPast };
    });

    const isPromoExpired = Boolean(
      act.promotion?.validUntilDate && new Date(act.promotion.validUntilDate).getTime() < now.getTime()
    );

    return {
      ...act,
      events,
      promotion: act.promotion ? { ...act.promotion, isExpired: isPromoExpired } : act.promotion,
    };
  });

  return { activities: enrichedActivities, stats: computePartnerStats(activities) };
};

/** Manage a promotion owned by a Pro/Premium partner. */
export const updateActivityPromotion = async (activityId, userId, promoData) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const error = new Error("Activité introuvable.");
    error.statusCode = 404;
    throw error;
  }
  if (activity.createdBy?.toString() !== userId.toString()) {
    const error = new Error("Accès refusé : vous n'êtes pas le propriétaire de cet établissement.");
    error.statusCode = 403;
    throw error;
  }
  const creator = await User.findById(userId);
  if (!creator || !["pro", "premium"].includes(creator.partnerTier)) {
    const error = new Error("Fonctionnalité réservée aux Partenaires Pro ou Premium : contactez l'administration.");
    error.statusCode = 403;
    throw error;
  }
  const allowedOfferTypes = ["percentage", "bogo", "bundle", "gift", "custom"];
  const offerType = allowedOfferTypes.includes(promoData.offerType)
    ? promoData.offerType
    : "percentage";

  const validUntilDate = resolvePromoValidUntilDate(promoData.validUntil, promoData.validUntilDate);

  activity.promotion = {
    isPromo: Boolean(promoData.isPromo),
    offerType,
    promoType: promoData.promoType === "item" ? "item" : "all",
    discountPercent: Number(promoData.discountPercent) || 0,
    targetItem: promoData.targetItem || "",
    originalPrice: promoData.originalPrice !== undefined ? Number(promoData.originalPrice) : undefined,
    promoPrice: promoData.promoPrice !== undefined ? Number(promoData.promoPrice) : undefined,
    promoLabel: promoData.promoLabel || "",
    validUntil: promoData.validUntil || "",
    validUntilDate,
    isExpired: false,
  };
  await activity.save();
  await User.findByIdAndUpdate(userId, { lastActivityUpdate: new Date() });
  if (activity.promotion.isPromo) {
    const badgeStr =
      offerType === "bogo"
        ? "1+1 OFFERT"
        : offerType === "bundle"
        ? "FORMULE PACK"
        : offerType === "gift"
        ? "CADEAU OFFERT"
        : `PROMO -${activity.promotion.discountPercent}%`;
    scheduleTargetedOfferNotification(activity, {
      category: "offers_reviews",
      type: "promo",
      title: {
        ar: `عرض خاص (${badgeStr}) لدى «${activity.name}»!`,
        fr: `${badgeStr} chez « ${activity.name} » !`,
        en: `${badgeStr} at "${activity.name}"!`,
      },
      description: {
        ar: `عرض خاص: ${activity.promotion.promoLabel || "تخفيض فوري"}. احجز مباشرة عبر حملة.`,
        fr: `Offre spéciale : ${activity.promotion.promoLabel || "Remise immédiate"}. Réservez directement sur Hamla !`,
        en: `Special deal: ${activity.promotion.promoLabel || "Instant discount"}. Book directly on Hamla!`,
      },
      icon: "pricetag",
      color: "#D97706",
      badgeLabel: badgeStr,
      ctaText: { ar: "عرض العرض الترويجي", fr: "Voir l'offre", en: "View deal" },
      ctaIcon: "sparkles",
      actionType: "activity",
      activityId: activity._id,
    });
  }
  return activity;
};

/** Disable / delete a promotion. */
export const deleteActivityPromotion = async (activityId, userId) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const error = new Error("Activité introuvable.");
    error.statusCode = 404;
    throw error;
  }
  if (activity.createdBy?.toString() !== userId.toString()) {
    const error = new Error("Accès refusé : vous n'êtes pas le propriétaire de cet établissement.");
    error.statusCode = 403;
    throw error;
  }

  if (activity.promotion) {
    activity.promotion.isPromo = false;
    activity.promotion.isExpired = true;
  }
  await activity.save();
  return activity;
};

/** Add an event owned by a Pro/Premium partner. */
export const addActivityEvent = async (activityId, userId, eventData) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const error = new Error("Activité introuvable.");
    error.statusCode = 404;
    throw error;
  }
  if (activity.createdBy?.toString() !== userId.toString()) {
    const error = new Error("Accès refusé : vous n'êtes pas le propriétaire de cet établissement.");
    error.statusCode = 403;
    throw error;
  }
  const creator = await User.findById(userId);
  if (!creator || !["pro", "premium"].includes(creator.partnerTier)) {
    const error = new Error("Fonctionnalité réservée aux Partenaires Premium ou Pro : contactez l'administration pour activer l'option.");
    error.statusCode = 403;
    throw error;
  }
  if (!eventData.title) {
    const error = new Error("Le titre de l'événement est obligatoire.");
    error.statusCode = 400;
    throw error;
  }

  const { startDate, endDate } = resolveEventDates(eventData.date, eventData.time, eventData.startDate);

  activity.events.push({
    title: eventData.title,
    image: eventData.image || "",
    date: eventData.date || "",
    time: eventData.time || "",
    startDate,
    endDate,
    description: eventData.description || "",
    category: eventData.category || "music",
    price: Number(eventData.price) || 0,
    isArchived: false,
  });

  await activity.save();
  await User.findByIdAndUpdate(userId, { lastActivityUpdate: new Date() });
  scheduleTargetedOfferNotification(activity, {
    category: "offers_reviews",
    type: "event",
    title: {
      ar: `🎶 سهرة وحدث جديد: «${eventData.title}» لدى «${activity.name}»!`,
      fr: `🎶 Événement live : « ${eventData.title} » chez « ${activity.name} » !`,
      en: `🎶 Live Event: "${eventData.title}" at "${activity.name}"!`,
    },
    description: {
      ar: `موعدكم يوم ${eventData.date || "القريب"} الساعة ${eventData.time || "المساء"}. سارع بالحجز!`,
      fr: `Rendez-vous le ${eventData.date || "ce soir"} à ${eventData.time || "21:00"}. Réservez votre place !`,
      en: `Join on ${eventData.date || "tonight"} at ${eventData.time || "21:00"}. Book your spot!`,
    },
    icon: "musical-notes",
    color: "#8B5CF6",
    badgeLabel: "ÉVÉNEMENT",
    ctaText: { ar: "تفاصيل وحجز", fr: "Voir l'événement", en: "View event" },
    ctaIcon: "calendar-outline",
    actionType: "activity",
    activityId: activity._id,
  });
  return activity;
};

/** Update an existing event owned by a Pro/Premium partner. */
export const updateActivityEvent = async (activityId, userId, eventId, eventData) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const error = new Error("Activité introuvable.");
    error.statusCode = 404;
    throw error;
  }
  if (activity.createdBy?.toString() !== userId.toString()) {
    const error = new Error("Accès refusé : vous n'êtes pas le propriétaire de cet établissement.");
    error.statusCode = 403;
    throw error;
  }

  const event = activity.events.id(eventId) || activity.events.find((e) => e._id?.toString() === eventId?.toString());
  if (!event) {
    const error = new Error("Événement introuvable.");
    error.statusCode = 404;
    throw error;
  }

  if (eventData.title !== undefined) event.title = eventData.title;
  if (eventData.image !== undefined) {
    const oldImage = event.image;
    if (oldImage && oldImage !== eventData.image) {
      scheduleImagesCleanup(oldImage);
    }
    event.image = eventData.image;
  }
  if (eventData.date !== undefined) event.date = eventData.date;
  if (eventData.time !== undefined) event.time = eventData.time;
  if (eventData.description !== undefined) event.description = eventData.description;
  if (eventData.category !== undefined) event.category = eventData.category;
  if (eventData.price !== undefined) event.price = Number(eventData.price) || 0;
  if (eventData.isArchived !== undefined) event.isArchived = Boolean(eventData.isArchived);

  // Recalculer startDate et endDate si la date ou l'heure a changé
  if (eventData.date !== undefined || eventData.time !== undefined || eventData.startDate !== undefined) {
    const { startDate, endDate } = resolveEventDates(event.date, event.time, eventData.startDate);
    event.startDate = startDate;
    event.endDate = endDate;
  }

  await activity.save();
  await User.findByIdAndUpdate(userId, { lastActivityUpdate: new Date() });
  return activity;
};

/** Delete / cancel an existing event. */
export const deleteActivityEvent = async (activityId, userId, eventId) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const error = new Error("Activité introuvable.");
    error.statusCode = 404;
    throw error;
  }
  if (activity.createdBy?.toString() !== userId.toString()) {
    const error = new Error("Accès refusé : vous n'êtes pas le propriétaire de cet établissement.");
    error.statusCode = 403;
    throw error;
  }

  const eventToDelete = activity.events.find((e) => e._id?.toString() === eventId?.toString());
  if (!eventToDelete) {
    const error = new Error("Événement introuvable.");
    error.statusCode = 404;
    throw error;
  }

  const oldImage = eventToDelete.image;
  activity.events = activity.events.filter((e) => e._id?.toString() !== eventId?.toString());

  await activity.save();
  await User.findByIdAndUpdate(userId, { lastActivityUpdate: new Date() });

  if (oldImage) {
    scheduleImagesCleanup(oldImage);
  }

  return activity;
};
