import { User } from "../models/User.js";
import { Notification } from "../models/Notification.js";
import { Activity } from "../models/Activity.js";

/**
 * Quotas mensuels officiels de notifications push ciblées selon le palier partenaire
 * - Standard : 0 push / mois (accès consultation / fiche basique)
 * - Pro : 2 push géolocalisés / mois (rayon proximité 15 km)
 * - Premium : 10 push ciblés / mois (Soirées spéciales, offres promos flash, rayon étendu)
 */
export const TIER_PUSH_QUOTAS = {
  standard: 0,
  pro: 2,
  premium: 10,
};

export async function findPartnerUserById(userId) {
  return User.findById(userId);
}

/**
 * Formule Haversine pour calculer la distance à vol d'oiseau (en kilomètres)
 */
export function calculateHaversineDistance(lat1, lon1, lat2, lon2) {
  if (lat1 === null || lon1 === null || lat2 === null || lon2 === null) return Infinity;
  const toRad = (x) => (x * Math.PI) / 180;
  const R = 6371; // Rayon de la Terre en km

  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Calcule et réinitialise automatiquement le quota mensuel si le cycle mensuel est écoulé
 */
export async function getPartnerPushQuota(partnerUser) {
  if (!partnerUser) {
    throw new Error("Utilisateur partenaire introuvable.");
  }

  const tier = partnerUser.partnerTier || "standard";
  const monthlyAllowed = TIER_PUSH_QUOTAS[tier] ?? 0;

  // Initialisation si l'objet n'existe pas
  if (!partnerUser.pushQuotas) {
    partnerUser.pushQuotas = {
      monthlyAllowed,
      usedThisMonth: 0,
      quotaResetAt: new Date(),
      history: [],
    };
  }

  const now = new Date();
  const resetAt = partnerUser.pushQuotas.quotaResetAt
    ? new Date(partnerUser.pushQuotas.quotaResetAt)
    : new Date();

  // Si plus de 30 jours se sont écoulés ou mois différent
  const daysDiff = (now.getTime() - resetAt.getTime()) / (1000 * 60 * 60 * 24);
  const isDifferentMonth = now.getMonth() !== resetAt.getMonth() || now.getFullYear() !== resetAt.getFullYear();

  let hasModified = false;

  if (daysDiff >= 30 || isDifferentMonth) {
    partnerUser.pushQuotas.usedThisMonth = 0;
    partnerUser.pushQuotas.quotaResetAt = now;
    hasModified = true;
  }

  if (partnerUser.pushQuotas.monthlyAllowed !== monthlyAllowed) {
    partnerUser.pushQuotas.monthlyAllowed = monthlyAllowed;
    hasModified = true;
  }

  if (hasModified && typeof partnerUser.save === "function") {
    await partnerUser.save();
  }

  const used = partnerUser.pushQuotas.usedThisMonth || 0;
  const remaining = Math.max(0, monthlyAllowed - used);

  // Prochaine date de réinitialisation (30 jours après resetAt)
  const nextResetDate = new Date(partnerUser.pushQuotas.quotaResetAt.getTime() + 30 * 24 * 60 * 60 * 1000);

  return {
    tier,
    monthlyAllowed,
    usedThisMonth: used,
    remainingQuota: remaining,
    canSend: remaining > 0,
    quotaResetAt: partnerUser.pushQuotas.quotaResetAt,
    nextResetDate,
    history: partnerUser.pushQuotas.history || [],
  };
}

/**
 * Résout l'audience cible pour une campagne push partenaire
 * - Compte PRO : Géolocalisation dans un rayon de 15 km (ou rayon personnalisé max 25 km)
 * - Compte PREMIUM : Clients ayant mis en favori l'établissement + utilisateurs de la ville / catégorie + rayon 25 km
 */
export async function resolveTargetAudience(partnerUser, campaignType = "geo_proximity", customRadiusKm = null) {
  const tier = partnerUser.partnerTier || "standard";
  const partnerId = partnerUser._id || partnerUser.id;

  // Récupération des activités du partenaire pour identifier les favoris et coordonnées
  const partnerActivities = await Activity.find({
    createdBy: partnerId,
    status: "approved",
  }).select("_id location city category");

  const partnerActivityIds = partnerActivities.map((a) => a._id);

  // Coordonnées de référence du partenaire (soit dernière position, soit première activité, soit Sfax par défaut)
  let refLat = partnerUser.lastKnownLocation?.latitude;
  let refLng = partnerUser.lastKnownLocation?.longitude;

  if ((!refLat || !refLng) && partnerActivities.length > 0) {
    const actWithCoords = partnerActivities.find(
      (a) => a.location?.coordinates && a.location.coordinates.length === 2
    );
    if (actWithCoords) {
      // Coordonnées GeoJSON [lng, lat]
      refLng = actWithCoords.location.coordinates[0];
      refLat = actWithCoords.location.coordinates[1];
    }
  }

  // Rayon d'action selon palier
  const maxRadiusKm = tier === "premium" ? (customRadiusKm || 25) : (customRadiusKm || 15);

  // Critère de base : utilisateurs avec notifications activées, non le partenaire lui-même
  const candidateUsers = await User.find({
    _id: { $ne: partnerId },
    role: { $in: ["user", "partner"] },
    "notificationPreferences.pushEnabled": { $ne: false },
  }).select("_id name email pushToken lastKnownLocation city favorites");

  if (!candidateUsers || candidateUsers.length === 0) {
    return [];
  }

  const targetedUsers = candidateUsers.filter((u) => {
    // 1. Pour les comptes PREMIUM : ciblage prioritaire des utilisateurs ayant mis en favori
    if (tier === "premium") {
      const hasFavorited = u.favorites && u.favorites.some((favId) =>
        partnerActivityIds.some((pActId) => pActId.toString() === favId.toString())
      );
      if (hasFavorited) return true;
    }

    // 2. Ciblage par proximité géographique (Haversine)
    if (refLat && refLng && u.lastKnownLocation?.latitude && u.lastKnownLocation?.longitude) {
      const distance = calculateHaversineDistance(
        refLat,
        refLng,
        u.lastKnownLocation.latitude,
        u.lastKnownLocation.longitude
      );
      if (distance <= maxRadiusKm) return true;
    }

    // 3. Repli si aucune position GPS : correspondance par ville
    if (partnerUser.city && u.city && partnerUser.city.toLowerCase().trim() === u.city.toLowerCase().trim()) {
      return true;
    }

    // Si le compte est premium pour une soirée/promo majeure et qu'aucun critère restrictif n'a matché
    if (tier === "premium" && (campaignType === "event" || campaignType === "promo")) {
      return true;
    }

    return false;
  });

  return targetedUsers;
}

/**
 * Envoie un lot de notifications via le service Expo Push API
 */
export async function sendExpoPushNotifications(messages) {
  if (!messages || messages.length === 0) return { success: true, sentCount: 0 };

  const EXPO_PUSH_URL = "https://exp.host/--/api/v2/push/send";
  const chunks = [];
  const chunkSize = 100;

  for (let i = 0; i < messages.length; i += chunkSize) {
    chunks.push(messages.slice(i, i + chunkSize));
  }

  let totalSent = 0;
  for (const chunk of chunks) {
    try {
      const response = await fetch(EXPO_PUSH_URL, {
        method: "POST",
        headers: {
          Accept: "application/json",
          "Accept-encoding": "gzip, deflate",
          "Content-Type": "application/json",
        },
        body: JSON.stringify(chunk),
      });

      if (response.ok) {
        totalSent += chunk.length;
      } else {
        console.warn(`[PartnerPushService] Erreur lors de l'envoi Expo Push (${response.status})`);
      }
    } catch (err) {
      console.warn("[PartnerPushService] Échec réseau Expo Push API :", err);
    }
  }

  return { success: true, sentCount: totalSent };
}

/**
 * Diffuse une campagne de notification push partenaire :
 * 1. Vérifie et décrémente le quota mensuel
 * 2. Résout l'audience ciblée (géolocalisation / favoris)
 * 3. Enregistre une notification In-App dans MongoDB (icône cloche)
 * 4. Expédie les alertes mobiles natives via Expo Push API
 * 5. Consigne la campagne dans l'historique du partenaire
 */
export async function broadcastPartnerPush(partnerUser, {
  title,
  body,
  campaignType = "geo_proximity",
  activityId = null,
  customRadiusKm = null,
}) {
  if (!title || !title.trim()) {
    throw new Error("Le titre de la notification est obligatoire (max 50 caractères).");
  }
  if (!body || !body.trim()) {
    throw new Error("Le message de la notification est obligatoire (max 140 caractères).");
  }

  const cleanTitle = title.trim().substring(0, 50);
  const cleanBody = body.trim().substring(0, 140);

  // 1. Contrôle du quota mensuel
  const quota = await getPartnerPushQuota(partnerUser);
  if (quota.remainingQuota <= 0) {
    const error = new Error(
      quota.monthlyAllowed === 0
        ? "Votre formule Standard ne permet pas l'envoi de notifications push. Passez au palier Pro (2 pushs/mois) ou Premium (10 pushs/mois) !"
        : `Vous avez atteint votre quota mensuel de notifications (${quota.usedThisMonth}/${quota.monthlyAllowed}). Prochain renouvellement le ${quota.nextResetDate.toLocaleDateString("fr-FR")}.`
    );
    error.statusCode = 403;
    error.quota = quota;
    throw error;
  }

  // 2. Résolution de l'audience ciblée
  const audience = await resolveTargetAudience(partnerUser, campaignType, customRadiusKm);

  // Résolution de l'activité cible (rend la notification 100% cliquable)
  let targetActivityId = activityId;
  if (!targetActivityId) {
    const partnerId = partnerUser._id || partnerUser.id;
    const defaultAct = await Activity.findOne({ createdBy: partnerId });
    if (defaultAct) {
      targetActivityId = defaultAct._id;
    }
  }

  const ctaLabel =
    campaignType === "promo"
      ? { fr: "Voir la promotion", ar: "عرض التخفيض", en: "View Deal" }
      : campaignType === "event"
      ? { fr: "Détails de la soirée", ar: "تفاصيل السهرة", en: "Event Details" }
      : { fr: "Découvrir l'établissement", ar: "زيارة المكان", en: "Discover Venue" };

  // 3. Création de la notification In-App dans MongoDB pour que tous les utilisateurs ciblés la voient
  const notifType = campaignType === "event" ? "event" : (campaignType === "promo" ? "promo" : "partner_broadcast");
  const notifCategory = campaignType === "promo" ? "offers_reviews" : "alerts";
  const iconName = campaignType === "event" ? "sparkles" : (campaignType === "promo" ? "pricetag" : "megaphone");

  const inAppNotif = await Notification.create({
    recipient: null, // Broadcast visible par les utilisateurs dans leur boîte de réception
    targetRole: "all",
    category: notifCategory,
    type: notifType,
    title: {
      fr: cleanTitle,
      ar: cleanTitle,
      en: cleanTitle,
    },
    description: {
      fr: cleanBody,
      ar: cleanBody,
      en: cleanBody,
    },
    icon: iconName,
    color: "#6366F1",
    badgeLabel: partnerUser.establishmentName || "Partenaire Pro",
    ctaText: ctaLabel,
    ctaIcon: "arrow-forward",
    actionType: targetActivityId ? "activity" : "none",
    activityId: targetActivityId || null,
  });

  // 4. Préparation et envoi des messages Expo Push
  const pushMessages = [];
  for (const user of audience) {
    if (user.pushToken && user.pushToken.startsWith("ExponentPushToken[")) {
      pushMessages.push({
        to: user.pushToken,
        sound: "default",
        title: cleanTitle,
        body: cleanBody,
        badge: 1,
        channelId: campaignType === "event" ? "outings_events" : "promos_deals",
        data: {
          type: "partner_campaign",
          campaignType,
          activityId: targetActivityId ? targetActivityId.toString() : null,
          action: "activity",
          screen: "ActivityDetails",
          notificationId: inAppNotif._id.toString(),
          establishmentName: partnerUser.establishmentName,
        },
      });
    }
  }

  let pushSentResult = { success: true, sentCount: 0 };
  if (pushMessages.length > 0) {
    pushSentResult = await sendExpoPushNotifications(pushMessages);
  }

  // 5. Consommation d'un crédit dans le quota et archivage
  partnerUser.pushQuotas.usedThisMonth = (partnerUser.pushQuotas.usedThisMonth || 0) + 1;
  if (!partnerUser.pushQuotas.history) {
    partnerUser.pushQuotas.history = [];
  }

  partnerUser.pushQuotas.history.unshift({
    sentAt: new Date(),
    title: cleanTitle,
    campaignType,
    audienceCount: audience.length,
  });

  // Conserver au maximum les 30 dernières campagnes
  if (partnerUser.pushQuotas.history.length > 30) {
    partnerUser.pushQuotas.history = partnerUser.pushQuotas.history.slice(0, 30);
  }

  if (typeof partnerUser.save === "function") {
    await partnerUser.save();
  }

  return {
    success: true,
    campaign: {
      title: cleanTitle,
      body: cleanBody,
      campaignType,
      sentAt: new Date(),
    },
    deliveredPushCount: pushSentResult.sentCount,
    audienceCount: audience.length,
    inAppNotificationId: inAppNotif._id,
    quota: {
      tier: quota.tier,
      monthlyAllowed: quota.monthlyAllowed,
      usedThisMonth: partnerUser.pushQuotas.usedThisMonth,
      remainingQuota: Math.max(0, quota.monthlyAllowed - partnerUser.pushQuotas.usedThisMonth),
    },
  };
}
