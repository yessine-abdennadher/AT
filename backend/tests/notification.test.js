import assert from "assert";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { Notification } from "../models/Notification.js";
import { User } from "../models/User.js";
import { Activity } from "../models/Activity.js";
import {
  getNotificationsForUser,
  markNotificationAsRead,
  markAllNotificationsAsRead,
  deleteNotification,
  createNotification,
  dispatchTargetedOfferNotification,
} from "../services/notification.service.js";

dotenv.config();

const MONGO_URI =
  process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://127.0.0.1:27017/activitytn_db";

async function runNotificationTests() {
  console.log("🧪 Lancement des tests automatisés du Service Notifications Backend...\n");

  const cleanup = { users: [], activities: [], notifs: [] };

  try {
    await mongoose.connect(MONGO_URI);

    // 1. Test auto-seed & récupération pour rôle "user"
    console.log("  [1/7] Test récupération notifications pour rôle 'user'...");
    const userNotifs = await getNotificationsForUser(null, "user", "fr");
    assert(Array.isArray(userNotifs), "Les notifications doivent être un tableau");
    assert(userNotifs.length > 0, "Doit contenir des notifications pour simple utilisateur");
    const userCategories = userNotifs.map((n) => n.category);
    assert(userCategories.includes("alerts") || userCategories.includes("offers_reviews"), "Doit inclure des alertes ou offres");
    console.log(`    ✅ Récupéré ${userNotifs.length} notifications utilisateur avec succès`);

    // 2. Test récupération pour rôle "partner"
    console.log("  [2/7] Test récupération notifications pour rôle 'partner'...");
    const partnerNotifs = await getNotificationsForUser(null, "partner", "fr");
    assert(partnerNotifs.length > 0, "Doit contenir des notifications pour partenaire");
    console.log(`    ✅ Récupéré ${partnerNotifs.length} notifications partenaire avec succès`);

    // 3. Test récupération pour rôle "admin"
    console.log("  [3/7] Test récupération notifications pour rôle 'admin'...");
    const adminNotifs = await getNotificationsForUser(null, "admin", "fr");
    assert(adminNotifs.length > 0, "Doit contenir des notifications pour admin");
    console.log(`    ✅ Récupéré ${adminNotifs.length} notifications administrateur avec succès`);

    // 4. Test création, marquage comme lu (sans userId) et suppression
    console.log("  [4/7] Test cycle de vie d'une notification...");
    const testNotif = await createNotification({
      targetRole: "user",
      category: "alerts",
      type: "power_alert",
      title: { ar: "اختبار", fr: "Test Lumière", en: "Light Test" },
      description: { ar: "وصف", fr: "Description de test", en: "Test desc" },
      icon: "bulb",
      color: "#F59E0B",
    });
    assert.strictEqual(testNotif.read, false, "Nouvelle notification doit être non lue");

    const readRes = await markNotificationAsRead(testNotif._id);
    assert.strictEqual(readRes.read, true, "La notification doit être marquée comme lue");

    await deleteNotification(testNotif._id);
    const deletedCheck = await Notification.findById(testNotif._id);
    assert.strictEqual(deletedCheck, null, "La notification doit être supprimée");
    console.log("    ✅ Cycle de vie complet validé");

    // ── Fixtures Alice & Bob ──
    const ts = Date.now();
    const alice = await User.create({
      name: "Alice Test",
      email: `alice_${ts}@test.com`,
      password: "Password123456!",
      role: "user",
      city: "Sfax",
    });
    const bob = await User.create({
      name: "Bob Test",
      email: `bob_${ts}@test.com`,
      password: "Password123456!",
      role: "user",
      city: "Tunis",
    });
    cleanup.users.push(alice._id, bob._id);

    // 5. Test Isolation Lecture Broadcast (Alice lit, Bob garde NON LU)
    console.log("  [5/7] Test isolation de lecture broadcast (Alice vs Bob)...");
    const broadcastNotif = await createNotification({
      recipient: null,
      targetRole: "user",
      category: "alerts",
      type: "system_alert",
      title: { ar: "إعلان عام", fr: "Annonce Système", en: "System Alert" },
      description: { ar: "تفاصيل", fr: "Détails de l'annonce", en: "Alert details" },
    });
    cleanup.notifs.push(broadcastNotif._id);

    // Alice marque la notif comme lue
    const afterAliceRead = await markNotificationAsRead(broadcastNotif._id, alice._id);
    assert.strictEqual(afterAliceRead.read, false, "Le champ global notif.read ne doit PAS passer à true sur un broadcast");

    const aliceList = await getNotificationsForUser(alice._id, "user", "fr");
    const bobList = await getNotificationsForUser(bob._id, "user", "fr");

    const aliceItem = aliceList.find((n) => n.id === broadcastNotif._id.toString());
    const bobItem = bobList.find((n) => n.id === broadcastNotif._id.toString());

    assert.strictEqual(aliceItem?.read, true, "Alice doit voir sa notification comme lue");
    assert.strictEqual(bobItem?.read, false, "Bob doit toujours voir la notification comme NON lue");
    console.log("    ✅ Isolation de lecture validée : Alice lue, Bob toujours non lue !");

    // 6. Test markAllNotificationsAsRead sur Alice sans impacter Bob
    console.log("  [6/7] Test markAllNotificationsAsRead isolé par utilisateur...");
    const broadcast2 = await createNotification({
      recipient: null,
      targetRole: "user",
      category: "alerts",
      type: "system_alert",
      title: { ar: "إعلان 2", fr: "Annonce 2", en: "Alert 2" },
      description: { ar: "وصف 2", fr: "Description 2", en: "Desc 2" },
    });
    cleanup.notifs.push(broadcast2._id);

    await markAllNotificationsAsRead(alice._id, "user");
    const aliceList2 = await getNotificationsForUser(alice._id, "user", "fr");
    const bobList2 = await getNotificationsForUser(bob._id, "user", "fr");

    assert.strictEqual(aliceList2.find((n) => n.id === broadcast2._id.toString())?.read, true);
    assert.strictEqual(bobList2.find((n) => n.id === broadcast2._id.toString())?.read, false, "Bob ne doit pas être affecté par le 'Tout marquer lu' d'Alice");
    console.log("    ✅ markAllNotificationsAsRead parfaitement isolé par utilisateur");

    // 7. Test Ciblage Intelligent (Favoris + Même Ville uniquement)
    console.log("  [7/7] Test ciblage intelligent des notifications promos/événements (Favoris + Même Ville)...");
    const sfaxVenue = await Activity.create({
      name: "Café Sfaxien Test",
      category: "food",
      type: "cafe",
      city: "Sfax",
      locationName: "Centre Ville",
      description: "Café convivial à Sfax",
      imageUrl: "https://example.com/cafe.jpg",
      createdBy: alice._id,
    });
    cleanup.activities.push(sfaxVenue._id);

    // Charlie habite à Tunis MAIS a mis Café Sfaxien en favori -> doit recevoir !
    const charlie = await User.create({
      name: "Charlie Fan",
      email: `charlie_${ts}@test.com`,
      password: "Password123456!",
      role: "user",
      city: "Tunis",
      favorites: [sfaxVenue._id],
    });
    cleanup.users.push(charlie._id);

    const dispatchRes = await dispatchTargetedOfferNotification(sfaxVenue, {
      category: "offers_reviews",
      type: "promo",
      title: { ar: "عرض", fr: "Promo Test Sfax", en: "Test Deal" },
      description: { ar: "تخفيض", fr: "-20% aujourd'hui", en: "20% off today" },
      activityId: sfaxVenue._id,
      actionType: "activity",
    });

    assert(dispatchRes.sentCount >= 2, "Doit avoir notifié au moins Alice (Sfax) et Charlie (Favori)");

    const aliceTargeted = await Notification.findOne({ recipient: alice._id, activityId: sfaxVenue._id });
    const charlieTargeted = await Notification.findOne({ recipient: charlie._id, activityId: sfaxVenue._id });
    const bobTargeted = await Notification.findOne({ recipient: bob._id, activityId: sfaxVenue._id });

    assert(aliceTargeted, "Alice (ville Sfax) doit recevoir la notification ciblée");
    assert(charlieTargeted, "Charlie (Tunis mais favori) doit recevoir la notification ciblée");
    assert.strictEqual(bobTargeted, null, "Bob (Tunis et non favori) ne doit PAS être spammé !");

    // Nettoyage des notifications ciblées générées
    await Notification.deleteMany({ activityId: sfaxVenue._id });
    console.log("    ✅ Ciblage intelligent validé : Ville + Favoris notifiés, autres villes épargnées");

    console.log("\n🎉 TOUS LES TESTS NOTIFICATIONS ONT RÉUSSI (7/7) !\n");
  } catch (error) {
    console.error("❌ Échec des tests notifications :", error);
    process.exit(1);
  } finally {
    if (cleanup.notifs.length) await Notification.deleteMany({ _id: { $in: cleanup.notifs } });
    if (cleanup.activities.length) await Activity.deleteMany({ _id: { $in: cleanup.activities } });
    if (cleanup.users.length) await User.deleteMany({ _id: { $in: cleanup.users } });
    await mongoose.disconnect();
  }
}

runNotificationTests();
