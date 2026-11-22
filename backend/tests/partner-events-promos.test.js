import assert from "node:assert/strict";
import mongoose from "mongoose";
import { Activity } from "../models/Activity.js";
import { User } from "../models/User.js";
import {
  resolveEventDates,
  resolvePromoValidUntilDate,
  addActivityEvent,
  updateActivityEvent,
  deleteActivityEvent,
  updateActivityPromotion,
  deleteActivityPromotion,
} from "../services/activity-partner.service.js";
import { sanitizePublicActivityDates } from "../services/activity.service.js";

const MONGO_URI = process.env.MONGODB_URI || "mongodb://localhost:27017/activitytn_db";

async function runTests() {
  console.log("🧪 Lancement des tests automatisés Événements & Promotions Partenaires...");

  await mongoose.connect(MONGO_URI);

  const cleanupIds = { users: [], activities: [] };

  try {
    // ── 1. Test des calculs de dates automatiques ──
    console.log("  [1/7] Test helpers de dates resolveEventDates & resolvePromoValidUntilDate...");
    const eventDates1 = resolveEventDates("2026-12-31", "21:30");
    assert.equal(eventDates1.startDate.getFullYear(), 2026);
    assert.equal(eventDates1.startDate.getMonth(), 11);
    assert.equal(eventDates1.startDate.getDate(), 31);
    assert.equal(eventDates1.startDate.getHours(), 21);
    assert.equal(eventDates1.startDate.getMinutes(), 30);
    // End date doit être 6h après
    assert.equal(eventDates1.endDate.getTime(), eventDates1.startDate.getTime() + 6 * 3600 * 1000);

    const promoDate = resolvePromoValidUntilDate("Ce week-end");
    assert.ok(promoDate instanceof Date);
    assert.equal(promoDate.getHours(), 23);
    assert.equal(promoDate.getMinutes(), 59);
    console.log("    ✅ Helpers de dates validés avec précision");

    // ── Fixtures Partenaire ──
    const partner = await User.create({
      name: "Test Partner Events",
      email: `partner_evt_${Date.now()}@test.com`,
      password: "Password123456!",
      role: "partner",
      partnerTier: "pro",
      establishmentName: "Café des Artistes",
    });
    cleanupIds.users.push(partner._id);

    const otherUser = await User.create({
      name: "Other User",
      email: `other_${Date.now()}@test.com`,
      password: "Password123456!",
      role: "partner",
      partnerTier: "pro",
      establishmentName: "Autre Café",
    });
    cleanupIds.users.push(otherUser._id);

    const activity = await Activity.create({
      name: "Café des Artistes",
      city: "Tunis",
      category: "food",
      type: "cafe",
      description: "Description de test Café des Artistes",
      price: 15,
      imageUrl: "https://example.com/test.jpg",
      locationName: "La Marsa",
      createdBy: partner._id,
      isApproved: true,
      events: [],
      promotion: { isPromo: false },
    });
    cleanupIds.activities.push(activity._id);

    // ── 2. Test Ajout d'un événement avec startDate / endDate calculés ──
    console.log("  [2/7] Test ajout d'un événement live (addActivityEvent)...");
    const updatedWithEvt = await addActivityEvent(activity._id, partner._id, {
      title: "Concert Acoustique Live",
      date: "2026-12-15",
      time: "20:00",
      category: "music",
      price: 25,
      description: "Superbe soirée acoustique",
    });

    assert.equal(updatedWithEvt.events.length, 1);
    const addedEvt = updatedWithEvt.events[0];
    assert.equal(addedEvt.title, "Concert Acoustique Live");
    assert.ok(addedEvt.startDate instanceof Date);
    assert.ok(addedEvt.endDate instanceof Date);
    assert.equal(addedEvt.isArchived, false);
    console.log("    ✅ Événement ajouté avec dates ISO startDate / endDate");

    // ── 3. Test Modification d'un événement (updateActivityEvent) ──
    console.log("  [3/7] Test modification d'événement (updateActivityEvent)...");
    const updatedEvtRes = await updateActivityEvent(activity._id, partner._id, addedEvt._id, {
      title: "Concert Acoustique & Saxophone (Modifié)",
      price: 30,
      time: "21:00",
    });

    const modifiedEvt = updatedEvtRes.events.id(addedEvt._id);
    assert.equal(modifiedEvt.title, "Concert Acoustique & Saxophone (Modifié)");
    assert.equal(modifiedEvt.price, 30);
    assert.equal(modifiedEvt.time, "21:00");
    assert.equal(modifiedEvt.startDate.getHours(), 21);
    console.log("    ✅ Modification d'événement validée avec mise à jour des heures");

    // ── 4. Test Sécurité 403 : un tiers ne peut pas modifier ni supprimer ──
    console.log("  [4/7] Test sécurité (rejet si tentative par un autre utilisateur)...");
    let caught403 = false;
    try {
      await updateActivityEvent(activity._id, otherUser._id, addedEvt._id, { title: "Hack" });
    } catch (err) {
      if (err.statusCode === 403) caught403 = true;
    }
    assert.ok(caught403, "Une tentative de modification par un tiers doit renvoyer 403");
    console.log("    ✅ Rejet effectif 403 pour utilisateur non autorisé");

    // ── 5. Test Suppression d'un événement (deleteActivityEvent) ──
    console.log("  [5/7] Test suppression d'un événement (deleteActivityEvent)...");
    const deletedRes = await deleteActivityEvent(activity._id, partner._id, addedEvt._id);
    assert.equal(deletedRes.events.length, 0);
    console.log("    ✅ Suppression d'événement validée (tableau vidé)");

    // ── 6. Test Promotions : activation avec validUntilDate et suppression (deleteActivityPromotion) ──
    console.log("  [6/7] Test promotions (création avec validUntilDate & suppression)...");
    const promoRes = await updateActivityPromotion(activity._id, partner._id, {
      isPromo: true,
      offerType: "percentage",
      discountPercent: 20,
      validUntil: "2026-12-31",
      promoLabel: "-20% sur tout le menu",
    });
    assert.equal(promoRes.promotion.isPromo, true);
    assert.ok(promoRes.promotion.validUntilDate instanceof Date);

    const deletedPromoRes = await deleteActivityPromotion(activity._id, partner._id);
    assert.equal(deletedPromoRes.promotion.isPromo, false);
    assert.equal(deletedPromoRes.promotion.isExpired, true);
    console.log("    ✅ Activation et désactivation de promotion validées");

    // ── 7. Test Filtrage automatique des événements et promos passés (Home / Public) ──
    console.log("  [7/7] Test filtrage automatique Home (sanitizePublicActivityDates)...");
    const yesterday = new Date(Date.now() - 24 * 3600 * 1000);
    const tomorrow = new Date(Date.now() + 24 * 3600 * 1000);

    const mockPublicActivity = {
      name: "Café Test",
      events: [
        {
          title: "Soirée Périmée d'hier",
          startDate: yesterday,
          endDate: yesterday,
          isArchived: false,
        },
        {
          title: "Soirée de demain (Active)",
          startDate: tomorrow,
          endDate: new Date(tomorrow.getTime() + 6 * 3600 * 1000),
          isArchived: false,
        },
      ],
      promotion: {
        isPromo: true,
        validUntilDate: yesterday, // Promo expirée hier
        discountPercent: 50,
      },
    };

    const sanitized = sanitizePublicActivityDates(mockPublicActivity);
    // Doit ne contenir que l'événement de demain
    assert.equal(sanitized.events.length, 1);
    assert.equal(sanitized.events[0].title, "Soirée de demain (Active)");
    // La promo périmée hier doit être désactivée
    assert.equal(sanitized.promotion.isPromo, false);
    assert.equal(sanitized.promotion.isExpired, true);
    console.log("    ✅ Filtrage automatique validé : zéro soirée périmée, zéro promo expirée");

  } finally {
    // Nettoyage
    await Activity.deleteMany({ _id: { $in: cleanupIds.activities } });
    await User.deleteMany({ _id: { $in: cleanupIds.users } });
    await mongoose.disconnect();
  }

  console.log("\n🎉 TOUS LES TESTS ÉVÉNEMENTS & PROMOTIONS ONT RÉUSSI (7/7) !\n");
}

runTests().catch((err) => {
  console.error("❌ ÉCHEC DES TESTS:", err);
  process.exit(1);
});
