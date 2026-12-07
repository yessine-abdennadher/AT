import test from "node:test";
import assert from "node:assert/strict";
import { extractOutingConstraints } from "../services/chatbot/understanding/constraints/chatOutingConstraints.service.js";
import { buildActivityQuery } from "../services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js";
import { scoreActivity } from "../services/chatbot/capabilities/recommendations/activityRanker.service.js";
import { getSmartSuggestions } from "../services/chatbot/responses/suggestions/smartSuggestionsEngine.service.js";
import { formatActivityCard } from "../services/chatbot/shared/chatCardFormatter.service.js";
import { extractActivityFacts } from "../services/chatbot/capabilities/establishmentInfo/activityDetailResponder.service.js";
import { getUserLoyaltyStatus } from "../services/chatbot/capabilities/loyalty/loyaltyStatus.service.js";
import { createChatMainGateway } from "../services/chatbot/conversations/chatMainGateway.service.js";

test("Lot 1 - 6 champs tunisiens: NLU extraction + QueryBuilder MongoDB", () => {
  const c1 = extractOutingConstraints({ normalizedText: "Win netfarrej fel match lila fi Route Gremda ?" });
  assert.ok(c1.amenities.includes("sports_broadcast"));
  assert.equal(c1.districtSlug, "route-gremda");
  const q1 = JSON.stringify(buildActivityQuery(c1));
  assert.ok(q1.includes("sportsBroadcast"));
  assert.ok(q1.includes("route-gremda"));

  const c2 = extractOutingConstraints({ normalizedText: "9ahwa behya lel revision sans chicha" });
  assert.ok(c2.amenities.includes("coworking"));
  assert.ok(c2.amenities.includes("smoke_free"));
  const q2 = JSON.stringify(buildActivityQuery(c2));
  assert.ok(q2.includes("powerOutlets"));
  assert.ok(q2.includes("wifiQuality"));
  assert.ok(q2.includes("smokeFree"));

  const c3 = extractOutingConstraints({ normalizedText: "Resto 3ayli fih espace enfants" });
  assert.ok(c3.amenities.includes("kids_area"));
  assert.ok(JSON.stringify(buildActivityQuery(c3)).includes("kidsArea"));

  const c4 = extractOutingConstraints({ normalizedText: "Win nal3ab padel ?" });
  assert.equal(c4.sportType, "padel");
  assert.ok(JSON.stringify(buildActivityQuery(c4)).includes("sportTypes"));
});

test("Lot 1 - Mode Electricite temps reel: query, suggestions et badge carte", () => {
  const q = JSON.stringify(buildActivityQuery({ amenities: ["power_backup"] }));
  assert.ok(q.includes("powerBackupMode"));
  assert.ok(q.includes("light_on"));

  const suggestions = getSmartSuggestions({ status: "IDLE", lang: "fr", electricityAlertActive: true });
  assert.equal(suggestions[0], "Lieux avec générateur actif maintenant");

  const card = formatActivityCard({
    _id: "a1",
    name: "Café Lumière",
    powerBackupMode: false,
    powerReports: { lastReportStatus: "light_on", yesVotes: 4 },
  }, "fr");
  assert.equal(card.powerConfirmed, true);
  assert.equal(card.powerYesVotes, 4);
});

test("Lot 2 - Fidelite VIP, Menu Digital et Personnalisation Favoris/Avis", async () => {
  const cLoyalty = extractOutingConstraints({ normalizedText: "Cafes avec carte fidelite VIP" });
  assert.equal(cLoyalty.hasLoyalty, true);
  assert.ok(JSON.stringify(buildActivityQuery(cLoyalty)).includes("loyaltyProgram.isActive"));

  const guestLoyalty = await getUserLoyaltyStatus({ userId: null, lang: "fr" });
  assert.equal(guestLoyalty.authenticated, false);
  assert.equal(guestLoyalty.actionButtons[0].actionType, "OPEN_TAB");
  assert.equal(guestLoyalty.actionButtons[0].params.tab, "profile");

  const cDish = extractOutingConstraints({ normalizedText: "Win nekel couscous b a9al men 20 DT ?" });
  assert.equal(cDish.dishQuery, "couscous");
  assert.equal(cDish.maxBudget, 20);
  const qDish = JSON.stringify(buildActivityQuery(cDish));
  assert.ok(qDish.includes("menu.sections"));
  assert.ok(qDish.includes("20"));

  const facts = extractActivityFacts("ASK_MENU_OR_PRICE", {
    name: "Dar El Bey",
    priceMin: 12,
    priceMax: 35,
    menu: {
      sections: [
        {
          title: "Plats",
          items: [
            { name: "Couscous Royal", price: 24, isSignature: true },
            { name: "Brik à l'oeuf", price: 6, isPopular: true },
          ],
        },
      ],
    },
  });
  assert.equal(facts.available, true);
  assert.equal(facts.values.menuItems.length, 2);
  assert.equal(facts.values.priceMin, 12);
  assert.equal(facts.values.priceMax, 35);

  const boosted = scoreActivity(
    { category: "food", city: "Sfax", rating: 4.5, reviewsCount: 25 },
    {},
    { userProfile: { preferredCategories: ["food"], preferredCities: ["Sfax"] } }
  );
  const base = scoreActivity({ category: "sport", city: "Tunis", rating: 4.5, reviewsCount: 2 }, {}, {});
  assert.ok(boosted > base);
});

test("Lot 3 - Cartes 1-Tap & Deep Links OPEN_INTERACTIVE_MAP dans gateway", async () => {
  const repo = {
    find: async () => [
      { _id: "1", name: "Café A", category: "food", city: "Sfax", rating: 4.8, reviewsCount: 15, whatsapp: "+216 22 111 222", coordinates: { latitude: 34.74, longitude: 10.76 }, loyaltyProgram: { isActive: true, requiredStamps: 5, rewardLabel: "6e offert" } },
      { _id: "2", name: "Café B", category: "food", city: "Sfax", rating: 4.6, reviewsCount: 12, coordinates: { latitude: 34.75, longitude: 10.77 } },
    ],
  };
  const gateway = createChatMainGateway({
    repository: repo,
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });

  const dto = await gateway.handleTurn({
    sessionId: "s-v2",
    text: "Café à Sfax",
    userContext: { lang: "fr" },
  });
  assert.equal(dto.metadata.cards.length, 2);
  assert.equal(dto.metadata.cards[0].whatsapp, "21622111222");
  assert.equal(dto.metadata.cards[0].loyaltyProgram.isActive, true);
  const mapBtn = dto.metadata.actionButtons?.find((b) => b.actionType === "OPEN_INTERACTIVE_MAP");
  assert.ok(mapBtn, "Doit contenir un bouton OPEN_INTERACTIVE_MAP");
  assert.equal(mapBtn.params.city, "Sfax");
});
