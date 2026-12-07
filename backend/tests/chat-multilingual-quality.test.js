import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { detectLanguage, normalizeChatText } from "../services/chatbot/understanding/normalization/chatTextNormalizer.service.js";
import { classifyTimeUrgency } from "../services/chatbot/understanding/classification/chatTimeUrgencyClassifier.service.js";
import { classifyDetailIntent, classifyDialogueAct } from "../services/chatbot/understanding/classification/chatDialogueActClassifier.service.js";
import { classifyCategories } from "../services/chatbot/understanding/classification/chatActivityCategoryClassifier.service.js";
import { getStaticVariants } from "../services/chatbot/responses/catalog/catalogLoader.js";
import { createChatMainGateway } from "../services/chatbot/conversations/chatMainGateway.service.js";

test("P0 - detectLanguage sans faux positif wine + arbitrage code-switching FR+Derja", () => {
  assert.equal(detectLanguage("wine bar in Tunis"), "en");
  assert.equal(detectLanguage("Je veux une 9ahwa calme à Sfax"), "fr");
  assert.equal(detectLanguage("Win fama 9ahwa behya fi Sfax ?"), "derja");

  const normMixed = normalizeChatText("Je veux une 9ahwa calme à Sfax");
  assert.equal(normMixed.detectedLanguage, "fr");
  assert.ok(normMixed.normalizedText.includes("café") || normMixed.normalizedText.includes("cafe"), `9ahwa doit etre normalise en cafe: ${normMixed.normalizedText}`);
});

test("P0 - Aradarja dictionnaire actif dans normalizeChatText", () => {
  const norm = normalizeChatText("نحب قهوة ما يغلاش");
  assert.equal(norm.detectedLanguage, "ar");
  assert.equal(norm.isAradarja, true);
  assert.ok(
    norm.appliedCorrections.some((c) => c.type.startsWith("aradarja_")),
    "tunisianAradarjaDictionary doit etre applique dans normalizeChatText"
  );
});

test("P0 - Parite 4 langues (PARTNER_* + >=3 variantes EN + zero emoji)", () => {
  const emojiRx = /\p{Extended_Pictographic}/u;
  const requiredKeys = [
    "GREETING", "THANKS", "GOODBYE", "HELP_GENERAL", "UNKNOWN", "RESET_DONE", "OUT_OF_SCOPE",
    "DISCOVER_SUCCESS", "DISCOVER_RELAXED", "DETAIL_HOURS", "DETAIL_MENU", "DETAIL_PRICE",
    "DETAIL_LOCATION", "DETAIL_CONTACT", "PLAN_SUCCESS", "PARTNER_HELP", "PARTNER_HOURS_HELP", "PARTNER_PROMOTION_HELP",
  ];

  for (const lang of ["fr", "en", "ar", "derja"]) {
    for (const key of requiredKeys) {
      const variants = getStaticVariants(lang, key);
      assert.ok(variants.length >= 3, `${lang}.${key} doit avoir >= 3 variantes (trouve ${variants.length})`);
      for (const v of variants) {
        assert.ok(!emojiRx.test(v.text), `Emoji interdit dans ${lang}.${key}`);
      }
    }
  }
});

test("P0 - Reponses Derja sans fuite FR dans handleCompare et ASK_AMENITIES", async () => {
  const repo = {
    find: async () => [
      { _id: "1", name: "Café A", category: "cafe", city: "Sfax", price: 8, rating: 4.7, amenities: ["wifi", "climatisation"] },
      { _id: "2", name: "Café B", category: "cafe", city: "Sfax", price: 12, rating: 4.5, amenities: ["wifi"] },
    ],
    findById: async (id) => ({
      _id: id,
      name: id === "1" ? "Café A" : "Café B",
      category: "cafe",
      city: "Sfax",
      price: 8,
      rating: 4.7,
      amenities: ["wifi", "climatisation"],
    }),
  };
  let memState = null;
  const gateway = createChatMainGateway({
    repository: repo,
    stateStore: { get: async () => memState, set: async (_id, s) => { memState = s; } },
    llmIntentClassifier: async () => null,
  });

  await gateway.handleTurn({ sessionId: "dj-1", text: "Win fama 9ahwa fi Sfax ?", userContext: { lang: "derja" } });
  const cmp = await gateway.handleTurn({ sessionId: "dj-1", text: "9aren binethom chkoun ar5as ?", userContext: { lang: "derja" } });
  assert.ok(cmp.text.includes("Mo9arna sari3a"), `Attendu Derja dans handleCompare, recu: ${cmp.text}`);

  const amen = await gateway.handleTurn({ sessionId: "dj-1", text: "Fiha wifi w clim ?", userContext: { lang: "derja" } });
  assert.ok(amen.text.includes("Ey, Café A fih"), `Attendu Derja dans ASK_AMENITIES, recu: ${amen.text}`);
});

test("P1 - Classifieurs multilingues (TimeUrgency, DialogueAct, Categories) & Corpus EN >= 65", () => {
  assert.equal(classifyTimeUrgency("open now"), "now");
  assert.equal(classifyTimeUrgency("توا"), "now");
  assert.equal(classifyTimeUrgency("this evening"), "tonight");
  assert.equal(classifyTimeUrgency("saturday"), "weekend");
  assert.equal(classifyTimeUrgency("ghodwa"), "tomorrow");

  assert.equal(classifyDetailIntent("compare these"), "COMPARE_ACTIVITIES");
  assert.equal(classifyDetailIntent("قارن"), "COMPARE_ACTIVITIES");
  assert.equal(classifyDetailIntent("fiha wifi"), "ASK_AMENITIES");
  assert.equal(classifyDetailIntent("هل يوجد باركينغ"), "ASK_AMENITIES");
  assert.equal(classifyDialogueAct({ text: "behi" }), "AFFIRMATION");
  assert.equal(classifyDialogueAct({ text: "نعم" }), "AFFIRMATION");
  assert.equal(classifyDialogueAct({ text: "3awed" }), "RESET");

  assert.ok(classifyCategories("نحب سبا و حمام").includes("bien-etre"));
  assert.ok(classifyCategories("وين فما متحف").includes("culture"));
  assert.ok(classifyCategories("نحب مقلوب و شاباتي").includes("fast_food"));

  const corpus = JSON.parse(
    readFileSync(new URL("../services/chatbot/understanding/semantic/corpus/semanticIntentCorpus.json", import.meta.url), "utf8")
  );
  const enPhrases = Object.values(corpus)
    .flat()
    .filter((s) => /^[a-z0-9\s]+$/i.test(s) && !/\b(je|tu|nous|vous|est|avec|pour|bonjour|salut|win|nheb|fama|chnowa|3aychek|aslema|besslema|wa9tech|9adech)\b/i.test(s));
  assert.ok(enPhrases.length >= 65, `Corpus EN attendu >= 65, trouve ${enPhrases.length}`);
});
