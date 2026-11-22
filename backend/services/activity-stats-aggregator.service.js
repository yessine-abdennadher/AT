import { ActivityInteraction } from "../models/ActivityInteraction.js";
import { Activity } from "../models/Activity.js";
import { SystemSetting } from "../models/SystemSetting.js";

const STATS_LAST_RUN_KEY = "activity_stats_30d_last_run";

/**
 * Recalcule de façon 100% idempotente les vues et clics WhatsApp des 30 derniers jours.
 * Utilise une agrégation MongoDB performante suivie d'un bulkWrite.
 */
export const recalculate30DayActivityStats = async () => {
  const thirtyDaysAgo = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  // 1. Agrégation des interactions horodatées dans la fenêtre des 30 jours (4 types)
  const aggregatedStats = await ActivityInteraction.aggregate([
    {
      $match: {
        createdAt: { $gte: thirtyDaysAgo },
        type: { $in: ["view", "whatsapp_click", "phone_click", "maps_click"] },
      },
    },
    {
      $group: {
        _id: {
          activityId: "$activityId",
          type: "$type",
        },
        count: { $sum: 1 },
      },
    },
  ]);

  // 2. Structurer les comptes par activité
  const activityCounts = new Map();
  for (const entry of aggregatedStats) {
    const actId = String(entry._id.activityId);
    if (!activityCounts.has(actId)) {
      activityCounts.set(actId, {
        viewsCount30d: 0,
        whatsappClicks30d: 0,
        phoneClicks30d: 0,
        mapsClicks30d: 0,
      });
    }
    const current = activityCounts.get(actId);
    if (entry._id.type === "view") {
      current.viewsCount30d = entry.count;
    } else if (entry._id.type === "whatsapp_click") {
      current.whatsappClicks30d = entry.count;
    } else if (entry._id.type === "phone_click") {
      current.phoneClicks30d = entry.count;
    } else if (entry._id.type === "maps_click") {
      current.mapsClicks30d = entry.count;
    }
  }

  // 3. Mise à jour en lot (bulkWrite) idempotente
  const bulkOps = [];

  // Mettre à jour les activités ayant des interactions récentes
  for (const [activityId, counts] of activityCounts.entries()) {
    bulkOps.push({
      updateOne: {
        filter: { _id: activityId },
        update: {
          $set: {
            "analytics.viewsCount30d": counts.viewsCount30d,
            "analytics.whatsappClicks30d": counts.whatsappClicks30d,
            "analytics.phoneClicks30d": counts.phoneClicks30d,
            "analytics.mapsClicks30d": counts.mapsClicks30d,
          },
        },
      },
    });
  }

  // Remettre à 0 les activités n'ayant eu aucune interaction sur 30 jours mais ayant encore des compteurs > 0
  const activeIds = Array.from(activityCounts.keys());
  bulkOps.push({
    updateMany: {
      filter: {
        _id: { $nin: activeIds },
        $or: [
          { "analytics.viewsCount30d": { $gt: 0 } },
          { "analytics.whatsappClicks30d": { $gt: 0 } },
          { "analytics.phoneClicks30d": { $gt: 0 } },
          { "analytics.mapsClicks30d": { $gt: 0 } },
        ],
      },
      update: {
        $set: {
          "analytics.viewsCount30d": 0,
          "analytics.whatsappClicks30d": 0,
          "analytics.phoneClicks30d": 0,
          "analytics.mapsClicks30d": 0,
        },
      },
    },
  });

  if (bulkOps.length > 0) {
    await Activity.bulkWrite(bulkOps);
  }

  // Enregistrer le timestamp du dernier recalcul réussi
  await SystemSetting.findOneAndUpdate(
    { key: STATS_LAST_RUN_KEY },
    { value: new Date().toISOString() },
    { upsert: true, new: true }
  ).catch(() => null);

  return {
    success: true,
    processedActivities: activityCounts.size,
    timestamp: new Date().toISOString(),
  };
};

/**
 * Initialise le planificateur quotidien de recalcul des statistiques 30 jours.
 * S'exécute au démarrage si le dernier run date de plus de 24 heures, puis toutes les 24 heures.
 */
export const initDailyStatsScheduler = async () => {
  try {
    const lastRunSetting = await SystemSetting.findOne({ key: STATS_LAST_RUN_KEY }).lean();
    const lastRun = lastRunSetting?.value ? new Date(lastRunSetting.value).getTime() : 0;
    const oneDayMs = 24 * 60 * 60 * 1000;

    if (Date.now() - lastRun >= oneDayMs) {
      console.log("📊 [Scheduler] Recalcul initial des statistiques glissantes sur 30 jours...");
      await recalculate30DayActivityStats().catch((err) =>
        console.error("❌ [Scheduler] Erreur recalcul 30j :", err.message)
      );
    }

    // Intervalle quotidien (toutes les 24h)
    setInterval(() => {
      recalculate30DayActivityStats().catch((err) =>
        console.error("❌ [Scheduler] Erreur recalcul quotidien 30j :", err.message)
      );
    }, oneDayMs).unref();
  } catch (err) {
    console.error("⚠️ [Scheduler] Impossible d'initialiser le scheduler stats :", err.message);
  }
};
