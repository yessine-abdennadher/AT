import mongoose from "mongoose";
import { LoyaltyCard } from "../../../../models/LoyaltyCard.js";

const LOGIN_PROMPT = {
  fr: "Connectez-vous à votre compte Tfarhida pour consulter vos cartes de fidélité VIP et vos tampons.",
  derja: "Connecti l'compte Tfarhida mte3ek bech tchouf les cartes fidélité VIP w les tampons mte3ek.",
  ar: "سجّل الدخول إلى حسابك في تفرحيدة للاطلاع على بطاقات الوفاء VIP والطوابع الخاصة بك.",
  en: "Sign in to your Tfarhida account to check your VIP loyalty cards and stamps.",
};

const NO_CARDS_PROMPT = {
  fr: "Vous n'avez pas encore de carte de fidélité VIP active. Demandez-moi les cafés et restos avec fidélité VIP !",
  derja: "Mazelt ma 3andekch carte fidélité VIP active. Es2elni 3la 9hawi w restos bel fidélité VIP !",
  ar: "ليس لديك بطاقة وفاء VIP نشطة بعد. اسألني عن المقاهي والمطاعم التي توفر برنامج الوفاء VIP!",
  en: "You don't have any active VIP loyalty cards yet. Ask me for cafes and restaurants with VIP loyalty!",
};

const LOGIN_LABEL = {
  fr: "Se connecter / Mon profil",
  derja: "Se connecter / Profil",
  ar: "تسجيل الدخول / حسابي",
  en: "Sign in / My profile",
};

const DETAIL_LABEL = {
  fr: "Voir la fiche",
  derja: "Chouf el blasa",
  ar: "عرض التفاصيل",
  en: "View place",
};

export async function getUserLoyaltyStatus({ userId = null, lang = "fr" } = {}) {
  const safeLang = ["fr", "derja", "ar", "en"].includes(lang) ? lang : "fr";
  if (!userId) {
    return {
      authenticated: false,
      text: LOGIN_PROMPT[safeLang] || LOGIN_PROMPT.fr,
      activities: [],
      actionButtons: [{ label: LOGIN_LABEL[safeLang] || LOGIN_LABEL.fr, actionType: "OPEN_TAB", params: { tab: "profile" } }],
    };
  }

  if (mongoose.connection?.readyState !== 1) {
    return {
      authenticated: true,
      text: NO_CARDS_PROMPT[safeLang] || NO_CARDS_PROMPT.fr,
      activities: [],
      actionButtons: [],
    };
  }

  const cards = await LoyaltyCard.find({ user: userId })
    .populate("activity", "name nameFr nameAr nameEn city cityFr cityAr cityEn locationName rating reviewsCount imageUrl photos loyaltyProgram coordinates phone whatsapp")
    .sort({ updatedAt: -1 })
    .limit(5)
    .lean();

  const activeCards = cards.filter((c) => c.activity && c.activity.loyaltyProgram?.isActive);
  if (!activeCards.length) {
    return {
      authenticated: true,
      text: NO_CARDS_PROMPT[safeLang] || NO_CARDS_PROMPT.fr,
      activities: [],
      actionButtons: [],
    };
  }

  const suffix = safeLang === "ar" ? "Ar" : safeLang === "en" ? "En" : "Fr";
  const lines = activeCards.map((card) => {
    const act = card.activity;
    const name = act[`name${suffix}`] || act.name;
    const required = act.loyaltyProgram?.requiredStamps || 5;
    const current = Number(card.stampsCount) || 0;
    const remaining = Math.max(0, required - current);
    const reward = act.loyaltyProgram?.rewardLabel || "récompense VIP";

    if (safeLang === "ar") {
      return remaining === 0
        ? `${name}: بطاقتك مكتملة (${current}/${required}) للحصول على ${reward}.`
        : `${name}: تبقى لك ${remaining} طابع (${current}/${required}) للحصول على ${reward}.`;
    }
    if (safeLang === "en") {
      return remaining === 0
        ? `${name}: your card is complete (${current}/${required}) for ${reward}.`
        : `${name}: ${remaining} stamp${remaining > 1 ? "s" : ""} left (${current}/${required}) for ${reward}.`;
    }
    return remaining === 0
      ? `${name} : carte complète (${current}/${required}) pour ${reward} !`
      : `Il ne te reste que ${remaining} tampon${remaining > 1 ? "s" : ""} chez ${name} (${current}/${required}) pour : ${reward}.`;
  });

  const firstActivity = activeCards[0].activity;
  return {
    authenticated: true,
    text: lines.join("\n"),
    activities: activeCards.map((c) => c.activity),
    actionButtons: firstActivity?._id
      ? [
          {
            label: DETAIL_LABEL[safeLang] || DETAIL_LABEL.fr,
            actionType: "OPEN_ACTIVITY_DETAIL",
            params: { activityId: String(firstActivity._id) },
          },
        ]
      : [],
  };
}
