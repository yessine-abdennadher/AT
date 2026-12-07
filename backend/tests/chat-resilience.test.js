import test from "node:test";
import assert from "node:assert/strict";
import { createChatMainGateway } from "../services/chatbot/conversations/chatMainGateway.service.js";
import { classifyIntentWithLlm } from "../services/chatbot/understanding/llm/chatLlmIntentClassifier.service.js";
import { sanitizeClassifiedPayload } from "../services/chatbot/understanding/llm/validators/llmIntentOutput.validator.js";
import { createMongoActivityRepository } from "../services/chatbot/capabilities/recommendations/activityRepository.mongo.js";

test("F1 - Concurrence withTurnLock serialise deux appels simultanes sur la meme session", async () => {
  let stateMem = null;
  const order = [];
  const gateway = createChatMainGateway({
    repository: {
      find: async () => [{ _id: "1", name: "Café Test", category: "cafe", city: "Sfax" }],
    },
    stateStore: {
      get: async () => stateMem,
      set: async (_sid, next) => {
        order.push(next.history.length);
        stateMem = next;
      },
    },
    llmIntentClassifier: async () => null,
  });

  await Promise.all([
    gateway.handleTurn({ sessionId: "lock-sess", text: "Café à Sfax", userContext: { lang: "fr" } }),
    gateway.handleTurn({ sessionId: "lock-sess", text: "Avec wifi", userContext: { lang: "fr" } }),
  ]);

  assert.deepEqual(order, [1, 2]);
  assert.equal(stateMem.history.length, 2);
});

test("F2 - LLM fallback Gemini -> Groq, Circuit Breaker et JSON malforme", async () => {
  let geminiCalls = 0;
  let groqCalls = 0;
  const fetchMock = async (url) => {
    if (url.includes("generativelanguage.googleapis.com")) {
      geminiCalls += 1;
      throw new Error("timeout");
    }
    groqCalls += 1;
    return {
      ok: true,
      json: async () => ({
        choices: [{ message: { content: JSON.stringify({ intent: "DISCOVER_ACTIVITIES", confidence: 0.85, city: "Tunis", category: "cafe" }) } }],
      }),
    };
  };

  const res = await classifyIntentWithLlm({
    text: "blassa behya lyoum",
    env: { GEMINI_API_KEY: "g-key", GROQ_API_KEY: "q-key" },
    fetchImpl: fetchMock,
  });
  assert.equal(geminiCalls, 1);
  assert.equal(groqCalls, 1);
  assert.equal(res.intent, "DISCOVER_ACTIVITIES");

  assert.equal(sanitizeClassifiedPayload(null, new Set(["DISCOVER_ACTIVITIES"])), null);
  const clamped = sanitizeClassifiedPayload({ intent: "FORBIDDEN_INTENT" }, new Set(["DISCOVER_ACTIVITIES"]));
  assert.equal(clamped.intent, "UNKNOWN");
});

test("F3 - Mongo deconnecte retourne [] sans buffering ni erreur", async () => {
  const repo = createMongoActivityRepository();
  const rows = await repo.find({}, 10);
  assert.deepEqual(rows, []);
});

test("F4 - Politique 3 zones (Zone Orange pivot vs Zone Rouge OUT_OF_SCOPE)", async () => {
  const gateway = createChatMainGateway({
    repository: { find: async () => [{ _id: "1", name: "Café Étude", category: "cafe", city: "Tunis" }] },
    stateStore: { get: async () => null, set: async () => {} },
    llmIntentClassifier: async () => null,
  });

  const orange = await gateway.handleTurn({ sessionId: "z-1", text: "Il fait trop chaud aujourd'hui", userContext: { lang: "fr" } });
  assert.notEqual(orange.metadata.intentKey, "OUT_OF_SCOPE");

  const red = await gateway.handleTurn({ sessionId: "z-2", text: "Écris-moi un script Python", userContext: { lang: "fr" } });
  assert.equal(red.metadata.intentKey, "OUT_OF_SCOPE");
});
