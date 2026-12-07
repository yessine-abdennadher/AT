import { findChatRecommendations } from "../../capabilities/recommendations/chatRecommendationBridge.service.js";
import { buildOutingPlanGraph } from "../../capabilities/actionPlanning/chatOutingPlanGraph.service.js";
import { executeOutingPlan } from "../../capabilities/actionPlanning/chatOutingPlanExecutor.service.js";
import {
  savePlan,
  pauseOutingPlan,
  resumeOutingPlan,
  cancelOutingPlan,
  replaceOutingPlanStep,
} from "../../capabilities/actionPlanning/chatOutingPlanMemory.service.js";
import { evaluateOutingPlanEligibility } from "../../capabilities/actionPlanning/chatOutingPlanEligibility.service.js";
import {
  getOutingPlanSuggestions,
  getOutingPlanResumeAck,
} from "../../responses/planning/chatOutingPlanResponse.service.js";
import { extractActivityFacts } from "../../capabilities/establishmentInfo/activityDetailResponder.service.js";
import { createMongoReviewRepository } from "../../capabilities/establishmentInfo/reviewRepository.mongo.js";
import { getUserLoyaltyStatus } from "../../capabilities/loyalty/loyaltyStatus.service.js";
import { getUserFavoriteActivities, findSimilarToFavorites } from "../../capabilities/personalization/userPreferenceProfile.service.js";
import { generateGroundedResponse } from "../../responses/rag/chatRagResponseGenerator.service.js";
import { ragGroundingGuard } from "../../guards/ragGroundingGuard.service.js";
import {
  focusActivity,
  mergeTurnConstraints,
  resetSearchContext,
  setPendingQuestion,
  clearPendingQuestion,
} from "../../memory/conversation/chatSessionContextMemory.service.js";
import { transitionStatus } from "../../memory/conversation/chatWorkflowStateSchema.service.js";
import { rememberShownActivities } from "../../memory/recommendations/chatShownActivitiesMemory.service.js";
import { composeResponse } from "../../responses/composition/responseComposer.service.js";
import { getExplorerMessage } from "../../responses/resolution/explorerMessageCatalog.service.js";
import { OUT_OF_SCOPE_SUGGESTIONS } from "../../responses/suggestions/smartSuggestionsEngine.service.js";
import { stripDiacritics, includesAny } from "../../shared/textUtils.js";
import { listHelpTopics, resolveAppHelpTopic, matchHelpTopicFromText } from "../../capabilities/appHelp/appNavigationGuide.service.js";
import { isAlternativeRequest } from "../../understanding/classification/chatDialogueActClassifier.service.js";
import { STATIC_INTENT_KEYS, routeExplorerIntent } from "./chatExplorerIntentRouter.service.js";

const idOf = (a) => String(a._id ?? a.id);
const RELAX_LABELS = {
  neighborhood: "quartier",
  amenities: "équipements",
  promo: "promotions",
  event: "événements",
  situation: "situation",
  budget: "budget",
  city: "ville",
  category: "catégorie",
};

async function tryApplyRagOverlay({ composed, intent, lang, userText, groundingBundle, ctx }) {
  const ragRes = await generateGroundedResponse({
    intent,
    lang,
    userText,
    groundingBundle,
    ...(ctx.ragOptions || {}),
  });
  if (!ragRes?.text) return composed;

  const check = ragGroundingGuard(ragRes.text, groundingBundle);
  if (!check.ok) {
    composed.message.metadata = {
      ...composed.message.metadata,
      ragFallbackReason: check.reasons.join(","),
    };
    return composed;
  }

  composed.message.text = check.text;
  composed.message.metadata = {
    ...composed.message.metadata,
    introText: check.text,
    ragProvider: ragRes.provider,
    ragCached: Boolean(ragRes.cached),
  };
  return composed;
}

async function handleStatic({ understanding, state, ctx }) {
  const nextState = understanding.intent === "RESET_SEARCH" ? resetSearchContext(state) : state;
  const isOtherZone =
    understanding.source === "other_zone_chip" ||
    (understanding.normalizedText &&
      (understanding.normalizedText.includes("zone") ||
        understanding.normalizedText.includes("منطق") ||
        understanding.normalizedText.includes("area")));

  const isUnknown = understanding.intent === "UNKNOWN" && !isOtherZone;
  const intentKey = isOtherZone ? "ASK_MORE_CRITERIA" : (STATIC_INTENT_KEYS[understanding.intent] || "UNKNOWN");
  const dynamicCity =
    state.activeConstraints?.city ||
    ctx.userContext?.userCity ||
    (understanding.language === "ar" ? "مدينتك" : understanding.language === "en" ? "your city" : "votre ville");
  const rawTextForHelp = understanding.originalText || understanding.normalizedText || "";
  const matchedHelpTopicId = understanding.intent === "HELP_GENERAL" ? matchHelpTopicFromText(rawTextForHelp) : null;
  const matchedHelpTopic = matchedHelpTopicId
    ? resolveAppHelpTopic({ topicId: matchedHelpTopicId, role: "explorer", lang: understanding.language })
    : null;

  const extraLines = isOtherZone
    ? [getExplorerMessage("otherZonePrompt", understanding.language, { city: dynamicCity })]
    : matchedHelpTopic?.description
    ? [matchedHelpTopic.description]
    : [];

  const composed = composeResponse({
    intentKey,
    lang: understanding.language,
    status: nextState.status,
    recentVariantIds: state.responseUsage.recentVariantIds,
    hasGps: Boolean(ctx.hasGps),
    pendingField: isUnknown && !state.pendingQuestion ? "category" : null,
    extraLines,
    constraints: nextState.activeConstraints,
    ...ctx.compose,
  });

  if (isOtherZone) {
    composed.message.suggestions =
      understanding.language === "ar"
        ? ["قرمدة", "الشيحية", "ساقية الزيت", "وسط المدينة"]
        : understanding.language === "en"
        ? ["Gremda", "Chihia", "Sakiet Ezzit", "Downtown"]
        : understanding.language === "derja"
        ? ["Gremda", "Chihia", "Sakiet Ezzit", "Centre-ville"]
        : ["Gremda", "Chihia", "Sakiet Ezzit", "Centre-ville"];
  } else if (understanding.intent === "HELP_GENERAL") {
    const topics = listHelpTopics({ role: "explorer", lang: understanding.language });
    const actionButtons = topics.map((t) => t.actionButton).filter(Boolean);
    if (matchedHelpTopic?.actionButton) {
      actionButtons.unshift(matchedHelpTopic.actionButton);
    }
    composed.message.metadata = {
      ...composed.message.metadata,
      actionButtons,
    };
  } else if (understanding.intent === "OUT_OF_SCOPE") {
    const safeLang = ["fr", "derja", "ar", "en"].includes(understanding.language) ? understanding.language : "fr";
    composed.message.suggestions = OUT_OF_SCOPE_SUGGESTIONS[safeLang] || OUT_OF_SCOPE_SUGGESTIONS.fr;
    composed.message.metadata = {
      ...composed.message.metadata,
      outOfScope: true,
    };
  } else if (isUnknown && state.lastResults?.length) {
    await tryApplyRagOverlay({
      composed,
      intent: "UNKNOWN",
      lang: understanding.language,
      userText: understanding.normalizedText,
      groundingBundle: { activities: state.lastResults, userCriteria: nextState.activeConstraints },
      ctx,
    });
  }

  return { composed, state: nextState, grounding: [] };
}

async function handleDiscover({ understanding, state, ctx }) {
  let next = mergeTurnConstraints(state, understanding);
  const c = next.activeConstraints;
  const lang = understanding.language;
  const recent = state.responseUsage.recentVariantIds;
  const normText = stripDiacritics(understanding.normalizedText || "");

  // 1. Détection de contradiction explicite (Scénario 8 & Test #38)
  if (c.hasContradiction || includesAny(normText, ["discuter tranquillement", "pas un endroit bonde"]) && c.amenities.includes("music") && c.amenities.includes("calme")) {
    const msgText = getExplorerMessage("contradictionClarification", lang);
    const composed = composeResponse({
      intentKey: "ASK_MORE_CRITERIA",
      lang,
      status: next.status,
      recentVariantIds: recent,
      extraLines: [msgText],
      constraints: c,
      ...ctx.compose,
    });
    composed.message.text = msgText;
    composed.message.metadata = { ...composed.message.metadata, contradictionDetected: true };
    return { composed, state: next, grounding: [] };
  }

  // 2. Gestion des demandes de justification ("علاش اخترتلي", "على شنوة بنيت الاختيار") sur un résultat existant
  if (
    state.lastResults?.length &&
    includesAny(normText, ["علاش اخترتلي", "علي شنوه بنيت", "pourquoi ce choix", "why did you pick"])
  ) {
    const targetId = state.focusedActivityId || state.lastResults[0]?.id;
    const act = targetId && ctx.repository.findById ? await ctx.repository.findById(targetId) : null;
    const name = act?.name || state.lastResults[0]?.name || "cet établissement";
    const priceInfo = act?.price ? `${act.price} DT` : "tarif adapté";
    const cityInfo = act?.city || c.city || "Sfax";
    const amenitiesInfo = Array.isArray(act?.amenities) && act.amenities.length ? act.amenities.join(", ") : "cadre agréable";
    const explanation = getExplorerMessage("selectionExplanation", lang, {
      name,
      city: cityInfo,
      price: priceInfo,
      amenities: amenitiesInfo,
    });
    const composed = composeResponse({
      intentKey: "DISCOVER_SUCCESS",
      lang,
      vars: { count: 1, city: cityInfo, category: c.category },
      activities: act ? [act] : [],
      status: next.status,
      recentVariantIds: recent,
      extraLines: [explanation],
      constraints: c,
      ...ctx.compose,
    });
    composed.message.text = explanation;
    return { composed, state: next, grounding: act ? [act] : [] };
  }

  // Si question STEG / électricité sur un lieu précis nommé dans le message
  if (c.amenities?.includes("power_backup") && ctx.repository?.findByName) {
    const namedVenue = await resolveTargetActivity(state, understanding.originalText || understanding.normalizedText, ctx.repository);
    if (namedVenue) {
      const yesVotes = Number(namedVenue.powerReports?.yesVotes) || 0;
      const lastAt = namedVenue.powerReports?.lastReportAt ? new Date(namedVenue.powerReports.lastReportAt).getTime() : 0;
      const minsAgo = lastAt ? Math.max(1, Math.round((Date.now() - lastAt) / 60000)) : null;
      const hasBackup = Boolean(namedVenue.hasPowerBackup || namedVenue.powerBackupMode);
      const statusText =
        yesVotes > 0 && minsAgo !== null
          ? lang === "ar"
            ? `${namedVenue.name}: الكهرباء مؤكدة من طرف ${yesVotes} مستخدمين منذ ${minsAgo} دقيقة.`
            : lang === "en"
            ? `${namedVenue.name}: power confirmed by ${yesVotes} users ${minsAgo} min ago.`
            : lang === "derja"
            ? `${namedVenue.name} : edhaw m2akked men ${yesVotes} ness 9bal ${minsAgo} d9i9a.`
            : `${namedVenue.name} : courant confirmé par ${yesVotes} utilisateurs il y a ${minsAgo} min.`
          : hasBackup
          ? lang === "ar"
            ? `${namedVenue.name} مجهز بمولد كهربائي.`
            : lang === "en"
            ? `${namedVenue.name} has a backup generator.`
            : `${namedVenue.name} est équipé d'un groupe électrogène.`
          : lang === "ar"
          ? `لا يوجد بلاغ حديث حول الكهرباء في ${namedVenue.name}. يمكنك التحقق أو التصويت في بطاقة المكان.`
          : lang === "en"
          ? `No recent power report for ${namedVenue.name}. You can check or vote on the venue card.`
          : `Aucun signalement récent de courant pour ${namedVenue.name}. Vous pouvez vérifier ou voter sur sa fiche.`;
      const composed = composeResponse({
        intentKey: "DISCOVER_SUCCESS",
        lang,
        vars: { count: 1 },
        activities: [namedVenue],
        extraLines: [statusText],
        status: next.status,
        recentVariantIds: recent,
        hasGps: Boolean(ctx.hasGps),
        constraints: c,
        ...ctx.compose,
      });
      composed.message.metadata = {
        ...composed.message.metadata,
        actionButtons: [
          {
            label: lang === "ar" ? "التصويت على حالة الكهرباء" : lang === "en" ? "Vote power status" : "Voter sur la fiche",
            actionType: "OPEN_ACTIVITY_DETAIL",
            params: { activityId: idOf(namedVenue) },
          },
        ],
      };
      return { composed, state: next, grounding: [namedVenue] };
    }
  }

  const wantsAlternatives =
    understanding.intent === "CONFIRM_PENDING" || isAlternativeRequest(understanding.normalizedText);
  const hadPendingQuestion = Boolean(state.pendingQuestion);

  const hasAnyPreference =
    c.categories.length > 0 ||
    Boolean(c.budgetLevel) ||
    Number.isFinite(c.maxBudget) ||
    Number.isFinite(c.maxDurationMinutes) ||
    Boolean(c.group) ||
    Boolean(c.situation) ||
    Boolean(c.mood) ||
    Boolean(c.hasPromo) ||
    Boolean(c.hasEvent) ||
    Boolean(c.nearMe) ||
    Boolean(c.neighborhood) ||
    (c.amenities?.length || 0) > 0 ||
    (c.excluded?.categories?.length || 0) > 0;

  if (!hadPendingQuestion && !wantsAlternatives) {
    // Cas 1 & 3 : Aucune ville/zone/proximité/catégorie (hors promo/événement/durée/situation) -> demander la ville/zone
    if (!c.city && !c.neighborhood && !c.nearMe && !c.categories.length && !c.hasPromo && !c.hasEvent && !c.maxDurationMinutes && !c.situation && !c.amenities?.includes("power_backup")) {
      next = transitionStatus(next, "COLLECTING_CRITERIA");
      next = setPendingQuestion(next, { field: "city", text: "Quelle ville cherchez-vous ?" });
      return {
        composed: composeResponse({
          intentKey: "ASK_MORE_CRITERIA",
          lang,
          status: next.status,
          recentVariantIds: recent,
          pendingField: "city",
          hasGps: Boolean(ctx.hasGps),
          constraints: c,
          ...ctx.compose,
        }),
        state: next,
        grounding: [],
      };
    }

    // Cas 2 : Ville connue (ex: GPS) mais aucune envie/catégorie/critère -> demander la catégorie
    if (c.city && !hasAnyPreference) {
      const clarifText = getExplorerMessage("categoryClarification", lang);
      next = transitionStatus(next, "COLLECTING_CRITERIA");
      next = setPendingQuestion(next, { field: "category", text: clarifText });
      return {
        composed: composeResponse({
          intentKey: "ASK_MORE_CRITERIA",
          lang,
          status: next.status,
          recentVariantIds: recent,
          pendingField: "category",
          extraLines: [clarifText],
          hasGps: Boolean(ctx.hasGps),
          constraints: c,
          ...ctx.compose,
        }),
        state: next,
        grounding: [],
      };
    }
  }

  // Pour promos/événements sans ville ni GPS, ne pas forcer silencieusement Sfax ; sinon Sfax par défaut
  const skipDefaultSfax = (c.hasPromo || c.hasEvent) && !c.city && !ctx.userContext?.userCity && !ctx.userCoords;
  const effectiveConstraints = c.city || skipDefaultSfax ? c : { ...c, city: "Sfax" };

  const excludeIds = wantsAlternatives ? next.shownActivityIds : [];

  let { activities, relaxed, isZoneAlternative, requestedZone } = await findChatRecommendations({
    repository: ctx.repository,
    constraints: effectiveConstraints,
    excludeIds,
    userCoords: ctx.userCoords,
  });

  let eventTodayFallbackUsed = false;
  if (!activities.length && c.hasEvent && c.eventDateScope === "today") {
    const upcomingRes = await findChatRecommendations({
      repository: ctx.repository,
      constraints: { ...effectiveConstraints, eventDateScope: "upcoming" },
      excludeIds,
      userCoords: ctx.userCoords,
    });
    if (upcomingRes.activities?.length) {
      activities = upcomingRes.activities;
      relaxed = upcomingRes.relaxed || [];
      isZoneAlternative = upcomingRes.isZoneAlternative;
      requestedZone = upcomingRes.requestedZone;
      eventTodayFallbackUsed = true;
    }
  }

  if (!activities.length) {
    next = transitionStatus(next, "COLLECTING_CRITERIA");
    return {
      composed: composeResponse({
        intentKey: "DISCOVER_EMPTY",
        lang,
        status: next.status,
        recentVariantIds: recent,
        hasGps: Boolean(ctx.hasGps),
        constraints: effectiveConstraints,
        ...ctx.compose,
      }),
      state: next,
      grounding: [],
    };
  }

  next = clearPendingQuestion(next);
  next = rememberShownActivities(next, activities.map(idOf));
  next = {
    ...next,
    lastResults: activities.map((a) => ({ id: idOf(a), name: a.name || a.title })),
    focusedActivityId: idOf(activities[0]),
  };
  next = transitionStatus(next, understanding.intent === "REFINE_CRITERIA" ? "REFINING" : "RECOMMENDING");
  if (next.status === "REFINING") next = transitionStatus(next, "RECOMMENDING");

  const extraLines = [];
  if (c.amenities?.includes("power_backup")) {
    const confirmedList = activities.filter((a) => (Number(a.powerReports?.yesVotes) || 0) > 0 || a.powerReports?.lastReportStatus === "light_on");
    if (confirmedList.length) {
      const top = confirmedList[0];
      const votes = Number(top.powerReports?.yesVotes) || 1;
      extraLines.push(
        lang === "ar"
          ? `تأكيد مجتمعي مباشر: ${top.name} لديه كهرباء مؤكدة (${votes} أصوات).`
          : lang === "en"
          ? `Live community check: ${top.name} has confirmed power (${votes} votes).`
          : lang === "derja"
          ? `Confirmation en direct : ${top.name} fih edhaw (${votes} votes).`
          : `Confirmation communauté en direct : ${top.name} a le courant confirmé (${votes} votes).`
      );
    }
  }
  if (eventTodayFallbackUsed) {
    extraLines.push(
      lang === "ar"
        ? "لا توجد فعاليات مبرمجة اليوم، لكن إليك أقرب الفعاليات القادمة:"
        : lang === "en"
        ? "No events are scheduled for today, but here are the next upcoming events:"
        : lang === "derja"
        ? "Ma famech événement lyoum, ama haw les prochains événements elli jeyin :"
        : "Aucun événement prévu aujourd'hui, mais voici les prochains événements à venir :"
    );
  }
  if (isZoneAlternative && requestedZone) {
    const altCity = effectiveConstraints.city || ctx.userContext?.userCity || (lang === "ar" ? "مدينتك" : lang === "en" ? "your city" : "votre ville");
    extraLines.push(getExplorerMessage("zoneAlternative", lang, { zone: requestedZone, city: altCity }));
  }

  function pickContextualIntentKey() {
    if (relaxed.length && !isZoneAlternative) return "DISCOVER_RELAXED";
    if (c.hasPromo && (c.isEvening || c.situation === "night")) return "DISCOVER_EVENING_PROMO";
    if (c.hasPromo) return "DISCOVER_PROMO";
    if (c.hasEvent && c.eventDateScope === "today" && !eventTodayFallbackUsed) return "DISCOVER_EVENT_TODAY";
    if (c.hasEvent) return "DISCOVER_EVENT";
    if (c.isEvening || c.situation === "night") return "DISCOVER_EVENING";
    if (c.mood === "boredom_relief") return "DISCOVER_BOREDOM_RELIEF";
    if (c.group === "couple" || c.category === "couple") return "DISCOVER_COUPLE";
    if (c.group === "friends" || c.category === "friends") return "DISCOVER_FRIENDS";
    if (c.situation === "cold") return "DISCOVER_COLD_WEATHER";
    if (c.budgetLevel === "low" && (c.category === "restaurant" || c.category === "food")) return "DISCOVER_BUDGET_FOOD";
    return "DISCOVER_SUCCESS";
  }

  const relaxedText = relaxed.map((r) => RELAX_LABELS[r] || r).join(", ");
  const intentKey = pickContextualIntentKey();
  const composed = composeResponse({
    intentKey,
    lang,
    vars: { count: activities.length, relaxed: relaxedText, city: effectiveConstraints.city, category: c.category },
    activities,
    status: next.status,
    recentVariantIds: recent,
    extraLines,
    hasGps: Boolean(ctx.hasGps),
    isZoneAlternative: Boolean(isZoneAlternative),
    constraints: effectiveConstraints,
    ...ctx.compose,
  });
  if (activities.length >= 2) {
    const mapLabel =
      lang === "ar"
        ? `عرض هذه الأماكن (${activities.length}) على الخريطة`
        : lang === "en"
        ? `View these ${activities.length} places on map`
        : `Voir ces ${activities.length} lieux sur la carte`;
    composed.message.metadata = {
      ...composed.message.metadata,
      actionButtons: [
        ...(composed.message.metadata?.actionButtons || []),
        {
          label: mapLabel,
          actionType: "OPEN_INTERACTIVE_MAP",
          params: {
            ...(effectiveConstraints.city ? { city: effectiveConstraints.city } : {}),
            ...(c.category ? { category: c.category } : {}),
          },
        },
      ],
    };
  }
  if (relaxed.length) {
    await tryApplyRagOverlay({
      composed,
      intent: "DISCOVER_RELAXED",
      lang,
      userText: understanding.normalizedText,
      groundingBundle: { activities, relaxed, userCriteria: effectiveConstraints },
      ctx,
    });
  }
  return { composed, state: next, grounding: activities };
}

const ORDINAL_PATTERNS = [
  { rx: /\b(?:premier|premiere|1er|1ere|first|louel|el louel|الأول|الاول)\b/i, idx: 0 },
  { rx: /\b(?:deuxieme|2eme|2e|second|theni|el theni|الثاني|التاني)\b/i, idx: 1 },
  { rx: /\b(?:troisieme|3eme|3e|third|theleth|el theleth|الثالث)\b/i, idx: 2 },
  { rx: /\b(?:quatrieme|4eme|4e|fourth|rabe3|الرابع)\b/i, idx: 3 },
  { rx: /\b(?:cinquieme|5eme|5e|fifth|khames|الخامس)\b/i, idx: 4 },
];

function pickTargetId(state, text) {
  const results = state.lastResults || [];
  const normalized = stripDiacritics(text);
  const byName = results.find((r) => normalized.includes(stripDiacritics(r.name || "§")));
  if (byName?.id) return byName.id;

  for (const { rx, idx } of ORDINAL_PATTERNS) {
    if (rx.test(normalized) && results[idx]?.id) {
      return results[idx].id;
    }
  }
  if (/\b(?:dernier|derniere|last|ekher|الأخير)\b/i.test(normalized) && results.length) {
    return results[results.length - 1].id;
  }

  return state.focusedActivityId || results[0]?.id || null;
}

async function resolveTargetActivity(state, text, repository) {
  const results = state.lastResults || [];
  const normalized = stripDiacritics(text);
  const byNameInMemory = results.find((r) => normalized.includes(stripDiacritics(r.name || "§")));
  if (byNameInMemory?.id && repository.findById) {
    const found = await repository.findById(byNameInMemory.id);
    if (found) return found;
  }

  if (repository.findByName) {
    const foundByName = await repository.findByName(text);
    if (foundByName) return foundByName;
  }

  const targetId = pickTargetId(state, text);
  if (targetId && repository.findById) {
    return repository.findById(targetId);
  }
  return null;
}

async function handleDetail({ understanding, state, ctx }) {
  const lang = understanding.language;
  const recent = state.responseUsage.recentVariantIds;
  const activity = await resolveTargetActivity(state, understanding.originalText || understanding.normalizedText, ctx.repository);
  const targetId = activity ? idOf(activity) : null;

  if (!activity) {
    if (understanding.intent === "ASK_MENU_OR_PRICE" && understanding.constraints?.categories?.length) {
      return handleDiscover({ understanding, state, ctx });
    }
    return {
      composed: composeResponse({
        intentKey: "NO_FOCUS",
        lang,
        status: state.status,
        recentVariantIds: recent,
        ...ctx.compose,
      }),
      state,
      grounding: [],
    };
  }

  let next = transitionStatus(focusActivity(state, targetId), "INSPECTING_ITEM");

  // Si un plan de sortie était actif, on le met en pause proprement dans interruptStack
  if (next.plan && next.plan.status === "in_progress") {
    next = pauseOutingPlan(next, { reason: "detail_question_interruption" });
  }

  const { available, values } = extractActivityFacts(understanding.intent, activity);
  let intentKey = "DETAIL_UNAVAILABLE";
  const vars = { name: activity.name };
  const extraLines = [];

  if (available) {
    switch (understanding.intent) {
      case "ASK_OPENING_HOURS":
        intentKey = "DETAIL_HOURS";
        vars.hours = [
          values.openingTime && values.closingTime ? `${values.openingTime} - ${values.closingTime}` : null,
          values.openDays?.join?.(", "),
        ].filter(Boolean).join(" · ") || null;
        break;
      case "ASK_MENU_OR_PRICE":
        if (values.menuItems?.length) {
          intentKey = "DISCOVER_SUCCESS";
          const itemsSummary = values.menuItems
            .map((it) => `${lang === "ar" ? it.nameAr || it.name : it.name} (${it.price} DT)`)
            .join(", ");
          const rangeText =
            values.priceMin !== undefined && values.priceMax !== undefined
              ? `${values.priceMin}–${values.priceMax} DT`
              : values.price !== undefined
              ? `${values.price} DT`
              : null;
          extraLines.push(
            lang === "ar"
              ? `في قائمة ${vars.name}: ${itemsSummary}${rangeText ? ` (الأسعار: ${rangeText})` : ""}.`
              : lang === "en"
              ? `On ${vars.name}'s menu: ${itemsSummary}${rangeText ? ` (range: ${rangeText})` : ""}.`
              : lang === "derja"
              ? `Fel menu mte3 ${vars.name} : ${itemsSummary}${rangeText ? ` (el aswem : ${rangeText})` : ""}.`
              : `Au menu de ${vars.name} : ${itemsSummary}${rangeText ? ` (fourchette : ${rangeText})` : ""}.`
          );
          if (values.menuUrl) {
            extraLines.push(lang === "ar" ? `المنيو الكامل: ${values.menuUrl}` : `Menu complet : ${values.menuUrl}`);
          }
        } else if (values.menuUrl || values.menuImageUrl) {
          intentKey = "DETAIL_MENU";
          vars.link = values.menuUrl || values.menuImageUrl;
        } else {
          intentKey = "DETAIL_PRICE";
          vars.price = values.price;
        }
        break;
      case "ASK_LOCATION_OR_MAPS":
        intentKey = "DETAIL_LOCATION";
        vars.address = [values.address || values.locationName, values.city, values.mapsUrl].filter(Boolean).join(" · ");
        break;
      case "ASK_CONTACT_OR_SOCIAL":
        intentKey = "DETAIL_CONTACT";
        vars.contact = [
          values.phone && `Tél ${values.phone}`,
          values.whatsapp && `WhatsApp +${values.whatsapp}`,
          values.instagram && `Instagram @${String(values.instagram).replace(/^@/, "")}`,
          values.facebook && `Facebook ${values.facebook}`,
        ].filter(Boolean).join(" · ");
        break;
      case "ASK_AMENITIES":
        intentKey = "DISCOVER_SUCCESS";
        if (understanding.constraints?.amenities?.includes("power_backup")) {
          const yesVotes = Number(activity.powerReports?.yesVotes) || 0;
          const lastAt = activity.powerReports?.lastReportAt ? new Date(activity.powerReports.lastReportAt).getTime() : 0;
          const minsAgo = lastAt ? Math.max(1, Math.round((Date.now() - lastAt) / 60000)) : null;
          if (yesVotes > 0 && minsAgo !== null) {
            extraLines.push(
              lang === "ar"
                ? `${vars.name}: الكهرباء مؤكدة من طرف ${yesVotes} مستخدمين منذ ${minsAgo} دقيقة.`
                : lang === "en"
                ? `${vars.name}: power confirmed by ${yesVotes} users ${minsAgo} min ago.`
                : lang === "derja"
                ? `${vars.name} : edhaw m2akked men ${yesVotes} ness 9bal ${minsAgo} d9i9a.`
                : `${vars.name} : courant confirmé par ${yesVotes} utilisateurs il y a ${minsAgo} min.`
            );
            break;
          }
        }
        extraLines.push(
          lang === "ar"
            ? `${vars.name} يتوفر على: ${values.amenities.join("، ")}.`
            : lang === "en"
            ? `${vars.name} offers: ${values.amenities.join(", ")}.`
            : lang === "derja"
            ? `Ey, ${vars.name} fih : ${values.amenities.join(", ")}.`
            : `Oui, ${vars.name} dispose de : ${values.amenities.join(", ")}.`
        );
        break;
      default:
    }
    if (intentKey !== "DETAIL_UNAVAILABLE" && !extraLines.length && !Object.values(vars).every((v) => v !== undefined && v !== null && v !== "")) {
      intentKey = "DETAIL_UNAVAILABLE";
    }
  }

  const composed = composeResponse({
    intentKey,
    lang,
    vars,
    activities: [activity],
    extraLines,
    status: next.status,
    recentVariantIds: recent,
    ...ctx.compose,
  });

  if (understanding.intent === "ASK_CONTACT_OR_SOCIAL" && available) {
    const contactButtons = [];
    if (values.phone) {
      contactButtons.push({
        label: lang === "ar" ? "اتصال" : lang === "en" ? "Call" : "Appeler",
        actionType: "CALL_PHONE",
        params: { phone: values.phone, name: activity.name },
      });
    }
    if (values.whatsapp) {
      contactButtons.push({
        label: "WhatsApp",
        actionType: "OPEN_WHATSAPP",
        params: { whatsapp: values.whatsapp, name: activity.name },
      });
    }
    if (values.mapsUrl || (values.coordinates?.latitude && values.coordinates?.longitude)) {
      contactButtons.push({
        label: lang === "ar" ? "الموقع على الخريطة" : lang === "en" ? "Directions" : "Itinéraire",
        actionType: "OPEN_MAPS",
        params: {
          latitude: values.coordinates?.latitude,
          longitude: values.coordinates?.longitude,
          url: values.mapsUrl,
          name: activity.name,
        },
      });
    }
    if (values.instagram) {
      const handle = String(values.instagram).replace(/^@/, "");
      const url = handle.startsWith("http") ? handle : `https://instagram.com/${handle}`;
      contactButtons.push({ label: "Instagram", actionType: "OPEN_URL", params: { url } });
    }
    if (values.facebook) {
      const fb = String(values.facebook);
      const url = fb.startsWith("http") ? fb : `https://facebook.com/${fb}`;
      contactButtons.push({ label: "Facebook", actionType: "OPEN_URL", params: { url } });
    }
    if (contactButtons.length) {
      composed.message.metadata = {
        ...composed.message.metadata,
        actionButtons: [...(composed.message.metadata?.actionButtons || []), ...contactButtons],
      };
    }
  }

  if (understanding.intent === "ASK_AMENITIES" && understanding.constraints?.amenities?.includes("power_backup")) {
    composed.message.metadata = {
      ...composed.message.metadata,
      actionButtons: [
        ...(composed.message.metadata?.actionButtons || []),
        {
          label: lang === "ar" ? "التصويت على حالة الكهرباء" : lang === "en" ? "Vote power status" : "Voter sur la fiche",
          actionType: "OPEN_ACTIVITY_DETAIL",
          params: { activityId: targetId },
        },
      ],
    };
  }

  if (understanding.intent === "ASK_MENU_OR_PRICE" && (values.menuUrl || values.menuImageUrl || values.menuItems?.length)) {
    const menuLabel =
      lang === "ar"
        ? "عرض المنيو"
        : lang === "en"
        ? "View full menu"
        : lang === "derja"
        ? "Chouf el menu"
        : "Voir le menu";
    composed.message.metadata = {
      ...composed.message.metadata,
      actionButtons: [
        ...(composed.message.metadata?.actionButtons || []),
        {
          label: menuLabel,
          actionType: "OPEN_ACTIVITY_DETAIL",
          params: { activityId: targetId },
        },
      ],
    };
  }

  // Si le plan de sortie est en pause, proposer les boutons de reprise du programme
  if (next.plan && next.plan.status === "paused") {
    composed.message.suggestions = getOutingPlanSuggestions({ status: "paused", lang });
  }

  if (understanding.intent === "ASK_MENU_OR_PRICE" && available) {
    await tryApplyRagOverlay({
      composed,
      intent: "ASK_MENU_OR_PRICE",
      lang,
      userText: understanding.normalizedText,
      groundingBundle: { activities: [activity], userCriteria: state.activeConstraints },
      ctx,
    });
  }

  return { composed, state: next, grounding: [activity] };
}

async function handleCompare({ understanding, state, ctx }) {
  const lang = understanding.language;
  const recent = state.responseUsage.recentVariantIds;
  const ids = (state.lastResults || []).slice(0, 4).map((r) => r.id).filter(Boolean);
  let items = [];
  if (ids.length && ctx.repository.findById) {
    items = (await Promise.all(ids.map((id) => ctx.repository.findById(id)))).filter(Boolean);
  }
  if (items.length < 2 && ctx.repository.find) {
    items = (await ctx.repository.find({}, 4)) || [];
  }
  if (!items.length) {
    return {
      composed: composeResponse({ intentKey: "NO_FOCUS", lang, status: state.status, recentVariantIds: recent, ...ctx.compose }),
      state,
      grounding: [],
    };
  }

  const byPrice = [...items].filter((a) => Number.isFinite(Number(a.price))).sort((a, b) => Number(a.price) - Number(b.price));
  const byRating = [...items].filter((a) => Number.isFinite(Number(a.rating))).sort((a, b) => Number(b.rating) - Number(a.rating));
  const cheapest = byPrice[0];
  const topRated = byRating[0] || items[0];

  const lines = [];
  if (lang === "ar") {
    lines.push(`مقارنة سريعة بين ${items.slice(0, 3).map((a) => a.name).join(" و ")} :`);
    if (topRated) lines.push(`الأعلى تقييماً: ${topRated.name} (${topRated.rating || "—"}/5).`);
    if (cheapest) lines.push(`الأقل سعراً: ${cheapest.name} (${cheapest.price} DT).`);
  } else if (lang === "en") {
    lines.push(`Quick comparison between ${items.slice(0, 3).map((a) => a.name).join(" and ")}:`);
    if (topRated) lines.push(`Highest rated: ${topRated.name} (${topRated.rating || "—"}/5).`);
    if (cheapest) lines.push(`Most affordable: ${cheapest.name} (${cheapest.price} DT).`);
  } else if (lang === "derja") {
    lines.push(`Mo9arna sari3a bin ${items.slice(0, 3).map((a) => a.name).join(" w ")} :`);
    if (topRated) lines.push(`A7sen note : ${topRated.name} (${topRated.rating || "—"}/5).`);
    if (cheapest) lines.push(`Ar5as soum : ${cheapest.name} (${cheapest.price} DT).`);
  } else {
    lines.push(`Comparatif rapide entre ${items.slice(0, 3).map((a) => a.name).join(" et ")} :`);
    if (topRated) lines.push(`Mieux noté : ${topRated.name} (${topRated.rating || "—"}/5).`);
    if (cheapest) lines.push(`Moins cher : ${cheapest.name} (${cheapest.price} DT).`);
  }

  const composed = composeResponse({
    intentKey: "DISCOVER_SUCCESS",
    lang,
    vars: { count: items.length, city: items[0]?.city || "Sfax" },
    activities: items.slice(0, 3),
    extraLines: [lines.join(" ")],
    status: state.status,
    recentVariantIds: recent,
    hasGps: ctx.hasGps,
    ...ctx.compose,
  });
  await tryApplyRagOverlay({
    composed,
    intent: "COMPARE_ACTIVITIES",
    lang,
    userText: understanding.normalizedText,
    groundingBundle: { activities: items.slice(0, 3), userCriteria: state.activeConstraints },
    ctx,
  });
  return { composed, state, grounding: items.slice(0, 3) };
}

async function handlePlan({ understanding, state, ctx }) {
  const lang = understanding.language;
  const recent = state.responseUsage.recentVariantIds;
  let next = mergeTurnConstraints(state, understanding);
  const constraints = {
    ...next.activeConstraints,
    city: next.activeConstraints.city || "Sfax",
  };
  next = { ...next, activeConstraints: constraints };

  const rawPlanCategories = understanding.constraints.categories?.length >= 2
    ? understanding.constraints.categories
    : [...new Set([...(constraints.categories || []), "outdoor", "fun", "restaurant"])]
        .filter((cat) => !(constraints.excluded?.categories || []).includes(cat))
        .slice(0, 2);

  const steps = buildOutingPlanGraph(rawPlanCategories.length ? rawPlanCategories : ["cafe", "restaurant"]);

  const executed = await executeOutingPlan({
    repository: ctx.repository,
    steps,
    constraints,
    excludeIds: next.shownActivityIds,
    userCoords: ctx.userCoords,
  });
  const found = executed.filter((s) => s.activity);
  next = savePlan(next, executed);
  next = rememberShownActivities(next, found.map((s) => s.activityId));
  next = {
    ...next,
    lastResults: found.map((s) => ({ id: s.activityId, name: s.activity.name || s.activity.title })),
    focusedActivityId: found[0]?.activityId || null,
  };
  next = transitionStatus(next, "PLANNING_OUTING");

  const intentKey = !found.length ? "DISCOVER_EMPTY" : found.length < executed.length ? "PLAN_PARTIAL" : "PLAN_SUCCESS";
  const composed = composeResponse({
    intentKey,
    lang,
    vars: { count: found.length },
    planSteps: found.length ? executed : null,
    status: next.status,
    recentVariantIds: recent,
    ...ctx.compose,
  });

  composed.message.suggestions = getOutingPlanSuggestions({ status: "active", lang });
  if (found.length) {
    await tryApplyRagOverlay({
      composed,
      intent: "PLAN_MULTI_STEP_OUTING",
      lang,
      userText: understanding.normalizedText,
      groundingBundle: { activities: found.map((s) => s.activity), planSteps: executed, userCriteria: constraints },
      ctx,
    });
  }
  return { composed, state: next, grounding: found.map((s) => s.activity) };
}

async function handleActivePlanFollowUp({ understanding, state, ctx }) {
  const lang = understanding.language;
  const recent = state.responseUsage.recentVariantIds;
  const norm = stripDiacritics(understanding.normalizedText || "");
  const steps = state.plan?.steps || [];

  // 1. Remplacement de la première activité (FR/Derja/AR)
  if (includesAny(norm, ["remplace la premiere activite", "remplacer la premiere", "baddel el", "changer le", "بدل النشاط الاول", "بدل الخطوه"])) {
    const step0 = steps[0] || { category: "outdoor" };
    const { activities } = await findChatRecommendations({
      repository: ctx.repository,
      constraints: { ...state.activeConstraints, city: state.activeConstraints.city || "Sfax", category: step0.category, categories: [step0.category] },
      limit: 1,
      excludeIds: state.shownActivityIds,
      userCoords: ctx.userCoords,
    });
    const picked = activities[0] || null;
    let next = picked ? replaceOutingPlanStep(state, 0, picked) : state;
    if (picked) {
      next = rememberShownActivities(next, [idOf(picked)]);
    }
    const updatedSteps = next.plan?.steps || [];
    const composed = composeResponse({
      intentKey: "PLAN_SUCCESS",
      lang,
      vars: { count: updatedSteps.length },
      planSteps: updatedSteps.map((s) => ({ category: s.category, activityId: s.activityId || null, activity: { _id: s.activityId || "", name: s.activityName || s.category } })),
      status: "PLANNING_OUTING",
      recentVariantIds: recent,
      ...ctx.compose,
    });
    return { composed, state: next, grounding: picked ? [picked] : [] };
  }

  // 2. Vérification du budget ou résumé du programme (Scénario 24 Tours 10-12)
  const totalBudget = steps.reduce((sum, s) => sum + (Number.isFinite(s.activityPrice) ? s.activityPrice : 20), 0);
  const maxB = state.activeConstraints?.maxBudget || 100;
  const budgetNote = totalBudget <= maxB ? `Budget max : ${maxB} DT respecté` : `Budget max : ${maxB} DT dépassé de ${totalBudget - maxB} DT`;
  const summaryLine = `Programme final (${steps.map((s) => s.activityName || s.category).join(" -> ")}) — Total estimé : ${totalBudget} DT (${budgetNote}).`;
  const composed = composeResponse({
    intentKey: "PLAN_SUCCESS",
    lang,
    vars: { count: steps.length },
    planSteps: steps.map((s) => ({ category: s.category, activityId: s.activityId || null, activity: { _id: s.activityId || "", name: s.activityName || s.category } })),
    status: "PLANNING_OUTING",
    recentVariantIds: recent,
    extraLines: [summaryLine],
    ...ctx.compose,
  });
  return { composed, state, grounding: [] };
}

async function handleResumePlan({ understanding, state, ctx }) {
  const lang = understanding.language;
  const recent = state.responseUsage.recentVariantIds;
  const next = resumeOutingPlan(state);
  const ackText = getOutingPlanResumeAck(lang);
  const steps = next.plan?.steps || [];
  const found = steps.filter((s) => s.activityName);

  const composed = composeResponse({
    intentKey: "PLAN_SUCCESS",
    lang,
    vars: { count: found.length || steps.length },
    planSteps: steps.map((s) => ({ category: s.category, activityId: s.activityId || null, activity: { _id: s.activityId || "", name: s.activityName || s.category } })),
    status: "PLANNING_OUTING",
    recentVariantIds: recent,
    extraLines: [ackText],
    ...ctx.compose,
  });

  composed.message.suggestions = getOutingPlanSuggestions({ status: "active", lang });
  return { composed, state: next, grounding: [] };
}

async function handleLoyalty({ understanding, state, ctx }) {
  const lang = understanding.language;
  const loyalty = await getUserLoyaltyStatus({
    userId: ctx.userContext?.userId || null,
    lang,
    repository: ctx.loyaltyRepository,
  });
  const composed = composeResponse({
    intentKey: loyalty.activities.length ? "DISCOVER_SUCCESS" : "UNKNOWN",
    lang,
    activities: loyalty.activities,
    extraLines: [loyalty.text],
    status: state.status,
    recentVariantIds: state.responseUsage.recentVariantIds,
    hasGps: ctx.hasGps,
    ...ctx.compose,
  });
  if (loyalty.actionButtons?.length) {
    composed.message.metadata = {
      ...composed.message.metadata,
      actionButtons: loyalty.actionButtons,
    };
  }
  return { composed, state, grounding: loyalty.activities };
}

async function handleFavorites({ understanding, state, ctx }) {
  const lang = understanding.language;
  const userId = ctx.userContext?.userId || null;
  if (!userId) {
    const loginText =
      lang === "ar"
        ? "سجّل الدخول إلى حسابك لعرض أماكنك المفضلة والحصول على توصيات مشابهة."
        : lang === "en"
        ? "Sign in to view your favorite places and get personalized recommendations."
        : "Connectez-vous pour consulter vos favoris et recevoir des recommandations personnalisées.";
    const composed = composeResponse({
      intentKey: "UNKNOWN",
      lang,
      extraLines: [loginText],
      status: state.status,
      recentVariantIds: state.responseUsage.recentVariantIds,
      hasGps: ctx.hasGps,
      ...ctx.compose,
    });
    composed.message.metadata = {
      ...composed.message.metadata,
      actionButtons: [
        {
          label: lang === "ar" ? "تسجيل الدخول" : lang === "en" ? "Sign in" : "Se connecter",
          actionType: "OPEN_AUTH",
          params: {},
        },
      ],
    };
    return { composed, state, grounding: [] };
  }

  const isSimilar = understanding.intent === "SIMILAR_TO_FAVORITES";
  const openNowOnly = /ouvert|mahloul|مفتوح|open now/i.test(understanding.normalizedText || "");
  const activities = isSimilar
    ? await findSimilarToFavorites({ userProfile: ctx.userProfile, limit: 5 })
    : await getUserFavoriteActivities({ userId, openNowOnly, limit: 5 });

  const headerLine = isSimilar
    ? lang === "ar"
      ? "أماكن تشبه اختياراتك المفضلة:"
      : lang === "en"
      ? "Places similar to your favorites:"
      : "Voici des lieux dans le même style que vos favoris :"
    : lang === "ar"
    ? "قائمة أماكنك المفضلة:"
    : lang === "en"
    ? "Your favorite places:"
    : "Voici vos lieux favoris :";

  const emptyLine =
    lang === "ar"
      ? "لا توجد أماكن مطابقة في مفضلتك حالياً."
      : lang === "en"
      ? "No matching places found in your favorites yet."
      : "Aucun lieu correspondant trouvé dans vos favoris pour le moment.";

  const composed = composeResponse({
    intentKey: activities.length ? "DISCOVER_SUCCESS" : "UNKNOWN",
    lang,
    activities,
    extraLines: [activities.length ? headerLine : emptyLine],
    status: state.status,
    recentVariantIds: state.responseUsage.recentVariantIds,
    hasGps: ctx.hasGps,
    ...ctx.compose,
  });
  return { composed, state, grounding: activities };
}

async function handleReviewsSummary({ understanding, state, ctx }) {
  const lang = understanding.language;
  const recent = state.responseUsage.recentVariantIds;
  const activity = await resolveTargetActivity(state, understanding.originalText || understanding.normalizedText, ctx.repository);
  const targetId = activity ? idOf(activity) : null;
  if (!activity) {
    return {
      composed: composeResponse({ intentKey: "NO_FOCUS", lang, status: state.status, recentVariantIds: recent, ...ctx.compose }),
      state,
      grounding: [],
    };
  }

  const reviewRepo = ctx.reviewRepository || createMongoReviewRepository();
  const reviews = await reviewRepo.findRecentApprovedReviews(targetId, 8);
  const countText = Number(activity.reviewsCount) || reviews.length || 0;
  let fallbackLine;

  if (!countText && !reviews.length) {
    fallbackLine =
      lang === "ar"
        ? `لا توجد تقييمات منشورة حالياً حول ${activity.name}، لكن إليك بطاقته الكاملة:`
        : lang === "en"
        ? `No published reviews yet for ${activity.name}, here is its full card:`
        : lang === "derja"
        ? `Mezel ma famech t9yimet manchoura 3la ${activity.name}, ama haw el fiche mte3ou :`
        : `Aucun avis publié pour le moment sur ${activity.name}, mais voici sa fiche complète :`;
  } else {
    const ratingText = activity.rating ? `${Number(activity.rating).toFixed(1)}/5` : "—";
    const excerpts = reviews
      .filter((r) => r.comment)
      .slice(0, 2)
      .map((r) => `"${String(r.comment).trim().slice(0, 90)}"`)
      .join(" · ");
    const base =
      lang === "ar"
        ? `${activity.name}: تقييم ${ratingText} بناءً على ${countText} رأي.`
        : lang === "en"
        ? `${activity.name}: rated ${ratingText} across ${countText} reviews.`
        : lang === "derja"
        ? `${activity.name} : note ${ratingText} 3la ${countText} avis.`
        : `${activity.name} : noté ${ratingText} sur ${countText} avis.`;
    fallbackLine = excerpts ? `${base} ${excerpts}` : base;
  }

  const composed = composeResponse({
    intentKey: "DISCOVER_SUCCESS",
    lang,
    activities: [activity],
    extraLines: [fallbackLine],
    status: state.status,
    recentVariantIds: recent,
    hasGps: ctx.hasGps,
    ...ctx.compose,
  });

  if (reviews.length) {
    await tryApplyRagOverlay({
      composed,
      intent: "ASK_REVIEWS_SUMMARY",
      lang,
      userText: understanding.normalizedText,
      groundingBundle: { activities: [activity], reviews, userCriteria: state.activeConstraints },
      ctx,
    });
  }

  return { composed, state, grounding: [activity] };
}

async function handleSurpriseMe({ understanding, state, ctx }) {
  const lang = understanding.language;
  const recent = state.responseUsage.recentVariantIds;
  let next = mergeTurnConstraints(state, understanding);
  const c = next.activeConstraints;
  const effectiveConstraints = c.city ? c : { ...c, city: ctx.userContext?.userCity || "Sfax" };

  const { activities } = await findChatRecommendations({
    repository: ctx.repository,
    constraints: effectiveConstraints,
    excludeIds: next.shownActivityIds,
    userCoords: ctx.userCoords,
  });

  const sorted = [...activities].sort((a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0));
  const gem = sorted[0] || null;
  if (!gem) {
    return handleDiscover({ understanding, state, ctx });
  }

  next = rememberShownActivities(next, [idOf(gem)]);
  next = {
    ...next,
    lastResults: [{ id: idOf(gem), name: gem.name || gem.title }],
    focusedActivityId: idOf(gem),
  };

  const introLine =
    lang === "ar"
      ? `اقتراح مفاجئ لك: ${gem.name} (${gem.rating ? `${Number(gem.rating).toFixed(1)}/5` : "موصى به"}).`
      : lang === "en"
      ? `Surprise pick for you: ${gem.name} (${gem.rating ? `${Number(gem.rating).toFixed(1)}/5` : "top spot"}).`
      : lang === "derja"
      ? `Faj2a lik : ${gem.name} (${gem.rating ? `${Number(gem.rating).toFixed(1)}/5` : "blasa behia"}).`
      : `Coup de cœur surprise pour vous : ${gem.name} (${gem.rating ? `${Number(gem.rating).toFixed(1)}/5` : "pépite locale"}).`;

  const composed = composeResponse({
    intentKey: "DISCOVER_SUCCESS",
    lang,
    vars: { count: 1, city: effectiveConstraints.city },
    activities: [gem],
    extraLines: [introLine],
    status: next.status,
    recentVariantIds: recent,
    hasGps: Boolean(ctx.hasGps),
    constraints: effectiveConstraints,
    ...ctx.compose,
  });

  composed.message.metadata = {
    ...composed.message.metadata,
    actionButtons: [
      {
        label: lang === "ar" ? "ابدأ الاختبار الموجّه" : lang === "en" ? "Launch guided quiz" : "Lancer le quiz guidé",
        actionType: "OPEN_RECOMMENDATION_FLOW",
        params: {},
      },
    ],
  };
  composed.message.suggestions =
    lang === "ar"
      ? ["فاجئني بمكان آخر"]
      : lang === "en"
      ? ["Another surprise"]
      : ["Une autre surprise"];

  return { composed, state: next, grounding: [gem] };
}

const HANDLERS = {
  static: handleStatic,
  discover: handleDiscover,
  detail: handleDetail,
  compare: handleCompare,
  plan: handlePlan,
  loyalty: handleLoyalty,
  favorites: handleFavorites,
  reviews: handleReviewsSummary,
  surprise: handleSurpriseMe,
};

/**
 * Orchestrateur du parcours utilisateur simple (explorateur).
 */
export async function runExplorerTurn({
  understanding,
  state,
  repository,
  compose = {},
  hasGps = false,
  userCoords = null,
  userContext = {},
  userProfile = null,
}) {
  const ctx = { repository, compose, hasGps: Boolean(hasGps), userCoords, userContext, userProfile };
  const norm = stripDiacritics(understanding.normalizedText || "");

  // Gestion des opérations directes sur un plan actif (FR/Derja/AR/EN)
  if (
    state.plan?.status === "in_progress" &&
    includesAny(norm, [
      "remplace la premiere activite",
      "remplacer la premiere",
      "baddel el",
      "changer le",
      "garde les autres activites",
      "respecte toujours notre budget",
      "resume moi le programme final",
      "resume-moi le programme final",
      "programme final",
      "budget total",
      "ملخص البرنامج",
    ])
  ) {
    return handleActivePlanFollowUp({ understanding, state, ctx });
  }

  // Évaluation de l'éligibilité du plan de sortie (reprise ou annulation)
  const eligibility = evaluateOutingPlanEligibility({
    plan: state.plan,
    userText: understanding.normalizedText,
    intent: understanding.intent,
    dialogueAct: understanding.dialogueAct,
  });

  if (eligibility.decision === "RESUME_PLAN") {
    return handleResumePlan({ understanding, state, ctx });
  }

  if (eligibility.decision === "NEXT_STEP" || eligibility.decision === "CHANGE_STEP") {
    return handleActivePlanFollowUp({ understanding, state, ctx });
  }

  if (eligibility.decision === "CANCEL_PLAN") {
    const next = cancelOutingPlan(state);
    const intentKey = STATIC_INTENT_KEYS.RESET_SEARCH;
    const composed = composeResponse({
      intentKey,
      lang: understanding.language,
      status: "IDLE",
      recentVariantIds: state.responseUsage.recentVariantIds,
      hasGps: ctx.hasGps,
      ...ctx.compose,
    });
    return { composed, state: next, grounding: [] };
  }

  const handlerKey = routeExplorerIntent(understanding.intent);
  const handler = HANDLERS[handlerKey] || handleStatic;
  return handler({ understanding, state, ctx });
}
