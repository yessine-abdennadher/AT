import test from "node:test";
import assert from "node:assert/strict";
import { isOpenNow } from "../services/chatbot/capabilities/recommendations/activityRanker.service.js";
import { validateChatResponseDto } from "../services/chatbot/responses/validation/chatResponseDtoValidator.service.js";
import { hallucinationGuard } from "../services/chatbot/guards/hallucinationGuard.service.js";
import { privacyLeakGuard } from "../services/chatbot/guards/privacyLeakGuard.service.js";
import { createChatHistoryController } from "../controllers/chatbot/chatHistory.controller.js";
import { createChatFeedbackController } from "../controllers/chatbot/chatFeedback.controller.js";
import { createChatSessionController } from "../controllers/chatbot/chatSession.controller.js";

test("Prod P0 - isOpenNow utilise le fuseau Africa/Tunis (UTC+1)", () => {
  // 20:30 UTC == 21:30 Africa/Tunis (UTC+1) -> ouvert entre 09:00 et 22:00
  const utcEvening = new Date("2026-12-07T20:30:00.000Z");
  assert.equal(isOpenNow({ openingTime: "09:00", closingTime: "22:00" }, utcEvening), true);
  // 21:30 UTC == 22:30 Africa/Tunis (UTC+1) -> ferme apres 22:00
  const utcLate = new Date("2026-12-07T21:30:00.000Z");
  assert.equal(isOpenNow({ openingTime: "09:00", closingTime: "22:00" }, utcLate), false);
});

test("Prod P0 - validateChatResponseDto tronque proprement a <= 2500 caracteres", () => {
  const longText = Array.from({ length: 220 }, (_, i) => `Phrase numero ${i + 1} sur un lieu recommande.`).join(" ");
  const dto = validateChatResponseDto({ text: longText, metadata: { lang: "fr" } });
  assert.ok(dto.text.length <= 2500);
  assert.ok(dto.text.endsWith("."), `Doit couper proprement sur une fin de phrase: ${dto.text.slice(-30)}`);
});

test("Prod P2 - Guards localises (FR / EN / AR / Derja)", () => {
  const arPhone = hallucinationGuard("اتصل على 99887766 الآن", [], "ar");
  assert.equal(arPhone.flagged, true);
  assert.ok(arPhone.text.includes("[الرقم غير متوفر]"));

  const djPriv = privacyLeakGuard("email: test@example.com", "derja");
  assert.equal(djPriv.flagged, true);
  assert.ok(djPriv.text.includes("[email ma5fi]"));

  const enPriv = privacyLeakGuard("password=secret123", "en");
  assert.equal(enPriv.flagged, true);
  assert.ok(enPriv.text.includes("[redacted data]"));
});

test("Prod P0 - Ownership session.userId applique sur session, history et feedback", async () => {
  const sessionId = "44444444-4444-4444-8444-444444444444";
  const token = "a".repeat(43);
  const ownedSession = { sessionId, userId: "owner-1", messages: [{ _id: "m1", text: "hi" }] };
  const sessionStore = { getChatSession: async () => ownedSession };

  const makeRes = () => {
    const out = { statusCode: 200, body: null };
    return {
      status(code) { out.statusCode = code; return this; },
      json(payload) { out.body = payload; return out; },
      _out: out,
    };
  };

  const histCtrl = createChatHistoryController({ sessionStore });
  const r1 = makeRes();
  await histCtrl.getHistory({ params: { sessionId }, headers: { "x-chat-session-token": token }, user: { id: "other-2" } }, r1, () => {});
  assert.equal(r1._out.statusCode, 404);

  const fbCtrl = createChatFeedbackController({ sessionStore });
  const r2 = makeRes();
  await fbCtrl.submitFeedback({ body: { sessionId, messageId: "m1", rating: "up" }, headers: { "x-chat-session-token": token }, user: { id: "other-2" } }, r2, () => {});
  assert.equal(r2._out.statusCode, 404);

  const sessCtrl = createChatSessionController({ sessionStore });
  const r3 = makeRes();
  await sessCtrl.getOrCreateSession({ body: { sessionId }, headers: { "x-chat-session-token": token }, user: { id: "other-2" } }, r3, () => {});
  assert.equal(r3._out.statusCode, 404);
});
