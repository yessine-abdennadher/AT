import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { interpolate } from "../services/chatbot/responses/resolution/variableInterpolator.service.js";
import { getExplorerMessage } from "../services/chatbot/responses/resolution/explorerMessageCatalog.service.js";
import { composeResponse } from "../services/chatbot/responses/composition/responseComposer.service.js";
import { expandResponsePool } from "../services/chatbot/responses/dynamicPool/llmVariantGenerator.service.js";
import {
  generateGroundedResponse,
  clearRagCache,
} from "../services/chatbot/responses/rag/chatRagResponseGenerator.service.js";
import { ragGroundingGuard } from "../services/chatbot/guards/ragGroundingGuard.service.js";

test("Lot 1 - Pluriels ICU FR et AR + suppression Sfax hardcode", () => {
  const frPool = JSON.parse(
    readFileSync(new URL("../services/chatbot/responses/catalog/fr/recommendations.Pool.json", import.meta.url), "utf8")
  );
  const frOne = interpolate(frPool.DISCOVER_SUCCESS[0].text, { count: 1 }, "fr");
  const frThree = interpolate(frPool.DISCOVER_SUCCESS[0].text, { count: 3 }, "fr");
  assert.ok(frOne.includes("1 lieu"), `FR singular: ${frOne}`);
  assert.ok(frThree.includes("3 lieux"), `FR plural: ${frThree}`);

  const arPool = JSON.parse(
    readFileSync(new URL("../services/chatbot/responses/catalog/ar/responses.Pool.json", import.meta.url), "utf8")
  );
  const arOne = interpolate(arPool.DISCOVER_SUCCESS[0].text, { count: 1 }, "ar");
  const arTwo = interpolate(arPool.DISCOVER_SUCCESS[0].text, { count: 2 }, "ar");
  const arThree = interpolate(arPool.DISCOVER_SUCCESS[0].text, { count: 3 }, "ar");
  assert.ok(arOne.includes("مكاناً واحداً"), `AR singular: ${arOne}`);
  assert.ok(arTwo.includes("مكانين"), `AR dual: ${arTwo}`);
  assert.ok(arThree.includes("3 أماكن"), `AR few: ${arThree}`);

  const altTunis = getExplorerMessage("zoneAlternative", "fr", { zone: "La Marsa", city: "Tunis" });
  assert.ok(altTunis.includes("Tunis"));
  assert.ok(!altTunis.includes("Sfax"));

  const otherSousse = getExplorerMessage("otherZonePrompt", "fr", { city: "Sousse" });
  assert.ok(otherSousse.includes("Sousse"));
  assert.ok(!otherSousse.includes("Sfax"));
});

test("Lot 1 - responseComposer separe introText sans liste numerotee", () => {
  const { message } = composeResponse({
    intentKey: "DISCOVER_SUCCESS",
    lang: "fr",
    vars: { count: 2 },
    activities: [
      { _id: "1", name: "Café A", city: "Tunis", rating: 4.5 },
      { _id: "2", name: "Café B", city: "Tunis", rating: 4.8 },
    ],
  });
  assert.ok(message.metadata.introText);
  assert.ok(!message.metadata.introText.includes("1. Café A"));
  assert.ok(message.text.includes("1. Café A"));
});

test("Lot 1 - llmVariantGenerator evite les prefixes redondants", async () => {
  const added = [];
  const mockStore = {
    get: () => [],
    add: (_k, _l, items) => {
      added.push(...items);
      return items;
    },
  };
  await expandResponsePool({
    intentKey: "DISCOVER_SUCCESS",
    lang: "derja",
    staticVariants: [{ id: "1", text: "Haw {count} e9tirah lik:" }],
    env: {},
    fetchImpl: null,
    store: mockStore,
  });
  for (const item of added) {
    assert.ok(!/^Haw:\s*Haw\b/i.test(item.text), `Prefixe redondant: ${item.text}`);
  }
});

test("Lot 2 - RAG selectif: templates rapides ignores, intents eligibles + cache 10 min + timeout fallback", async () => {
  clearRagCache();
  let calls = 0;
  const mockFetch = async () => {
    calls += 1;
    return {
      ok: true,
      json: async () => ({
        candidates: [{ content: { parts: [{ text: "Café A (12 DT) est idéal pour réviser avec Wi-Fi, tandis que Café B (18 DT) offre une terrasse." }] } }],
      }),
    };
  };

  // Non-éligible (GREETING) => 0 appel LLM
  const nonRag = await generateGroundedResponse({
    intent: "GREETING",
    lang: "fr",
    userText: "Bonjour",
    groundingBundle: { activities: [] },
    env: { GEMINI_API_KEY: "test-key", CHATBOT_RAG_ENABLED: "1" },
    fetchImpl: mockFetch,
  });
  assert.equal(nonRag, null);
  assert.equal(calls, 0);

  // Éligible (COMPARE_ACTIVITIES) => 1 appel + 1 hit cache
  const bundle = {
    activities: [
      { _id: "1", name: "Café A", price: 12, city: "Tunis" },
      { _id: "2", name: "Café B", price: 18, city: "Tunis" },
    ],
  };
  const first = await generateGroundedResponse({
    intent: "COMPARE_ACTIVITIES",
    lang: "fr",
    userText: "Compare Café A et Café B",
    groundingBundle: bundle,
    env: { GEMINI_API_KEY: "test-key", CHATBOT_RAG_ENABLED: "1" },
    fetchImpl: mockFetch,
  });
  assert.equal(first.provider, "gemini-2.5-flash");
  assert.equal(first.cached, false);
  assert.equal(calls, 1);

  const second = await generateGroundedResponse({
    intent: "COMPARE_ACTIVITIES",
    lang: "fr",
    userText: "Compare Café A et Café B",
    groundingBundle: bundle,
    env: { GEMINI_API_KEY: "test-key", CHATBOT_RAG_ENABLED: "1" },
    fetchImpl: mockFetch,
  });
  assert.equal(second.cached, true);
  assert.equal(calls, 1);

  // Timeout => fallback null sans lever d'exception
  clearRagCache();
  const timeoutFetch = (_url, opts) =>
    new Promise((_resolve, reject) => {
      opts.signal.addEventListener("abort", () => reject(new Error("aborted")));
    });
  const timedOut = await generateGroundedResponse({
    intent: "ASK_REVIEWS_SUMMARY",
    lang: "fr",
    userText: "Les avis ?",
    groundingBundle: { activities: [{ _id: "1", name: "Café A", price: 12 }], reviews: [{ rating: 5, comment: "Top" }] },
    env: { GEMINI_API_KEY: "test-key", CHATBOT_RAG_ENABLED: "1" },
    fetchImpl: timeoutFetch,
    timeoutMs: 25,
  });
  assert.equal(timedOut, null);
});

test("Lot 2 - ragGroundingGuard rejette prix invente, telephone invente et emoji", () => {
  const bundle = {
    activities: [{ _id: "1", name: "Café A", price: 12, phone: "22111222" }],
  };

  const valid = ragGroundingGuard("Café A propose des boissons à 12 DT (tél 22111222).", bundle);
  assert.equal(valid.ok, true);

  const badPrice = ragGroundingGuard("Café A coûte 99 DT par personne.", bundle);
  assert.equal(badPrice.ok, false);
  assert.ok(badPrice.reasons.some((r) => r.startsWith("ungrounded_price:99")));

  const badPhone = ragGroundingGuard("Appelez le 99887766 pour réserver.", bundle);
  assert.equal(badPhone.ok, false);
  assert.ok(badPhone.reasons.includes("ungrounded_phone"));
  assert.ok(badPhone.text.includes("[numéro indisponible]"));

  const badEmoji = ragGroundingGuard("Super endroit 😀 à 12 DT.", bundle);
  assert.equal(badEmoji.ok, false);
  assert.ok(badEmoji.reasons.includes("emoji_detected"));
});
