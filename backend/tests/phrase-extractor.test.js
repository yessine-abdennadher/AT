import test from "node:test";
import assert from "node:assert/strict";
import {
  anonymizeText,
  analyzeSessionsForTrainingPhrases,
} from "../services/chatbot/analytics/phraseExtractor.service.js";

test("anonymizeText masks emails, phone numbers, and URLs", () => {
  const input =
    "Contacte moi sur test.user@gmail.com ou +216 22 345 678 et voir https://example.com/promo";
  const output = anonymizeText(input);
  assert.equal(output.includes("test.user@gmail.com"), false);
  assert.equal(output.includes("22 345 678"), false);
  assert.equal(output.includes("https://example.com/promo"), false);
  assert.match(output, /\[EMAIL\]/);
  assert.match(output, /\[PHONE\]/);
  assert.match(output, /\[URL\]/);
});

test("analyzeSessionsForTrainingPhrases detects hard cases and deduplicates phrases", () => {
  const t0 = new Date("2026-12-01T18:00:00Z");
  const t1 = new Date("2026-12-01T18:00:10Z");
  const sessions = [
    {
      messages: [
        { sender: "user", text: "nheb 9ahwa calme fi sfax", createdAt: t0 },
        {
          sender: "bot",
          text: "Aucun résultat.",
          metadata: { intent: "search_activity", recommendations: [], confidence: 0.45 },
        },
        { sender: "user", text: "nheb 9ahwa calme fi sfax!", createdAt: t1 },
        {
          sender: "bot",
          text: "Voici des propositions.",
          metadata: {
            recommendations: [{ id: "1" }],
            trace: {
              understanding: {
                source: "llm",
                intent: "DISCOVER_ACTIVITIES",
                confidence: 0.85,
                usedMiniLm: true,
                miniLmScore: 0.58,
                usedLlm: true,
                llmModel: "groq-llama-3.3",
                llmIntent: "DISCOVER_ACTIVITIES",
              },
            },
          },
        },
      ],
    },
  ];

  const result = analyzeSessionsForTrainingPhrases(sessions, { limit: 10 });
  assert.equal(result.summary.sessionsScanned, 1);
  assert.equal(result.summary.totalUserMessages, 2);
  assert.equal(result.summary.uniquePhrasesReturned, 1);
  assert.equal(result.summary.usedGroqCount, 1);
  assert.equal(result.summary.usedMiniLmCount, 1);
  assert.equal(result.phrases[0].count, 2);
  assert.equal(result.phrases[0].sourceLayer, "llm");
  assert.equal(result.phrases[0].pipelineTrace.usedGroq, true);
  assert.equal(result.phrases[0].pipelineTrace.llmModel, "groq-llama-3.3");
  assert.equal(result.phrases[0].hardCaseReasons.includes("no_results"), true);
  assert.equal(result.phrases[0].hardCaseReasons.includes("low_confidence"), true);
  assert.equal(result.phrases[0].hardCaseReasons.includes("short_reformulation"), true);
});
