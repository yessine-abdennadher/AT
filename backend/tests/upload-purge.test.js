import assert from "node:assert/strict";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import mongoose from "mongoose";
import dotenv from "dotenv";
import {
  extractCloudinaryPublicId,
  deleteImageByUrl,
  scheduleImagesCleanup,
} from "../services/upload.service.js";
import { User } from "../models/User.js";
import { Activity } from "../models/Activity.js";
import { deleteActivity } from "../services/activity.service.js";
import { deleteActivityEvent } from "../services/activity-partner.service.js";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

const MONGO_URI =
  process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://127.0.0.1:27017/activitytn_db";

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function runPurgeTests() {
  console.log("🧪 Lancement des tests de purge des images orphelines (Upload Purge)...\n");

  const cleanup = { users: [], activities: [], files: [] };

  try {
    await mongoose.connect(MONGO_URI);

    // ── 1. Test Extraction de public_id Cloudinary ──
    console.log("  [1/5] Test extraction de public_id sur différents formats d'URLs Cloudinary...");
    const url1 = "https://res.cloudinary.com/dvk35ybik/image/upload/f_auto,q_auto/v1732000000/tfarhida/activities/cafesfax.jpg";
    assert.equal(extractCloudinaryPublicId(url1), "tfarhida/activities/cafesfax");

    const url2 = "https://res.cloudinary.com/demo/image/upload/c_fill,w_300/f_auto,q_auto/v1/tfarhida/avatars/user-99.png?v=2";
    assert.equal(extractCloudinaryPublicId(url2), "tfarhida/avatars/user-99");

    const url3 = "https://res.cloudinary.com/demo/image/upload/simple.webp";
    assert.equal(extractCloudinaryPublicId(url3), "simple");

    assert.equal(extractCloudinaryPublicId("https://external-site.com/image.jpg"), null);
    console.log("    ✅ Extraction du public_id Cloudinary validée (transformations, versions et querystrings)");

    // ── 2. Test Suppression Locale Directe & Protection Path Traversal ──
    console.log("  [2/5] Test suppression directe de fichier local et sécurité Path Traversal...");
    const testLocalFile = `activities-test-purge-${Date.now()}.jpg`;
    const testFilePath = path.join(UPLOADS_DIR, testLocalFile);
    await fs.writeFile(testFilePath, "mock-image-data");

    // Tentative d'attaque par traversée de répertoire
    const maliciousResult = await deleteImageByUrl("/uploads/../../package.json");
    assert.equal(maliciousResult, false, "La tentative de Path Traversal doit être rejetée");

    // Suppression saine
    const successResult = await deleteImageByUrl(`http://localhost:5000/uploads/${testLocalFile}`);
    assert.equal(successResult, true, "L'image locale doit être supprimée");

    let fileExists = true;
    try {
      await fs.access(testFilePath);
    } catch {
      fileExists = false;
    }
    assert.equal(fileExists, false, "Le fichier ne doit plus exister sur le disque");
    console.log("    ✅ Suppression locale et sécurité Path Traversal validées");

    // ── 3. Test Purge Automatique lors de la Suppression d'Événement ──
    console.log("  [3/5] Test purge automatique de l'affiche lors de deleteActivityEvent...");
    const partner = await User.create({
      name: "Partner Purge Test",
      email: `partner_purge_${Date.now()}@test.com`,
      password: "Password123456!",
      role: "partner",
      partnerTier: "pro",
    });
    cleanup.users.push(partner._id);

    const eventImgFilename = `activities-event-${Date.now()}.jpg`;
    const eventImgPath = path.join(UPLOADS_DIR, eventImgFilename);
    await fs.writeFile(eventImgPath, "mock-event-poster");

    const activityWithEvent = await Activity.create({
      name: "Lounge Soirées Test",
      category: "fun",
      city: "Sfax",
      locationName: "Route Tunis",
      description: "Lounge avec soirées musicales",
      imageUrl: "https://example.com/lounge.jpg",
      createdBy: partner._id,
      events: [
        {
          title: "Soirée Acoustique",
          image: `http://localhost:5000/uploads/${eventImgFilename}`,
          date: "Ce soir",
          time: "21:00",
        },
      ],
    });
    cleanup.activities.push(activityWithEvent._id);

    const eventId = activityWithEvent.events[0]._id;
    await deleteActivityEvent(activityWithEvent._id, partner._id, eventId);

    // Laisser un bref délai pour l'exécution du scheduleImagesCleanup (setImmediate)
    await delay(100);

    let eventImgExists = true;
    try {
      await fs.access(eventImgPath);
    } catch {
      eventImgExists = false;
    }
    assert.equal(eventImgExists, false, "L'affiche de l'événement supprimé doit être purgée du disque");
    console.log("    ✅ Image d'événement purgée avec succès à la suppression");

    // ── 4. Test Purge Automatique lors de la Suppression d'Activité ──
    console.log("  [4/5] Test purge automatique des images lors de deleteActivity...");
    const mainImgFilename = `activities-main-${Date.now()}.jpg`;
    const galleryImgFilename = `activities-gal-${Date.now()}.jpg`;
    const mainImgPath = path.join(UPLOADS_DIR, mainImgFilename);
    const galImgPath = path.join(UPLOADS_DIR, galleryImgFilename);

    await fs.writeFile(mainImgPath, "mock-main-img");
    await fs.writeFile(galImgPath, "mock-gal-img");

    const activityToDelete = await Activity.create({
      name: "Restaurant Complet Test",
      category: "food",
      city: "Sfax",
      locationName: "Centre",
      description: "Super restaurant",
      imageUrl: `http://localhost:5000/uploads/${mainImgFilename}`,
      photos: [`http://localhost:5000/uploads/${galleryImgFilename}`],
      createdBy: partner._id,
    });

    await deleteActivity(activityToDelete._id, { id: partner._id.toString(), role: "partner" });
    await delay(100);

    let mainExists = true;
    let galExists = true;
    try { await fs.access(mainImgPath); } catch { mainExists = false; }
    try { await fs.access(galImgPath); } catch { galExists = false; }

    assert.equal(mainExists, false, "L'image principale doit être purgée");
    assert.equal(galExists, false, "Les photos de la galerie doivent être purgées");
    console.log("    ✅ Toutes les images liées à l'activité ont été purgées avec succès");

    // ── 5. Test Robustesse scheduleImagesCleanup ──
    console.log("  [5/5] Test robustesse scheduleImagesCleanup avec entrées invalides/vides...");
    assert.doesNotThrow(() => {
      scheduleImagesCleanup([]);
      scheduleImagesCleanup(null);
      scheduleImagesCleanup(["invalid-url", "https://unrelated.com/image.jpg"]);
    });
    console.log("    ✅ Filtrage et robustesse validés");

    console.log("\n=======================================================");
    console.log("🎉 TOUS LES TESTS DE PURGE D'IMAGES (5/5) SONT PASSÉS !");
    console.log("=======================================================\n");
  } catch (error) {
    console.error("❌ Échec des tests de purge :", error);
    process.exit(1);
  } finally {
    if (cleanup.activities.length) await Activity.deleteMany({ _id: { $in: cleanup.activities } });
    if (cleanup.users.length) await User.deleteMany({ _id: { $in: cleanup.users } });
    await mongoose.disconnect();
  }
}

runPurgeTests();
