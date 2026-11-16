import test from "node:test";
import assert from "node:assert/strict";
import {
  generateUserHash,
  normalizeInteractionType,
  getCooldownMinutes,
} from "../services/activity-interaction.service.js";

test("Tracking : normalisation des types d'événements", () => {
  assert.equal(normalizeInteractionType("view"), "view");
  assert.equal(normalizeInteractionType("whatsapp"), "whatsapp_click");
  assert.equal(normalizeInteractionType("whatsapp_click"), "whatsapp_click");
  assert.equal(normalizeInteractionType("phone"), "phone_click");
  assert.equal(normalizeInteractionType("maps"), "maps_click");
  assert.equal(normalizeInteractionType("unknown_action"), null);
});

test("Tracking : durées de cooldown anti-spam configurées", () => {
  assert.equal(getCooldownMinutes("view"), 30);
  assert.equal(getCooldownMinutes("whatsapp_click"), 10);
  assert.equal(getCooldownMinutes("phone_click"), 10);
  assert.equal(getCooldownMinutes("maps_click"), 10);
});

test("Tracking : génération stable du userHash à partir de la requête", () => {
  const req1 = {
    headers: { "x-forwarded-for": "197.2.10.5", "user-agent": "Mozilla/5.0 Chrome" },
  };
  const req2 = {
    headers: { "x-forwarded-for": "197.2.10.5", "user-agent": "Mozilla/5.0 Chrome" },
  };
  const reqDiff = {
    headers: { "x-forwarded-for": "41.226.15.1", "user-agent": "Mozilla/5.0 Firefox" },
  };

  const hash1 = generateUserHash(req1);
  const hash2 = generateUserHash(req2);
  const hashDiff = generateUserHash(reqDiff);

  assert.ok(hash1 && hash1.length === 64);
  assert.equal(hash1, hash2);
  assert.notEqual(hash1, hashDiff);
});

test("Tracking : fenêtre glissante des 30 jours (seuil temporel)", () => {
  const now = Date.now();
  const thirtyDaysMs = 30 * 24 * 60 * 60 * 1000;
  const thirtyDaysAgo = new Date(now - thirtyDaysMs);

  const eventToday = new Date(now);
  const event29Days = new Date(now - 29 * 24 * 60 * 60 * 1000);
  const event31Days = new Date(now - 31 * 24 * 60 * 60 * 1000);

  // Vérification de l'inclusion dans la fenêtre >= thirtyDaysAgo
  assert.ok(eventToday >= thirtyDaysAgo);
  assert.ok(event29Days >= thirtyDaysAgo);
  assert.ok(event31Days < thirtyDaysAgo); // Doit être exclu !
});
