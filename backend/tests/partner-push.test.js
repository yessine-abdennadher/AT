import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
import {
  calculateHaversineDistance,
  getPartnerPushQuota,
  resolveTargetAudience,
  broadcastPartnerPush,
  TIER_PUSH_QUOTAS,
} from "../services/partnerPushService.js";
import { User } from "../models/User.js";
import { Notification } from "../models/Notification.js";
import { Activity } from "../models/Activity.js";

dotenv.config();

const MONGO_URI = process.env.MONGO_URI || "mongodb://127.0.0.1:27017/activitytn";

async function runPartnerPushTests() {
  console.log("🧪 Lancement des tests automatisés Quotas & Notifications Push Partenaires...");

  try {
    await mongoose.connect(MONGO_URI);

    // 1. Test calcul de distance Haversine
    console.log("  [1/7] Test calcul géodésique Haversine...");
    // Tunis (36.8065, 10.1815) à La Marsa (36.8782, 10.3247) ~ 15 km
    const distTunisMarsa = calculateHaversineDistance(36.8065, 10.1815, 36.8782, 10.3247);
    assert(distTunisMarsa > 10 && distTunisMarsa < 20, `Distance Tunis-Marsa calculée: ${distTunisMarsa} km`);

    // Sfax (34.7406, 10.7603) à Tunis (36.8065, 10.1815) ~ 235 km
    const distSfaxTunis = calculateHaversineDistance(34.7406, 10.7603, 36.8065, 10.1815);
    assert(distSfaxTunis > 220 && distSfaxTunis < 260, `Distance Sfax-Tunis calculée: ${distSfaxTunis} km`);
    console.log("    ✅ Formule Haversine validée avec précision");

    // 2. Test quotas par palier (Standard = 0, Pro = 2, Premium = 10)
    console.log("  [2/7] Test allocation des quotas mensuels par palier...");
    assert.equal(TIER_PUSH_QUOTAS.standard, 0);
    assert.equal(TIER_PUSH_QUOTAS.pro, 2);
    assert.equal(TIER_PUSH_QUOTAS.premium, 10);

    const mockStandardUser = {
      partnerTier: "standard",
      pushQuotas: { monthlyAllowed: 0, usedThisMonth: 0, quotaResetAt: new Date() },
    };
    const standardQuota = await getPartnerPushQuota(mockStandardUser);
    assert.equal(standardQuota.monthlyAllowed, 0);
    assert.equal(standardQuota.canSend, false);

    const mockProUser = {
      partnerTier: "pro",
      pushQuotas: { monthlyAllowed: 2, usedThisMonth: 0, quotaResetAt: new Date() },
    };
    const proQuota = await getPartnerPushQuota(mockProUser);
    assert.equal(proQuota.monthlyAllowed, 2);
    assert.equal(proQuota.remainingQuota, 2);
    assert.equal(proQuota.canSend, true);

    const mockPremiumUser = {
      partnerTier: "premium",
      pushQuotas: { monthlyAllowed: 10, usedThisMonth: 3, quotaResetAt: new Date() },
    };
    const premiumQuota = await getPartnerPushQuota(mockPremiumUser);
    assert.equal(premiumQuota.monthlyAllowed, 10);
    assert.equal(premiumQuota.usedThisMonth, 3);
    assert.equal(premiumQuota.remainingQuota, 7);
    assert.equal(premiumQuota.canSend, true);
    console.log("    ✅ Quotas 0 (Standard), 2 (Pro), 10 (Premium) vérifiés");

    // 3. Test réinitialisation automatique du cycle mensuel
    console.log("  [3/7] Test auto-reset mensuel des quotas consommés...");
    const pastDate = new Date(Date.now() - 35 * 24 * 60 * 60 * 1000); // 35 jours plus tôt
    const expiredCycleUser = {
      partnerTier: "pro",
      pushQuotas: {
        monthlyAllowed: 2,
        usedThisMonth: 2, // Quota entièrement consommé le mois dernier
        quotaResetAt: pastDate,
      },
    };
    const resetQuota = await getPartnerPushQuota(expiredCycleUser);
    assert.equal(resetQuota.usedThisMonth, 0, "Le quota consommé doit être remis à zéro");
    assert.equal(resetQuota.remainingQuota, 2, "Le partenaire doit retrouver ses 2 crédits push");
    assert(resetQuota.quotaResetAt.getTime() > pastDate.getTime(), "La date de reset doit être actualisée");
    console.log("    ✅ Auto-reset mensuel validé après 30+ jours");

    // 4. Test blocage en cas de quota épuisé (code 403)
    console.log("  [4/7] Test rejet de diffusion si quota épuisé...");
    const exhaustedPartner = {
      _id: new mongoose.Types.ObjectId(),
      partnerTier: "pro",
      pushQuotas: {
        monthlyAllowed: 2,
        usedThisMonth: 2,
        quotaResetAt: new Date(),
        history: [],
      },
    };

    let errorThrown = false;
    let statusCode = 0;
    try {
      await broadcastPartnerPush(exhaustedPartner, {
        title: "Soirée Exclusive",
        body: "Rejoignez-nous ce soir pour un concert live exceptionnel !",
      });
    } catch (err) {
      errorThrown = true;
      statusCode = err.statusCode;
    }
    assert.equal(errorThrown, true, "Une erreur doit être levée lorsque le quota est épuisé");
    assert.equal(statusCode, 403, "Le code d'erreur doit être 403 Forbidden");
    console.log("    ✅ Blocage effectif avec code HTTP 403 en cas de quota nul");

    // 5. Test ciblage spécifique Proximité 15 km (Inclusion < 15km vs Exclusion > 15km)
    console.log("  [5/7] Test ciblage géolocalisé PROXIMITÉ 15 KM (Inclusion / Exclusion)...");
    const testPartnerMarsa = new User({
      name: "Lounge La Marsa Test",
      email: `partner-marsa-${Date.now()}@example.com`,
      password: "Password123456!",
      role: "partner",
      partnerTier: "pro",
      city: "La Marsa",
      lastKnownLocation: {
        latitude: 36.8782, // La Marsa
        longitude: 10.3247,
        updatedAt: new Date(),
      },
    });
    await testPartnerMarsa.save();

    // Client A : à Sidi Bou Saïd (distance ~ 2 km de La Marsa => DOIT ÊTRE INCLUS)
    const clientNear = new User({
      name: "Client Sidi Bou Said (2km)",
      email: `client-near-${Date.now()}@example.com`,
      password: "Password123456!",
      role: "user",
      city: "Sidi Bou Said",
      pushToken: "ExponentPushToken[near_2km_token]",
      lastKnownLocation: {
        latitude: 36.8700,
        longitude: 10.3400,
        updatedAt: new Date(),
      },
    });
    await clientNear.save();

    // Client B : à Bizerte (distance ~ 60 km de La Marsa => DOIT ÊTRE EXCLU)
    const clientFar = new User({
      name: "Client Bizerte (60km)",
      email: `client-far-${Date.now()}@example.com`,
      password: "Password123456!",
      role: "user",
      city: "Bizerte",
      pushToken: "ExponentPushToken[far_60km_token]",
      lastKnownLocation: {
        latitude: 37.2746,
        longitude: 9.8739,
        updatedAt: new Date(),
      },
    });
    await clientFar.save();

    // Test de résolution d'audience Proximité (15 km)
    const audienceProximity = await resolveTargetAudience(testPartnerMarsa, "geo_proximity", 15);
    const audienceIds = audienceProximity.map((u) => u._id.toString());

    assert(
      audienceIds.includes(clientNear._id.toString()),
      "Le client à 2 km de La Marsa DOIT être inclus dans les 15 km"
    );
    assert(
      !audienceIds.includes(clientFar._id.toString()),
      "Le client à 60 km (Bizerte) DOIT être exclu du rayon de 15 km"
    );
    console.log("    ✅ Filtre de proximité 15 km validé : client à 2 km inclus, client à 60 km exclu");

    // 6. Test exécution d'une campagne push et génération In-App cliquable
    console.log("  [6/7] Test campagne push, In-App générée et lien cliquable vers l'activité...");
    // Créer une activité test pour ce partenaire
    const partnerActivity = new Activity({
      name: "Café des Délices Test Venue",
      description: "Superbe vue sur la mer",
      imageUrl: "https://images.unsplash.com/photo-1517248135467-4c7edcad34c4",
      locationName: "La Marsa Plage",
      category: "fun",
      city: "La Marsa",
      createdBy: testPartnerMarsa._id,
      status: "approved",
      price: 15,
      location: {
        type: "Point",
        coordinates: [10.3247, 36.8782],
      },
    });
    await partnerActivity.save();

    const broadcastResult = await broadcastPartnerPush(testPartnerMarsa, {
      title: "Happy Hour Spécial Partenaire",
      body: "Profitez de 20% de remise sur nos cocktails entre 18h et 20h !",
      campaignType: "geo_proximity",
      activityId: partnerActivity._id,
    });

    assert.equal(broadcastResult.success, true);
    assert.equal(broadcastResult.quota.usedThisMonth, 1, "Le quota utilisé doit être incrémenté à 1");
    assert.equal(broadcastResult.quota.remainingQuota, 1, "Il doit rester 1 crédit");
    assert(broadcastResult.inAppNotificationId, "Une notification In-App MongoDB doit être créée");

    // Vérification de la notification MongoDB créée
    const createdNotif = await Notification.findById(broadcastResult.inAppNotificationId);
    assert(createdNotif !== null, "La notification doit exister dans la collection");
    assert.equal(createdNotif.title.fr, "Happy Hour Spécial Partenaire");
    assert.equal(createdNotif.actionType, "activity", "L'action doit être de type 'activity' pour être cliquable");
    assert.equal(createdNotif.activityId.toString(), partnerActivity._id.toString(), "L'activité liée doit correspondre");
    assert(createdNotif.ctaText?.fr, "Le bouton d'action CTA doit avoir un label");
    console.log("    ✅ Notification In-App 100% cliquable avec redirection d'activité validée");

    // 7. Nettoyage des données de test
    console.log("  [7/7] Nettoyage des documents de test...");
    await User.deleteMany({ _id: { $in: [testPartnerMarsa._id, clientNear._id, clientFar._id] } });
    await Activity.deleteMany({ _id: partnerActivity._id });
    if (broadcastResult.inAppNotificationId) {
      await Notification.findByIdAndDelete(broadcastResult.inAppNotificationId);
    }
    console.log("    ✅ Données temporaires nettoyées");

    console.log("\n🎉 TOUS LES TESTS QUOTAS & PUSH PARTENAIRE ONT RÉUSSI (7/7) !\n");
  } catch (error) {
    console.error("❌ Échec des tests partner push :", error);
    process.exit(1);
  } finally {
    await mongoose.disconnect();
  }
}

runPartnerPushTests();
