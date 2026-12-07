import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { createChatMainGateway } from "../services/chatbot/conversations/chatMainGateway.service.js";
import { extractOutingConstraints } from "../services/chatbot/understanding/constraints/chatOutingConstraints.service.js";
import { buildActivityQuery } from "../services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js";
import { formatActivityCard } from "../services/chatbot/shared/chatCardFormatter.service.js";
import { getStaticVariants } from "../services/chatbot/responses/catalog/catalogLoader.js";

test("S1 & S3 - Avis / Opinion sur un lieu nomme directement des le 1er tour + Derja + extraits", async () => {
  const venue = {
    _id: "dar-1",
    name: "Dar El Jeld",
    category: "restaurant",
    city: "Tunis",
    rating: 4.7,
    reviewsCount: 34,
  };
  const repo = {
    find: async () => [],
    findById: async (id) => (id === "dar-1" ? venue : null),
    findByName: async (text) => (/dar el jeld/i.test(text) ? venue : null),
  };

  // Vérifie que reviewRepository.mongo.js filtre bien status: "approved"
  const revRepoSrc = readFileSync(
    new URL("../services/chatbot/capabilities/establishmentInfo/reviewRepository.mongo.js", import.meta.url),
    "utf8"
  );
  assert.ok(revRepoSrc.includes('status: "approved"'), "Doit filtrer strictement status: 'approved'");
  assert.ok(!revRepoSrc.includes('$ne: "rejected"'), "Ne doit plus exposer les avis pending");

  const gateway = createChatMainGateway({
    repository: repo,
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });

  const frRes = await gateway.handleTurn({
    sessionId: "s1-fr",
    text: "Donne ton avis sur Dar El Jeld",
    userContext: { lang: "fr" },
  });
  assert.equal(frRes.metadata.cards.length, 1);
  assert.equal(frRes.metadata.cards[0].name, "Dar El Jeld");
  assert.ok(frRes.text.includes("Dar El Jeld") && frRes.text.includes("4.7/5"));

  const djRes = await gateway.handleTurn({
    sessionId: "s1-dj",
    text: "Chrayek fi Dar El Jeld ?",
    userContext: { lang: "derja" },
  });
  assert.equal(djRes.metadata.cards.length, 1);
  assert.ok(djRes.text.includes("note 4.7/5") || djRes.text.includes("Mezel ma famech"), `Derja attendu: ${djRes.text}`);
});

test("S2 - Menu d'un restaurant nomme directement retourne sa Card + hasMenu + topMenuItems + bouton", async () => {
  const resto = {
    _id: "pirate-1",
    name: "Le Pirate",
    category: "restaurant",
    city: "Sfax",
    priceMin: 18,
    priceMax: 45,
    menu: {
      pdfUrl: "https://tfarhida.tn/pirate-menu.pdf",
      sections: [
        {
          title: "Poissons",
          items: [
            { name: "Daurade grillée", price: 32, isSignature: true },
            { name: "Couscous au mérou", price: 38, isPopular: true },
          ],
        },
      ],
    },
  };
  const repo = {
    find: async () => [],
    findById: async (id) => (id === "pirate-1" ? resto : null),
    findByName: async (text) => (/pirate/i.test(text) ? resto : null),
  };

  const gateway = createChatMainGateway({
    repository: repo,
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });

  const dto = await gateway.handleTurn({
    sessionId: "s2-menu",
    text: "Donne le menu de Le Pirate",
    userContext: { lang: "fr" },
  });
  assert.equal(dto.metadata.cards.length, 1, "handleDetail doit toujours afficher la Card");
  assert.equal(dto.metadata.cards[0].hasMenu, true);
  assert.equal(dto.metadata.cards[0].menuPdfUrl, "https://tfarhida.tn/pirate-menu.pdf");
  assert.equal(dto.metadata.cards[0].topMenuItems.length, 2);
  assert.ok(dto.text.includes("Daurade grillée"));
  assert.ok(dto.metadata.actionButtons.some((b) => b.actionType === "OPEN_ACTIVITY_DETAIL"));
});

test("S4 - Evenements aujourd'hui (Africa/Tunis) + fallback semaine + parite pools DISCOVER_EVENT*", async () => {
  const cToday = extractOutingConstraints({ normalizedText: "Il y a un événement aujourd'hui ?" });
  assert.equal(cToday.hasEvent, true);
  assert.equal(cToday.eventDateScope, "today");
  const qToday = JSON.stringify(buildActivityQuery(cToday));
  assert.ok(qToday.includes("startDate"));

  for (const lang of ["fr", "en", "ar", "derja"]) {
    assert.equal(getStaticVariants(lang, "DISCOVER_EVENT_TODAY").length, 3);
    assert.equal(getStaticVariants(lang, "DISCOVER_EVENT").length, 3);
  }

  // Fallback automatique vers prochains événements si 0 événement aujourd'hui
  const repo = {
    find: async (q) => {
      if (JSON.stringify(q).includes("startDate")) return []; // 0 événement aujourd'hui
      return [{ _id: "ev-1", name: "Lounge El Medina", category: "cafe", city: "Tunis", events: [{ title: "Soirée Jazz", endDate: "2027-01-10" }] }];
    },
  };
  const gateway = createChatMainGateway({
    repository: repo,
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });
  const dto = await gateway.handleTurn({
    sessionId: "s4-ev",
    text: "Il y a un événement aujourd'hui ?",
    userContext: { lang: "fr" },
  });
  assert.equal(dto.metadata.cards.length, 1);
  assert.ok(dto.text.includes("prochains événements à venir"));
});

test("S5 - Promotions: filtrage promos/events expires dans chatCardFormatter + ville non forcee sur Sfax", async () => {
  const past = new Date(Date.now() - 86_400_000).toISOString();
  const future = new Date(Date.now() + 86_400_000 * 5).toISOString();

  const expiredCard = formatActivityCard({
    _id: "1",
    name: "Café Expiré",
    promotion: { isPromo: true, promoLabel: "-50%", validUntilDate: past },
    events: [{ title: "Vieux Concert", endDate: past }, { title: "Archivé", isArchived: true, endDate: future }],
  });
  assert.equal(expiredCard.promotion, null);
  assert.equal(expiredCard.events.length, 0);

  const activeCard = formatActivityCard({
    _id: "2",
    name: "Café Actif",
    promotion: { isPromo: true, promoLabel: "-20%", promoPrice: 12, originalPrice: 15, validUntil: "31/12", validUntilDate: future },
    events: [{ title: "Concert Live", startDate: future, endDate: future }],
  });
  assert.equal(activeCard.promotion.promoPrice, 12);
  assert.equal(activeCard.promotion.originalPrice, 15);
  assert.equal(activeCard.promotion.validUntil, "31/12");
  assert.equal(activeCard.events.length, 1);

  let capturedQuery = null;
  const gateway = createChatMainGateway({
    repository: {
      find: async (q) => {
        capturedQuery = q;
        return [{ _id: "p1", name: "Resto Promo Tunis", category: "restaurant", city: "Tunis", promotion: { isPromo: true } }];
      },
    },
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });
  await gateway.handleTurn({ sessionId: "s5-promo", text: "Il y a des promotions ?", userContext: { lang: "fr" } });
  assert.ok(!JSON.stringify(capturedQuery).includes("Sfax"), "Ne doit pas forcer Sfax sans ville/GPS");
});
