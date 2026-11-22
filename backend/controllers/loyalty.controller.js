import * as loyaltyService from "../services/loyalty.service.js";

export const getMyCards = async (req, res, next) => {
  try {
    const cards = await loyaltyService.getUserAllLoyaltyCards(req.user.id);
    return res.json({ success: true, cards });
  } catch (err) {
    next(err);
  }
};

export const getActivityCard = async (req, res, next) => {
  try {
    const data = await loyaltyService.getUserLoyaltyCard({
      userId: req.user.id,
      activityId: req.params.activityId,
    });
    return res.json({ success: true, ...data });
  } catch (err) {
    next(err);
  }
};

export const stampCard = async (req, res, next) => {
  try {
    const { activityId, pin } = req.body;
    const result = await loyaltyService.stampLoyaltyCard({
      userId: req.user.id,
      activityId,
      pin,
    });
    return res.json({
      success: true,
      message: `Passage validé ! (${result.card.stampsCount}/${result.requiredStamps})`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

export const redeemReward = async (req, res, next) => {
  try {
    const { activityId, pin } = req.body;
    const result = await loyaltyService.redeemLoyaltyReward({
      userId: req.user.id,
      activityId,
      pin,
    });
    return res.json({
      success: true,
      message: `Récompense débloquée : ${result.rewardLabel}`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};

export const updateLoyaltyProgram = async (req, res, next) => {
  try {
    const activity = await loyaltyService.updatePartnerLoyaltyProgram({
      activityId: req.params.id,
      user: req.user,
      payload: req.body,
    });
    return res.json({
      success: true,
      message: activity.loyaltyProgram.isActive
        ? "Carte de fidélité activée avec succès !"
        : "Carte de fidélité désactivée.",
      loyaltyProgram: activity.loyaltyProgram,
    });
  } catch (err) {
    next(err);
  }
};

export const partnerStampCustomer = async (req, res, next) => {
  try {
    const { activityId, customerQuery, action } = req.body;
    const result = await loyaltyService.partnerStampByCustomerCode({
      activityId,
      partnerUser: req.user,
      customerQuery,
      action,
    });
    return res.json({
      success: true,
      message:
        action === "redeem"
          ? `Récompense validée pour ${result.customerName} !`
          : `+1 Tampon ajouté pour ${result.customerName} (${result.card.stampsCount}/${result.requiredStamps})`,
      ...result,
    });
  } catch (err) {
    next(err);
  }
};
