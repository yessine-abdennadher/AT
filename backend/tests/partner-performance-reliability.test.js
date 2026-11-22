import test from "node:test";
import assert from "node:assert/strict";
import { computePartnerStats } from "../services/activity-partner.service.js";
import { recordInteraction } from "../services/activity-interaction.service.js";
import { recalculate30DayActivityStats } from "../services/activity-stats-aggregator.service.js";
import { Activity } from "../models/Activity.js";
import { ActivityInteraction } from "../models/ActivityInteraction.js";
import { SystemSetting } from "../models/SystemSetting.js";

test("Fiabilité 30j vs All-Time : 0 récent avec historique ancien reste strictement à 0", () => {
  const activities = [
    {
      analytics: {
        viewsCount: 150,
        viewsCount30d: 0,
        whatsappClicks: 30,
        whatsappClicks30d: 0,
        phoneClicks: 12,
        phoneClicks30d: 0,
        mapsClicks: 20,
        mapsClicks30d: 0,
      },
    },
  ];

  const get30d = (field30d, fieldAll) =>
    activities.reduce((acc, a) => {
      if (typeof a.analytics?.[field30d] === "number") return acc + a.analytics[field30d];
      return acc + (typeof a.analytics?.[fieldAll] === "number" ? a.analytics[fieldAll] : 0);
    }, 0);

  const getAllTime = (fieldAll) =>
    activities.reduce(
      (acc, a) => acc + (typeof a.analytics?.[fieldAll] === "number" ? a.analytics[fieldAll] : 0),
      0
    );

  assert.equal(get30d("viewsCount30d", "viewsCount"), 0);
  assert.equal(get30d("whatsappClicks30d", "whatsappClicks"), 0);
  assert.equal(get30d("phoneClicks30d", "phoneClicks"), 0);
  assert.equal(get30d("mapsClicks30d", "mapsClicks"), 0);

  assert.equal(getAllTime("viewsCount"), 150);
  assert.equal(getAllTime("whatsappClicks"), 30);
  assert.equal(getAllTime("phoneClicks"), 12);
  assert.equal(getAllTime("mapsClicks"), 20);
});

test("Note moyenne partenaire : 0 avis retourne strictement 0 (jamais 4.5 ou 5.0)", () => {
  const emptyStats = computePartnerStats([]);
  assert.equal(emptyStats.totalReviews, 0);
  assert.equal(emptyStats.averageRating, 0);

  const zeroReviewVenueStats = computePartnerStats([
    { isApproved: true, rating: 0, reviewsCount: 0 },
    { isApproved: false, rating: 0, reviewsCount: 0 },
  ]);
  assert.equal(zeroReviewVenueStats.total, 2);
  assert.equal(zeroReviewVenueStats.approved, 1);
  assert.equal(zeroReviewVenueStats.pending, 1);
  assert.equal(zeroReviewVenueStats.totalReviews, 0);
  assert.equal(zeroReviewVenueStats.averageRating, 0);
});

test("Note moyenne partenaire : calcul pondéré exact sur plusieurs activités", () => {
  // Cas 1 : 10 avis à 4.2 + 0 avis à 0 => moyenne = 4.2
  const stats1 = computePartnerStats([
    { isApproved: true, rating: 4.2, reviewsCount: 10 },
    { isApproved: true, rating: 0, reviewsCount: 0 },
  ]);
  assert.equal(stats1.totalReviews, 10);
  assert.equal(stats1.averageRating, 4.2);

  // Cas 2 : (4 * 5.0 + 1 * 2.5) / 5 = 22.5 / 5 = 4.5
  const stats2 = computePartnerStats([
    { isApproved: true, rating: 5.0, reviewsCount: 4 },
    { isApproved: true, rating: 2.5, reviewsCount: 1 },
  ]);
  assert.equal(stats2.totalReviews, 5);
  assert.equal(stats2.averageRating, 4.5);
});

test("Exclusion d'auto-interaction du propriétaire : aucun compteur incrémenté", async (t) => {
  const ownerId = "partner-owner-123";
  let createdCount = 0;
  let updatedCount = 0;

  t.mock.method(Activity, "findById", () => ({
    select: () => ({
      lean: async () => ({ _id: "act-1", createdBy: ownerId }),
    }),
  }));
  t.mock.method(ActivityInteraction, "create", async () => {
    createdCount++;
  });
  t.mock.method(Activity, "findByIdAndUpdate", async () => {
    updatedCount++;
  });

  const res = await recordInteraction({
    activityId: "act-1",
    eventType: "whatsapp_click",
    userId: ownerId,
  });

  assert.deepEqual(res, { recorded: false, reason: "owner_self_interaction" });
  assert.equal(createdCount, 0);
  assert.equal(updatedCount, 0);
});

test("Tracking & Cooldown : un visiteur distinct est enregistré (all-time + 30d), le spam est bloqué", async (t) => {
  const ownerId = "partner-owner-123";
  const visitorId = "visitor-user-456";
  let findOneCalls = 0;
  let recordedUpdates = [];

  t.mock.method(Activity, "findById", () => ({
    select: () => ({
      lean: async () => ({ _id: "act-1", createdBy: ownerId }),
    }),
  }));

  t.mock.method(ActivityInteraction, "findOne", () => ({
    lean: async () => {
      findOneCalls++;
      return findOneCalls === 1 ? null : { _id: "existing-interaction" };
    },
  }));

  t.mock.method(ActivityInteraction, "create", async (doc) => doc);
  t.mock.method(Activity, "findByIdAndUpdate", async (_id, update) => {
    recordedUpdates.push(update);
  });

  const firstClick = await recordInteraction({
    activityId: "act-1",
    eventType: "phone_click",
    userId: visitorId,
  });
  assert.deepEqual(firstClick, { recorded: true, type: "phone_click" });
  assert.equal(recordedUpdates.length, 1);
  assert.deepEqual(recordedUpdates[0], {
    $inc: {
      "analytics.phoneClicks": 1,
      "analytics.phoneClicks30d": 1,
    },
  });

  const spamClick = await recordInteraction({
    activityId: "act-1",
    eventType: "phone_click",
    userId: visitorId,
  });
  assert.deepEqual(spamClick, { recorded: false, reason: "cooldown_active" });
  assert.equal(recordedUpdates.length, 1);
});

test("Agrégation 30 jours (recalculate30DayActivityStats) : inclut les 4 types et remet à 0 les fiches inactives", async (t) => {
  let capturedMatch = null;
  let capturedBulkOps = null;

  t.mock.method(ActivityInteraction, "aggregate", async (pipeline) => {
    capturedMatch = pipeline[0].$match;
    return [
      { _id: { activityId: "act-active", type: "view" }, count: 42 },
      { _id: { activityId: "act-active", type: "whatsapp_click" }, count: 9 },
      { _id: { activityId: "act-active", type: "phone_click" }, count: 4 },
      { _id: { activityId: "act-active", type: "maps_click" }, count: 7 },
    ];
  });

  t.mock.method(Activity, "bulkWrite", async (ops) => {
    capturedBulkOps = ops;
    return { ok: 1 };
  });

  t.mock.method(SystemSetting, "findOneAndUpdate", async () => ({}));

  const result = await recalculate30DayActivityStats();

  assert.equal(result.success, true);
  assert.equal(result.processedActivities, 1);
  assert.deepEqual(capturedMatch.type.$in, ["view", "whatsapp_click", "phone_click", "maps_click"]);

  assert.equal(capturedBulkOps.length, 2);
  assert.deepEqual(capturedBulkOps[0].updateOne.update.$set, {
    "analytics.viewsCount30d": 42,
    "analytics.whatsappClicks30d": 9,
    "analytics.phoneClicks30d": 4,
    "analytics.mapsClicks30d": 7,
  });
  assert.deepEqual(capturedBulkOps[1].updateMany.update.$set, {
    "analytics.viewsCount30d": 0,
    "analytics.whatsappClicks30d": 0,
    "analytics.phoneClicks30d": 0,
    "analytics.mapsClicks30d": 0,
  });
});
