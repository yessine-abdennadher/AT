import { timingSafeEqual } from "node:crypto";
import { Activity } from "../models/Activity.js";
import { LoyaltyCard } from "../models/LoyaltyCard.js";
import { User } from "../models/User.js";
import { escapeRegex } from "./activity.utils.js";

/**
 * Extracts a clean customer Pass Code or Email from raw input, QR JSON, or QR URL.
 */
export function extractCustomerPassCode(rawInput) {
  const trimmed = String(rawInput || "").trim();
  if (!trimmed) return "";

  // 1. Try JSON QR payload
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed);
      if (parsed && parsed.code) {
        return String(parsed.code).trim().replace(/^#/, "").toUpperCase();
      }
    } catch {
      // ignore invalid JSON
    }
  }

  // 2. Try URL QR payload (e.g. https://hamla.tn/pass/A8F3C1?venue=...)
  const urlMatch = trimmed.match(/\/pass\/([a-zA-Z0-9]+)/i);
  if (urlMatch && urlMatch[1]) {
    return urlMatch[1].toUpperCase();
  }

  // 3. Email
  if (trimmed.includes("@")) {
    return trimmed.toLowerCase();
  }

  // 4. Raw code or "PASS #XXXXXX"
  return trimmed
    .replace(/^PASS\s*/i, "")
    .replace(/^#/, "")
    .trim()
    .toUpperCase();
}

/**
 * Pure helper to validate PIN and check loyalty program eligibility.
 */
export function verifyLoyaltyPin(program, submittedPin) {
  if (!program || !program.isActive) {
    const err = new Error("Programme de fidélité non activé pour cet établissement.");
    err.statusCode = 400;
    throw err;
  }
  const expectedPin = String(program.cashierPin || "").trim();
  if (!expectedPin) {
    const err = new Error("Le code PIN caisse n'est pas configuré pour cet établissement.");
    err.statusCode = 400;
    throw err;
  }
  const actualPin = String(submittedPin || "").trim();
  const expectedBuf = Buffer.from(expectedPin, "utf8");
  const actualBuf = Buffer.from(actualPin, "utf8");
  const isMatch =
    actualBuf.length === expectedBuf.length && timingSafeEqual(actualBuf, expectedBuf);
  if (!actualPin || !isMatch) {
    const err = new Error("Code PIN caisse incorrect.");
    err.statusCode = 403;
    throw err;
  }
}

/**
 * Stamps a user's loyalty card (+1 visit) after validating the partner cashier PIN.
 */
export const stampLoyaltyCard = async ({ userId, activityId, pin }) => {
  const activity = await Activity.findById(activityId).select("+loyaltyProgram.cashierPin");
  if (!activity) {
    const err = new Error("Établissement introuvable.");
    err.statusCode = 404;
    throw err;
  }

  verifyLoyaltyPin(activity.loyaltyProgram, pin);

  let card = await LoyaltyCard.findOne({ user: userId, activity: activityId });
  if (!card) {
    card = new LoyaltyCard({
      user: userId,
      activity: activityId,
      stampsCount: 0,
      totalVisits: 0,
      rewardsRedeemed: 0,
      history: [],
    });
  }

  card.stampsCount += 1;
  card.totalVisits += 1;
  card.lastStampAt = new Date();
  card.history.push({
    date: new Date(),
    action: "stamp",
    note: `Passage validé (${card.stampsCount}/${activity.loyaltyProgram.requiredStamps || 5})`,
  });

  await card.save();
  return {
    card,
    requiredStamps: activity.loyaltyProgram.requiredStamps || 5,
    rewardLabel: activity.loyaltyProgram.rewardLabel || "Récompense fidélité",
    rewardReady: card.stampsCount >= (activity.loyaltyProgram.requiredStamps || 5),
  };
};

/**
 * Redeems the loyalty reward once requiredStamps is reached, resetting stampsCount.
 */
export const redeemLoyaltyReward = async ({ userId, activityId, pin }) => {
  const activity = await Activity.findById(activityId).select("+loyaltyProgram.cashierPin");
  if (!activity) {
    const err = new Error("Établissement introuvable.");
    err.statusCode = 404;
    throw err;
  }

  verifyLoyaltyPin(activity.loyaltyProgram, pin);

  const requiredStamps = activity.loyaltyProgram.requiredStamps || 5;
  const card = await LoyaltyCard.findOne({ user: userId, activity: activityId });

  if (!card || card.stampsCount < requiredStamps) {
    const remaining = requiredStamps - (card ? card.stampsCount : 0);
    const err = new Error(
      `Il vous manque encore ${remaining} tampon(s) avant de réclamer la récompense.`
    );
    err.statusCode = 400;
    throw err;
  }

  card.stampsCount = Math.max(0, card.stampsCount - requiredStamps);
  card.rewardsRedeemed += 1;
  card.history.push({
    date: new Date(),
    action: "redeem",
    note: `Récompense réclamée : ${activity.loyaltyProgram.rewardLabel || "Offre fidélité"}`,
  });

  await card.save();
  return {
    card,
    requiredStamps,
    rewardLabel: activity.loyaltyProgram.rewardLabel || "Récompense fidélité",
    rewardReady: card.stampsCount >= requiredStamps,
  };
};

/**
 * Fetches a user's loyalty card for a specific venue.
 */
export const getUserLoyaltyCard = async ({ userId, activityId }) => {
  const activity = await Activity.findById(activityId).select("name loyaltyProgram");
  if (!activity) {
    const err = new Error("Établissement introuvable.");
    err.statusCode = 404;
    throw err;
  }
  const card = await LoyaltyCard.findOne({ user: userId, activity: activityId });
  const requiredStamps = activity.loyaltyProgram?.requiredStamps || 5;
  const stampsCount = card ? card.stampsCount : 0;

  return {
    isActive: Boolean(activity.loyaltyProgram?.isActive),
    requiredStamps,
    rewardType: activity.loyaltyProgram?.rewardType || "free",
    rewardDiscountPercent: activity.loyaltyProgram?.rewardDiscountPercent || 100,
    rewardLabel: activity.loyaltyProgram?.rewardLabel || "6ème passage offert",
    stampsCount,
    totalVisits: card ? card.totalVisits : 0,
    rewardsRedeemed: card ? card.rewardsRedeemed : 0,
    rewardReady: stampsCount >= requiredStamps,
    customerCode: String(userId).slice(-6).toUpperCase(),
    history: card ? card.history.slice(-10).reverse() : [],
  };
};

/**
 * Fetches all active loyalty cards for the logged-in customer.
 */
export const getUserAllLoyaltyCards = async (userId) => {
  const cards = await LoyaltyCard.find({ user: userId })
    .populate("activity", "name city imageUrl loyaltyProgram")
    .sort({ updatedAt: -1 });
  return cards.filter((c) => c.activity && c.activity.loyaltyProgram?.isActive);
};

/**
 * Partner updates or configures their venue's loyalty program.
 */
export const updatePartnerLoyaltyProgram = async ({ activityId, user, payload }) => {
  const activity = await Activity.findById(activityId).select("+loyaltyProgram.cashierPin");
  if (!activity) {
    const err = new Error("Établissement introuvable.");
    err.statusCode = 404;
    throw err;
  }
  if (user.role !== "admin" && activity.createdBy?.toString() !== user.id) {
    const err = new Error("Accès refusé : vous n'êtes pas le propriétaire de cet établissement.");
    err.statusCode = 403;
    throw err;
  }

  const requiredStamps = Math.min(20, Math.max(2, Number(payload.requiredStamps) || 5));
  const rewardType = ["free", "discount", "gift"].includes(payload.rewardType)
    ? payload.rewardType
    : "free";
  const rewardDiscountPercent =
    rewardType === "free" ? 100 : Math.min(100, Math.max(5, Number(payload.rewardDiscountPercent) || 50));

  const cleanPin = String(payload.cashierPin || activity.loyaltyProgram?.cashierPin || "1234")
    .replace(/\D/g, "")
    .slice(0, 6);

  activity.loyaltyProgram = {
    isActive: Boolean(payload.isActive),
    requiredStamps,
    rewardType,
    rewardDiscountPercent,
    rewardLabel:
      String(payload.rewardLabel || "").trim() ||
      (rewardType === "free"
        ? `${requiredStamps + 1}ème passage offert`
        : `-${rewardDiscountPercent}% sur le ${requiredStamps + 1}ème passage`),
    cashierPin: cleanPin.length >= 4 ? cleanPin : "1234",
  };

  await activity.save();
  return activity;
};

/**
 * Partner directly stamps or redeems a customer's card using their Pass Code or Email
 * (no need for the cashier to touch the customer's phone).
 */
export const partnerStampByCustomerCode = async ({
  activityId,
  partnerUser,
  customerQuery,
  action = "stamp",
}) => {
  const activity = await Activity.findById(activityId);
  if (!activity) {
    const err = new Error("Établissement introuvable.");
    err.statusCode = 404;
    throw err;
  }
  if (partnerUser.role !== "admin" && activity.createdBy?.toString() !== partnerUser.id) {
    const err = new Error("Accès refusé : vous n'êtes pas propriétaire de ce lieu.");
    err.statusCode = 403;
    throw err;
  }
  if (!activity.loyaltyProgram?.isActive) {
    const err = new Error("Veuillez d'abord activer la carte de fidélité pour cet établissement.");
    err.statusCode = 400;
    throw err;
  }

  const cleanQuery = extractCustomerPassCode(customerQuery);
  if (!cleanQuery) {
    const err = new Error("Veuillez saisir le Code Pass (#XXXXXX) ou l'email du client.");
    err.statusCode = 400;
    throw err;
  }

  let targetUser = null;
  if (cleanQuery.includes("@")) {
    targetUser = await User.findOne({ email: cleanQuery.toLowerCase() }).select("_id name email");
  } else {
    const safeSuffix = escapeRegex(cleanQuery);
    const matches = await User.aggregate([
      { $addFields: { idStr: { $toString: "$_id" } } },
      { $match: { idStr: { $regex: `${safeSuffix}$`, $options: "i" } } },
      { $project: { _id: 1, name: 1, email: 1 } },
      { $limit: 1 },
    ]);
    targetUser = matches[0] || null;
  }

  if (!targetUser) {
    const err = new Error("Aucun client trouvé avec ce Code Pass ou cet email.");
    err.statusCode = 404;
    throw err;
  }

  const requiredStamps = activity.loyaltyProgram.requiredStamps || 5;
  let card = await LoyaltyCard.findOne({ user: targetUser._id, activity: activityId });
  if (!card) {
    card = new LoyaltyCard({
      user: targetUser._id,
      activity: activityId,
      stampsCount: 0,
      totalVisits: 0,
      rewardsRedeemed: 0,
      history: [],
    });
  }

  if (action === "redeem") {
    if (card.stampsCount < requiredStamps) {
      const err = new Error(
        `Ce client n'a que ${card.stampsCount}/${requiredStamps} tampons. Il ne peut pas encore réclamer la récompense.`
      );
      err.statusCode = 400;
      throw err;
    }
    card.stampsCount = Math.max(0, card.stampsCount - requiredStamps);
    card.rewardsRedeemed += 1;
    card.history.push({
      date: new Date(),
      action: "redeem",
      note: `Récompense validée par le partenaire : ${activity.loyaltyProgram.rewardLabel}`,
    });
  } else {
    card.stampsCount += 1;
    card.totalVisits += 1;
    card.lastStampAt = new Date();
    card.history.push({
      date: new Date(),
      action: "stamp",
      note: `Tampon validé en caisse par le partenaire (${card.stampsCount}/${requiredStamps})`,
    });
  }

  await card.save();
  return {
    customerName: targetUser.name || "Client Hamla",
    card,
    requiredStamps,
    rewardLabel: activity.loyaltyProgram.rewardLabel,
    rewardReady: card.stampsCount >= requiredStamps,
  };
};
