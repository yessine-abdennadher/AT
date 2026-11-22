import crypto from "node:crypto";
import { ActivityInteraction } from "../models/ActivityInteraction.js";
import { Activity } from "../models/Activity.js";

export const generateUserHash = (req) => {
  if (!req) return "";
  const ip = req.headers?.["x-forwarded-for"]?.split(",")[0]?.trim() || req.socket?.remoteAddress || "";
  const userAgent = req.headers?.["user-agent"] || "";
  if (!ip && !userAgent) return "";
  return crypto.createHash("sha256").update(`${ip}::${userAgent}`).digest("hex");
};

export const normalizeInteractionType = (eventType) => {
  const map = {
    view: "view",
    whatsapp: "whatsapp_click",
    whatsapp_click: "whatsapp_click",
    phone: "phone_click",
    phone_click: "phone_click",
    maps: "maps_click",
    maps_click: "maps_click",
  };
  return map[eventType] || null;
};

export const getCooldownMinutes = (type) => {
  if (type === "view") return 30; // 1 vue comptée par session/IP toutes les 30 min
  if (type === "whatsapp_click") return 10; // 1 clic WhatsApp compté toutes les 10 min
  if (type === "phone_click") return 10;
  if (type === "maps_click") return 10;
  return 5;
};

/**
 * Enregistre une interaction avec déduplication anti-spam.
 * Retourne true si l'interaction a été enregistrée, false si elle a été ignorée par cooldown.
 */
export const recordInteraction = async ({ activityId, eventType, userId = null, req = null }) => {
  const type = normalizeInteractionType(eventType);
  if (!type || !activityId) return { recorded: false, reason: "invalid_params" };

  // Exclure l'auto-interaction du propriétaire de l'établissement pour ne pas fausser les stats
  if (userId) {
    const activityOwner = await Activity.findById(activityId).select("createdBy").lean();
    if (activityOwner?.createdBy && String(activityOwner.createdBy) === String(userId)) {
      return { recorded: false, reason: "owner_self_interaction" };
    }
  }

  const userHash = generateUserHash(req);
  const cooldownMin = getCooldownMinutes(type);
  const cooldownThreshold = new Date(Date.now() - cooldownMin * 60 * 1000);

  // Vérification anti-spam / déduplication si userHash ou userId est disponible
  if (userHash || userId) {
    const duplicateQuery = {
      activityId,
      type,
      createdAt: { $gte: cooldownThreshold },
    };
    if (userId) {
      duplicateQuery.userId = userId;
    } else {
      duplicateQuery.userHash = userHash;
    }

    const recentInteraction = await ActivityInteraction.findOne(duplicateQuery).lean();
    if (recentInteraction) {
      return { recorded: false, reason: "cooldown_active" };
    }
  }

  // Enregistrement dans le journal horodaté
  await ActivityInteraction.create({
    activityId,
    type,
    userId,
    userHash,
  });

  // Incrémentation directe des compteurs scalaires all-time et 30d pour les 4 types
  const counterFieldMap = {
    view: "viewsCount",
    whatsapp_click: "whatsappClicks",
    phone_click: "phoneClicks",
    maps_click: "mapsClicks",
  };
  const counterField = counterFieldMap[type];
  if (counterField) {
    const incUpdate = {
      [`analytics.${counterField}`]: 1,
      [`analytics.${counterField}30d`]: 1,
    };
    await Activity.findByIdAndUpdate(activityId, { $inc: incUpdate }).catch(() => null);
  }

  return { recorded: true, type };
};
