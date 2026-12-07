import test from "node:test";
import assert from "node:assert/strict";
import { detectLanguage, normalizeChatText } from "../services/chatbot/understanding/normalization/chatTextNormalizer.service.js";
import { classifyTimeUrgency } from "../services/chatbot/understanding/classification/chatTimeUrgencyClassifier.service.js";
import { classifyDetailIntent, classifyDialogueAct } from "../services/chatbot/understanding/classification/chatDialogueActClassifier.service.js";
import { classifyCategories } from "../services/chatbot/understanding/classification/chatActivityCategoryClassifier.service.js";
import { interpolate } from "../services/chatbot/responses/resolution/variableInterpolator.service.js";

test("E1 - Detection langue sans faux positif wine + code-switching + protection Levenshtein", () => {
  assert.equal(detectLanguage("wine bar in Tunis"), "en");
  assert.equal(detectLanguage("Je veux une 9ahwa calme à Sfax"), "fr");
  assert.equal(detectLanguage("Win fama 9ahwa fi Sfax ?"), "derja");

  for (const enWord of ["safe", "late", "date", "pool", "bar"]) {
    const out = normalizeChatText(`looking for a ${enWord} place`);
    assert.equal(out.detectedLanguage, "en");
    assert.ok(out.normalizedText.includes(enWord), `Le mot EN '${enWord}' ne doit pas etre corrompu: ${out.normalizedText}`);
  }
});

test("E2 - Normalisation Aradarja", () => {
  const out = normalizeChatText("نحب قهوة ما تغلاش");
  assert.equal(out.detectedLanguage, "ar");
  assert.equal(out.isAradarja, true);
  assert.ok(out.appliedCorrections.some((c) => c.type.startsWith("aradarja_")));
});

test("E3 - Classifieurs 4 langues", () => {
  assert.equal(classifyTimeUrgency("tawa"), "now");
  assert.equal(classifyTimeUrgency("el lila"), "tonight");
  assert.equal(classifyTimeUrgency("ghodwa"), "tomorrow");
  assert.equal(classifyTimeUrgency("توا"), "now");
  assert.equal(classifyTimeUrgency("الليلة"), "tonight");
  assert.equal(classifyTimeUrgency("saturday"), "weekend");

  assert.equal(classifyDialogueAct({ text: "ey" }), "AFFIRMATION");
  assert.equal(classifyDialogueAct({ text: "نعم" }), "AFFIRMATION");
  assert.equal(classifyDialogueAct({ text: "yes" }), "AFFIRMATION");
  assert.equal(classifyDialogueAct({ text: "la2" }), "REFUSAL");
  assert.equal(classifyDialogueAct({ text: "لا" }), "REFUSAL");
  assert.equal(classifyDialogueAct({ text: "start over" }), "RESET");
  assert.equal(classifyDetailIntent("what is tfarhida"), "HELP_GENERAL");
  assert.equal(classifyDetailIntent("9aren"), "COMPARE_ACTIVITIES");

  assert.ok(classifyCategories("mlewi w chapati").includes("fast_food"));
  assert.ok(classifyCategories("حمام و سبا").includes("bien-etre"));
});

test("E4 - Pluriels ICU 4 langues (1, 2, 3, 11)", () => {
  const frTpl = "{count, plural, one {1 lieu} other {# lieux}}";
  assert.equal(interpolate(frTpl, { count: 1 }, "fr"), "1 lieu");
  assert.equal(interpolate(frTpl, { count: 3 }, "fr"), "3 lieux");

  const enTpl = "{count, plural, one {1 place} other {# places}}";
  assert.equal(interpolate(enTpl, { count: 1 }, "en"), "1 place");
  assert.equal(interpolate(enTpl, { count: 3 }, "en"), "3 places");

  const arTpl = "{count, plural, one {مكان واحد} two {مكانين} few {# أماكن} other {# مكان}}";
  assert.equal(interpolate(arTpl, { count: 1 }, "ar"), "مكان واحد");
  assert.equal(interpolate(arTpl, { count: 2 }, "ar"), "مكانين");
  assert.equal(interpolate(arTpl, { count: 3 }, "ar"), "3 أماكن");
  assert.equal(interpolate(arTpl, { count: 11 }, "ar"), "11 مكان");
});
