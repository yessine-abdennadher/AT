import test from "node:test";
import assert from "node:assert/strict";
import { sanitizePublicActivityDates } from "../services/activity.service.js";

test("public activity power reports expose aggregates without voter identities", () => {
  const userId = "507f1f77bcf86cd799439011";
  const activity = sanitizePublicActivityDates({
    powerReports: {
      yesVotes: 4,
      noVotes: 2,
      lastReportAt: "2026-11-22T10:00:00.000Z",
      lastReportStatus: "light_on",
      reports: [{ user: userId, hasPower: true }],
    },
  });

  assert.deepEqual(activity.powerReports, {
    yesVotes: 4,
    noVotes: 2,
    lastReportAt: "2026-11-22T10:00:00.000Z",
    lastReportStatus: "light_on",
  });
  assert.equal(JSON.stringify(activity).includes(userId), false);
});
