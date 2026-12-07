import test from "node:test";
import assert from "node:assert/strict";
import { isOpenNow } from "../services/chatbot/capabilities/recommendations/activityRanker.service.js";
import { buildActivityQuery } from "../services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js";
import { findWithRelaxation } from "../services/chatbot/capabilities/recommendations/fallbackRelaxation.service.js";

test("D1 - Timezone Africa/Tunis dans isOpenNow (jour et nocturne 20:00-02:00)", () => {
  // 22:30 UTC = 23:30 Africa/Tunis -> 08:00-23:00 ferme
  assert.equal(isOpenNow({ openingTime: "08:00", closingTime: "23:00" }, new Date("2026-12-07T22:30:00.000Z")), false);
  // 23:30 UTC = 00:30 Africa/Tunis -> 20:00-02:00 ouvert
  assert.equal(isOpenNow({ openingTime: "20:00", closingTime: "02:00" }, new Date("2026-12-07T23:30:00.000Z")), true);
});

test("D2 - hasEvent et hasPromo filtrent dates expirees", () => {
  const qEvent = JSON.stringify(buildActivityQuery({ hasEvent: true }));
  assert.ok(qEvent.includes("endDate"));
  assert.ok(qEvent.includes("$gte"));

  const qPromo = JSON.stringify(buildActivityQuery({ hasPromo: true }));
  assert.ok(qPromo.includes("promotion.isExpired"));
  assert.ok(qPromo.includes("promotion.validUntilDate"));
});

test("D3 - Proximite GPS sur > 50 activites (48e activite a 400m remonte en tete)", async () => {
  const userCoords = { latitude: 34.7406, longitude: 10.7603 };
  const farItems = Array.from({ length: 47 }, (_, i) => ({
    _id: `far-${i}`,
    name: `Loin ${i}`,
    category: "cafe",
    city: "Sfax",
    rating: 4.9,
    coordinates: { latitude: 34.9, longitude: 10.9 },
  }));
  const closeItem = {
    _id: "close-48",
    name: "Tout Près",
    category: "cafe",
    city: "Sfax",
    rating: 4.2,
    coordinates: { latitude: 34.743, longitude: 10.762 }, // ~350m
  };
  const all = [...farItems, closeItem];
  const repo = { find: async () => all };

  const { activities } = await findWithRelaxation({
    repository: repo,
    constraints: { nearMe: true, categories: ["cafe"] },
    limit: 5,
    userCoords,
  });
  assert.equal(activities[0]._id, "close-48");
});

test("D4 - Criteres metier Activity.js et exclusions", () => {
  const q = buildActivityQuery({
    amenities: ["wifi", "parking", "calme", "power_backup", "sports_broadcast", "kids_area", "smoke_free"],
    excluded: { categories: ["cafe"] },
  });
  const s = JSON.stringify(q);
  assert.ok(s.includes("wifiQuality"));
  assert.ok(s.includes("parkingAccess"));
  assert.ok(s.includes("noiseLevel"));
  assert.ok(s.includes("powerBackupMode"));
  assert.ok(s.includes("sportsBroadcast"));
  assert.ok(s.includes("kidsArea"));
  assert.ok(s.includes("smokeFree"));
  assert.ok(s.includes("$not"));
});
