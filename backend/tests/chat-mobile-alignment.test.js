import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createChatMainGateway } from "../services/chatbot/conversations/chatMainGateway.service.js";
import { extractOutingConstraints } from "../services/chatbot/understanding/constraints/chatOutingConstraints.service.js";
import { buildActivityQuery } from "../services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js";
import { formatActivityCard } from "../services/chatbot/shared/chatCardFormatter.service.js";
import { getUserLoyaltyStatus } from "../services/chatbot/capabilities/loyalty/loyaltyStatus.service.js";
import { resolveAppHelpTopic, validateDeepLinkAction } from "../services/chatbot/capabilities/appHelp/appNavigationGuide.service.js";

test("M1/M2/M4 - Duree disponible, Canicule (situation: hot) et categorie creative <-> culture", () => {
  const cDur = extractOutingConstraints({ normalizedText: "j ai 45 min de pause" });
  assert.equal(cDur.maxDurationMinutes, 45);
  const qDur = JSON.stringify(buildActivityQuery(cDur));
  assert.ok(qDur.includes('"durationMinutes":{"$lte":45}'));

  for (const hotPhrase of ["il fait trop chaud", "3andna skhana", "طقس سخون"]) {
    const cHot = extractOutingConstraints({ normalizedText: hotPhrase });
    assert.equal(cHot.situation, "hot", `Expected hot for: ${hotPhrase}`);
    const qHot = JSON.stringify(buildActivityQuery(cHot));
    assert.ok(qHot.includes("hasAirConditioning") && qHot.includes("isIndoor"));
  }

  const cCre = extractOutingConstraints({ normalizedText: "atelier poterie" });
  assert.ok(cCre.categories.includes("culture"));
  const qCre = JSON.stringify(buildActivityQuery(cCre));
  assert.ok(qCre.includes('"creative"'));
});

test("M3 - Electricite STEG: statut communautaire en direct sur lieu nomme + formatActivityCard", async () => {
  const cafe = {
    _id: "steg-1",
    name: "Café Sidi Bou",
    category: "cafe",
    city: "Tunis",
    hasPowerBackup: true,
    powerReports: {
      yesVotes: 4,
      lastReportStatus: "light_on",
      lastReportAt: new Date(Date.now() - 10 * 60_000).toISOString(),
    },
  };
  const card = formatActivityCard(cafe, "fr");
  assert.equal(card.powerYesVotes, 4);
  assert.ok(card.powerLastReportAt);

  const repo = {
    findByName: async (txt) => (String(txt).toLowerCase().includes("sidi bou") ? cafe : null),
    find: async () => [cafe],
  };
  const gateway = createChatMainGateway({
    repository: repo,
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });

  const dto = await gateway.handleTurn({
    sessionId: "m3-steg",
    text: "Est-ce que Café Sidi Bou a le courant ?",
    userContext: { lang: "fr" },
  });
  assert.equal(dto.metadata.cards.length, 1);
  assert.ok(dto.text.includes("4 utilisateurs"));
  assert.ok(dto.metadata.actionButtons.some((b) => b.actionType === "OPEN_ACTIVITY_DETAIL"));
});

test("M5 - Mode Surprends-moi retourne 1 carte pepite + bouton OPEN_RECOMMENDATION_FLOW", async () => {
  const repo = {
    find: async () => [
      { _id: "gem-1", name: "Le Petit Bistro", category: "restaurant", city: "Sfax", rating: 4.3 },
      { _id: "gem-2", name: "Dar El Médina", category: "restaurant", city: "Sfax", rating: 4.9 },
    ],
  };
  const gateway = createChatMainGateway({
    repository: repo,
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });
  const dto = await gateway.handleTurn({
    sessionId: "m5-surprise",
    text: "Surprends-moi !",
    userContext: { lang: "fr" },
  });
  assert.equal(dto.metadata.cards.length, 1);
  assert.equal(dto.metadata.cards[0].name, "Dar El Médina");
  assert.ok(dto.metadata.actionButtons.some((b) => b.actionType === "OPEN_RECOMMENDATION_FLOW"));
});

test("M6 - Parcours Invite OPEN_AUTH sur favoris/fidelite + progression tampons connecte", async () => {
  const gateway = createChatMainGateway({
    repository: { find: async () => [] },
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });

  const guestFav = await gateway.handleTurn({
    sessionId: "m6-guest-fav",
    text: "Mes favoris",
    userContext: { lang: "fr" },
  });
  assert.ok(guestFav.metadata.actionButtons.some((b) => b.actionType === "OPEN_AUTH"));

  const guestLoyalty = await getUserLoyaltyStatus({ userId: null, lang: "fr" });
  assert.equal(guestLoyalty.authenticated, false);
  assert.equal(guestLoyalty.actionButtons[0].actionType, "OPEN_AUTH");

  const connectedLoyalty = await getUserLoyaltyStatus({
    userId: "user-42",
    lang: "fr",
    repository: {
      isConnected: () => true,
      findActiveCardsByUser: async () => [
        {
          stampsCount: 4,
          activity: {
            _id: "cafe-vip",
            name: "Café VIP",
            loyaltyProgram: { isActive: true, requiredStamps: 5, rewardLabel: "Café offert" },
          },
        },
      ],
    },
  });
  assert.equal(connectedLoyalty.authenticated, true);
  assert.ok(connectedLoyalty.text.includes("4/5"));
  assert.equal(connectedLoyalty.activities.length, 1);
});

test("M7 - Contacts complets (Facebook/Instagram) + boutons directs CALL_PHONE / OPEN_WHATSAPP / OPEN_MAPS / OPEN_URL", async () => {
  const venue = {
    _id: "dar-contact",
    name: "Dar El Jeld",
    category: "restaurant",
    city: "Tunis",
    phone: "+21671560916",
    whatsapp: "+21622111222",
    instagram: "dareljeld",
    facebook: "dareljeldtunis",
    coordinates: { latitude: 36.799, longitude: 10.171 },
  };
  const gateway = createChatMainGateway({
    repository: {
      findByName: async (txt) => (String(txt).toLowerCase().includes("dar el jeld") ? venue : null),
      find: async () => [venue],
    },
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });

  const dto = await gateway.handleTurn({
    sessionId: "m7-contact",
    text: "Donne-moi le numéro et Instagram de Dar El Jeld",
    userContext: { lang: "fr" },
  });
  assert.equal(dto.metadata.cards.length, 1);
  assert.ok(dto.text.includes("Facebook dareljeldtunis"));
  const types = new Set(dto.metadata.actionButtons.map((b) => b.actionType));
  assert.ok(types.has("CALL_PHONE") && types.has("OPEN_WHATSAPP") && types.has("OPEN_MAPS") && types.has("OPEN_URL"));
});

test("M9/M10 - Fiches appHelp (notifications, moderation avis, fidelite QR, parametres) + contrat deepLink", async () => {
  const EMOJI_RX = /\p{Extended_Pictographic}/u;
  for (const topicId of ["notifications_alerts", "reviews_moderation", "loyalty_how_to", "account_settings"]) {
    for (const lang of ["fr", "en", "ar", "derja"]) {
      const topic = resolveAppHelpTopic({ topicId, role: "explorer", lang });
      assert.ok(topic && topic.title && topic.description, `Missing ${topicId}/${lang}`);
      assert.ok(!EMOJI_RX.test(topic.title) && !EMOJI_RX.test(topic.description), `Emoji in ${topicId}/${lang}`);
    }
  }

  assert.equal(validateDeepLinkAction("OPEN_AUTH").valid, true);
  assert.equal(validateDeepLinkAction("OPEN_RECOMMENDATION_FLOW").valid, true);
  assert.equal(validateDeepLinkAction("OPEN_TAB", { tab: "notifications" }).valid, true);
  assert.equal(validateDeepLinkAction("CALL_PHONE", { phone: "+21671560916" }).valid, true);

  const gateway = createChatMainGateway({
    repository: { find: async () => [] },
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });
  const dto = await gateway.handleTurn({
    sessionId: "m9-help",
    text: "Comment activer les notifications promo ?",
    userContext: { lang: "fr" },
  });
  assert.ok(dto.text.includes("Notifications"));
  assert.ok(dto.metadata.actionButtons.some((b) => b.actionType === "OPEN_TAB" && b.params?.tab === "notifications"));
});
