import test from "node:test";
import assert from "node:assert/strict";
import { deepMergeConstraints } from "../services/chatbot/memory/conversation/chatConstraintMerger.service.js";
import { createInitialState } from "../services/chatbot/memory/conversation/chatWorkflowStateSchema.service.js";
import { projectMemoryFrame } from "../services/chatbot/memory/conversation/chatMemoryFrameProjector.service.js";
import { rememberShownActivities } from "../services/chatbot/memory/recommendations/chatShownActivitiesMemory.service.js";
import { resolvePendingQuestion } from "../services/chatbot/understanding/arbiter/policies/pendingQuestionResolution.policy.js";
import { createChatMainGateway } from "../services/chatbot/conversations/chatMainGateway.service.js";
import {
  loadUserPreferenceProfile,
  invalidateUserPreferenceProfile,
} from "../services/chatbot/capabilities/personalization/userPreferenceProfile.service.js";

test("Mem1 - deepMergeConstraints conserve districtSlug/sportType/dishQuery/hasLoyalty et gere topic shift", () => {
  const s1 = deepMergeConstraints(null, {
    city: "Sfax",
    categories: ["sport"],
    sportType: "padel",
    districtSlug: "gremda",
    hasLoyalty: true,
  });
  assert.equal(s1.sportType, "padel");
  assert.equal(s1.districtSlug, "gremda");
  assert.equal(s1.hasLoyalty, true);

  const s2 = deepMergeConstraints(s1, { amenities: ["parking"] });
  assert.equal(s2.sportType, "padel");
  assert.equal(s2.districtSlug, "gremda");
  assert.equal(s2.hasLoyalty, true);

  // Topic shift vers restaurant avec plat
  const s3 = deepMergeConstraints({ ...s2, hasPromo: true }, { categories: ["restaurant"], dishQuery: "couscous" });
  assert.equal(s3.category, "restaurant");
  assert.equal(s3.dishQuery, "couscous");
  assert.equal(s3.hasPromo, false);
  assert.equal(s3.sportType, null);
  assert.equal(s3.hasLoyalty, false);
});

test("Mem2 - Budget high efface maxBudget, seuil low a 35 DT, cityChanged Sfax et remplacement quartier", () => {
  const low = deepMergeConstraints(null, { city: "Tunis", neighborhood: "La Marsa", neighborhoods: ["La Marsa"], maxBudget: 20 });
  const high = deepMergeConstraints(low, { budgetLevel: "high" });
  assert.equal(high.maxBudget, null);
  assert.equal(high.budgetLevel, "high");

  const lowLevel = deepMergeConstraints(null, { budgetLevel: "low" });
  assert.equal(lowLevel.budgetMax, 35);

  const toSfax = deepMergeConstraints(low, { city: "Sfax" });
  assert.equal(toSfax.city, "Sfax");
  assert.equal(toSfax.neighborhood, null);
  assert.deepEqual(toSfax.neighborhoods, []);

  const q1 = deepMergeConstraints(null, { city: "Sfax", neighborhood: "Gremda", neighborhoods: ["Gremda"] });
  const q2 = deepMergeConstraints(q1, { neighborhood: "Chihia", neighborhoods: ["Chihia"] });
  assert.equal(q2.neighborhood, "Chihia");
  assert.deepEqual(q2.neighborhoods, ["Chihia"]);
});

test("Mem3 - pendingQuestion TTL 2 tours + resolution zone et budgetLevel via maxBudget", () => {
  const baseState = createInitialState();
  const activeState = {
    ...baseState,
    history: [{}, {}],
    pendingQuestion: { field: "zone", turnIssued: 1 },
  };
  const activeFrame = projectMemoryFrame(activeState);
  assert.equal(activeFrame.pendingQuestion?.field, "zone");

  const zonePatch = resolvePendingQuestion({
    memory: activeFrame,
    classification: { constraints: { neighborhood: "Gremda" } },
    normalized: { detectedNeighborhoods: ["Gremda"] },
  });
  assert.equal(zonePatch?.intent, "REFINE_CRITERIA");
  assert.equal(zonePatch?.constraints?.neighborhood, "Gremda");

  const budgetPatch = resolvePendingQuestion({
    memory: { pendingQuestion: { field: "budgetLevel", turnIssued: 1 } },
    classification: { constraints: { maxBudget: 25 } },
    normalized: {},
  });
  assert.equal(budgetPatch?.intent, "REFINE_CRITERIA");

  const expiredState = {
    ...baseState,
    history: [{}, {}, {}, {}],
    pendingQuestion: { field: "zone", turnIssued: 1 },
  };
  const expiredFrame = projectMemoryFrame(expiredState);
  assert.equal(expiredFrame.pendingQuestion, null);
});

test("Mem4 - activeCity transmis au LLM et unification rememberShownActivities", async () => {
  let seenContext = null;
  const gateway = createChatMainGateway({
    repository: { find: async () => [] },
    stateStore: {
      get: async () => ({
        ...createInitialState(),
        activeConstraints: { ...createInitialState().activeConstraints, city: "Sousse" },
      }),
      set: async () => {},
    },
    llmIntentClassifier: async ({ context }) => {
      seenContext = context;
      return { intent: "UNKNOWN", confidence: 0.2 };
    },
  });

  await gateway.handleTurn({
    sessionId: "mem-llm-city",
    text: "blablabla xyz inconnu",
    userContext: { lang: "fr" },
  });
  assert.equal(seenContext?.activeCity, "Sousse");

  const st = rememberShownActivities(createInitialState(), [{ _id: "a1", name: "Café 1" }]);
  assert.deepEqual(st.lastResultIds, ["a1"]);
  assert.deepEqual(st.lastResults, [{ id: "a1", name: "Café 1" }]);
  const frame = projectMemoryFrame({ ...st, plan: { status: "in_progress" } });
  assert.equal(frame.planStatus, "in_progress");
  assert.equal(frame.lastResults[0].name, "Café 1");
});

test("Mem5 - invalidateUserPreferenceProfile force le rechargement du profil", async () => {
  let calls = 0;
  const repo = {
    isConnected: () => true,
    findUserFavorites: async () => {
      calls += 1;
      return { city: "Sfax", favorites: [{ _id: "f1", category: "cafe", city: "Sfax" }] };
    },
  };
  await loadUserPreferenceProfile("u-cache-1", { repository: repo });
  await loadUserPreferenceProfile("u-cache-1", { repository: repo });
  assert.equal(calls, 1);

  invalidateUserPreferenceProfile("u-cache-1");
  await loadUserPreferenceProfile("u-cache-1", { repository: repo });
  assert.equal(calls, 2);
});
