import { getPartnerPushQuota, broadcastPartnerPush } from "../services/partnerPushService.js";
import { User } from "../models/User.js";

/**
 * Récupère le statut des quotas push mensuels du partenaire connecté
 * GET /api/partner/campaigns/push/quota
 */
export const getPushQuota = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "Utilisateur non trouvé" });
    }
    const quota = await getPartnerPushQuota(user);
    return res.json({ success: true, quota });
  } catch (error) {
    next(error);
  }
};

/**
 * Lance une diffusion ciblée de notifications push & In-App
 * POST /api/partner/campaigns/push
 */
export const sendPartnerPushCampaign = async (req, res, next) => {
  try {
    const userId = req.user?.id || req.user?._id;
    const user = await User.findById(userId);
    if (!user) {
      return res.status(404).json({ success: false, message: "Utilisateur non trouvé" });
    }
    const { title, body, campaignType, activityId, customRadiusKm } = req.body;
    const result = await broadcastPartnerPush(user, {
      title,
      body,
      campaignType,
      activityId,
      customRadiusKm,
    });
    return res.status(201).json(result);
  } catch (error) {
    if (error.statusCode) {
      return res.status(error.statusCode).json({
        success: false,
        message: error.message,
        quota: error.quota,
      });
    }
    next(error);
  }
};
