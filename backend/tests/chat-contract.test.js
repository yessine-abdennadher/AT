import test from "node:test";
import assert from "node:assert/strict";
import { formatActivityCard } from "../services/chatbot/shared/chatCardFormatter.service.js";
import { composeResponse } from "../services/chatbot/responses/composition/responseComposer.service.js";
import { getStaticVariants } from "../services/chatbot/responses/catalog/catalogLoader.js";
const SUPPORTED_LANGUAGES = ["fr", "en", "ar", "derja"];
import { interpolate } from "../services/chatbot/responses/resolution/variableInterpolator.service.js";
import { getExplorerMessage } from "../services/chatbot/responses/resolution/explorerMessageCatalog.service.js";
import { validateChatResponseDto } from "../services/chatbot/responses/validation/chatResponseDtoValidator.service.js";

test("C1 - Contrat ChatCardItem Backend <-> Mobile d84fd87", () => {
  const card = formatActivityCard({
    _id: "act-1",
    name: "Café Bey",
    nameFr: "Café Bey FR",
    nameAr: "مقهى الباي",
    nameEn: "Bey Cafe",
    category: "cafe",
    city: "Sfax",
    cityFr: "Sfax",
    rating: 4.8,
    reviewsCount: 32,
    imageUrl: "https://example.com/1.jpg",
    price: 12,
    address: "Route Gremda",
    amenities: ["wifi", "terrasse"],
    promotion: { isPromo: true, promoLabel: "-20%", discountPercent: 20 },
    events: [{ title: "Soirée Oud", date: "2026-12-20" }],
    coordinates: { latitude: 34.74, longitude: 10.76 },
    whatsapp: "+216 22 333 444",
    phone: "74111222",
    powerBackupMode: true,
    loyaltyProgram: { isActive: true, requiredStamps: 5, rewardLabel: "6e offert" },
    distanceKm: 1.2,
    isOpenNow: true,
  }, "ar");

  for (const field of [
    "id", "name", "category", "city", "rating", "imageUrl", "priceLevel", "address",
    "amenities", "promotion", "events", "coordinates", "whatsapp", "phone",
    "powerConfirmed", "loyaltyProgram", "distanceKm", "isOpenNow",
  ]) {
    assert.ok(field in card, `Champ manquant dans ChatCardItem: ${field}`);
  }
  assert.equal(card.name, "مقهى الباي");
  assert.equal(card.whatsapp, "21622333444");
  assert.equal(card.powerConfirmed, true);
  assert.equal(card.loyaltyProgram.isActive, true);
});

test("C2 - Contrat metadata.introText sur cards et planSteps", () => {
  const withCards = composeResponse({
    intentKey: "DISCOVER_SUCCESS",
    lang: "fr",
    vars: { count: 2 },
    activities: [
      { _id: "1", name: "Lieu 1", city: "Tunis" },
      { _id: "2", name: "Lieu 2", city: "Tunis" },
    ],
  });
  assert.ok(withCards.message.metadata.introText);
  assert.ok(!withCards.message.metadata.introText.includes("1. Lieu 1"));

  const withPlan = composeResponse({
    intentKey: "PLAN_SUCCESS",
    lang: "fr",
    vars: { count: 2 },
    planSteps: [
      { stepIndex: 1, category: "cafe", activity: { _id: "1", name: "Café 1", city: "Tunis" } },
      { stepIndex: 2, category: "restaurant", activity: { _id: "2", name: "Resto 2", city: "Tunis" } },
    ],
  });
  assert.ok(withPlan.message.metadata.introText);
  assert.ok(!withPlan.message.metadata.introText.includes("1. cafe"));
});

test("C3 - Integrite des pools: parite 4 langues, >= 3 variantes, zero emoji, zero Sfax hardcode", () => {
  const emojiRx = /\p{Extended_Pictographic}/u;
  const keys = [
    "GREETING", "THANKS", "GOODBYE", "HELP_GENERAL", "UNKNOWN", "RESET_DONE", "OUT_OF_SCOPE",
    "DISCOVER_SUCCESS", "DISCOVER_BOREDOM_RELIEF", "DISCOVER_FRIENDS", "DISCOVER_COUPLE",
    "DISCOVER_COLD_WEATHER", "DISCOVER_BUDGET_FOOD", "DISCOVER_PROMO", "DISCOVER_EVENING_PROMO",
    "DISCOVER_EVENING", "DISCOVER_RELAXED", "DISCOVER_EMPTY", "ASK_MORE_CRITERIA", "NO_FOCUS",
    "DETAIL_HOURS", "DETAIL_MENU", "DETAIL_PRICE", "DETAIL_LOCATION", "DETAIL_CONTACT",
    "DETAIL_UNAVAILABLE", "PLAN_SUCCESS", "PLAN_PARTIAL",
    "PARTNER_HELP", "PARTNER_HOURS_HELP", "PARTNER_PROMOTION_HELP",
  ];

  for (const lang of SUPPORTED_LANGUAGES) {
    for (const key of keys) {
      const variants = getStaticVariants(lang, key);
      assert.ok(variants.length >= 3, `${lang}.${key} a ${variants.length} variante(s), attendu >= 3`);
      for (const v of variants) {
        assert.ok(!emojiRx.test(v.text), `Emoji interdit dans ${lang}.${key}`);
        const rendered = interpolate(v.text, {
          count: 3, relaxed: "budget", name: "Lieu Test", hours: "09:00-22:00",
          link: "https://example.com", price: "15 DT", address: "Tunis", contact: "22111222",
        }, lang);
        assert.ok(!/\{\w+\}/.test(rendered), `Placeholder orphelin dans ${lang}.${key}: ${rendered}`);
      }
    }
  }

  for (const city of ["Tunis", "Sousse"]) {
    for (const lang of SUPPORTED_LANGUAGES) {
      const msg = getExplorerMessage("zoneAlternative", lang, { zone: "ZoneX", city });
      assert.ok(!/Sfax|صفاقس/i.test(msg), `Sfax hardcode dans zoneAlternative (${lang}): ${msg}`);
    }
  }
});

test("C4 - Troncature propre sans couper une URL ou un mot", () => {
  const base = "Voici une suggestion. ".repeat(125);
  const dto = validateChatResponseDto({ text: `${base}https://tfarhida.tn/menu-long.pdf`, metadata: { lang: "fr" } });
  assert.ok(dto.text.length <= 2500);
  assert.ok(!dto.text.includes("https://tfarhida.tn/menu-"));
});
