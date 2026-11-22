import assert from "node:assert/strict";
import mongoose from "mongoose";
import dotenv from "dotenv";
import { parseTrustProxyHops } from "../config/runtimeConfig.js";
import {
  extractImageDimensions,
  validatePixelDimensions,
  generateUploadSignature,
} from "../services/upload.service.js";
import { Activity } from "../models/Activity.js";
import { User } from "../models/User.js";

dotenv.config();

const MONGO_URI =
  process.env.MONGODB_URI || process.env.MONGO_URI || "mongodb://127.0.0.1:27017/activitytn_db";

// 1x1 pixel JPEG minimal
const TINY_JPEG_BUFFER = Buffer.from([
  0xff, 0xd8, 0xff, 0xe0, 0x00, 0x10, 0x4a, 0x46, 0x49, 0x46, 0x00, 0x01,
  0x01, 0x01, 0x00, 0x48, 0x00, 0x48, 0x00, 0x00, 0xff, 0xdb, 0x00, 0x43,
  0x00, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
  0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
  0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
  0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
  0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff, 0xff,
  0xff, 0xff, 0xff, 0xff, 0xff, 0xc0, 0x00, 0x0b, 0x08, 0x00, 0x01, 0x00,
  0x01, 0x01, 0x01, 0x11, 0x00, 0xff, 0xc4, 0x00, 0x14, 0x00, 0x01, 0x00,
  0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00, 0x00,
  0x00, 0x00, 0x09, 0xff, 0xda, 0x00, 0x08, 0x01, 0x01, 0x00, 0x00, 0x3f,
  0x00, 0x37, 0xff, 0xd9,
]);

// 1x1 pixel PNG minimal
const TINY_PNG_BUFFER = Buffer.from([
  0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0x00, 0x00, 0x00, 0x0d,
  0x49, 0x48, 0x44, 0x52, 0x00, 0x00, 0x00, 0x01, 0x00, 0x00, 0x00, 0x01,
  0x08, 0x06, 0x00, 0x00, 0x00, 0x1f, 0x15, 0xc4, 0x89, 0x00, 0x00, 0x00,
  0x0a, 0x49, 0x44, 0x41, 0x54, 0x78, 0x9c, 0x63, 0x00, 0x01, 0x00, 0x00,
  0x05, 0x00, 0x01, 0x0d, 0x0a, 0x2d, 0xb4, 0x00, 0x00, 0x00, 0x00, 0x49,
  0x45, 0x4e, 0x44, 0xae, 0x42, 0x60, 0x82,
]);

async function runHardeningTests() {
  console.log("🧪 Lancement des tests de validation et durcissement (Direct Upload, Proxy & Mongoose)...\n");

  const cleanup = { users: [], activities: [] };

  try {
    await mongoose.connect(MONGO_URI);

    // ── 1. Audit #2 : Test TRUST_PROXY_HOPS sécurisé en production ──
    console.log("  [1/4] Test de la configuration TRUST_PROXY_HOPS par défaut en production...");
    assert.equal(parseTrustProxyHops(undefined, "production"), 1, "En prod, si omis, doit valoir 1 par défaut");
    assert.equal(parseTrustProxyHops("", "production"), 1, "En prod, si chaîne vide, doit valoir 1 par défaut");
    assert.equal(parseTrustProxyHops("2", "production"), 2, "En prod, valeur explicite respectée");
    assert.equal(parseTrustProxyHops(undefined, "development"), undefined, "En dev, si omis, reste désactivé");
    console.log("    ✅ Audit #2 validé : Proxy sécurisé par défaut en production");

    // ── 2. Audit #5 : Test Protection Pixel Flood / Dimensions max ──
    console.log("  [2/4] Test de l'analyse des dimensions et blocage Pixel Flood (max 4096px)...");
    const jpegDims = extractImageDimensions(TINY_JPEG_BUFFER, "image/jpeg");
    assert.deepEqual(jpegDims, { width: 1, height: 1 });

    const pngDims = extractImageDimensions(TINY_PNG_BUFFER, "image/png");
    assert.deepEqual(pngDims, { width: 1, height: 1 });

    assert.doesNotThrow(() => validatePixelDimensions(TINY_JPEG_BUFFER, "image/jpeg"));
    assert.doesNotThrow(() => validatePixelDimensions(TINY_PNG_BUFFER, "image/png"));

    // Simulation d'une bombe de décompression PNG (header 5000x5000 px)
    const bombPng = Buffer.from(TINY_PNG_BUFFER);
    bombPng.writeUInt32BE(5000, 16); // Largeur 5000
    bombPng.writeUInt32BE(5000, 20); // Hauteur 5000

    assert.throws(
      () => validatePixelDimensions(bombPng, "image/png"),
      /dépasse la limite maximale autorisée de 4096x4096px/
    );
    console.log("    ✅ Audit #5 validé : Bombe de décompression 5000x5000 px interceptée et rejetée");

    // ── 3. Direct Signed Upload : Test Génération de Signature ──
    console.log("  [3/4] Test de génération de signature Cloudinary (Direct Signed Upload)...");
    assert.throws(() => generateUploadSignature("unauthorized_folder"), /Dossier d’image invalide/);

    const signActivities = generateUploadSignature("activities");
    assert.ok(signActivities.uploadUrl);
    assert.ok(signActivities.folder.includes("activities"));

    if (signActivities.mode === "cloudinary_direct") {
      assert.ok(signActivities.signature, "La signature SHA-1 doit être présente");
      assert.ok(signActivities.apiKey, "L'API Key doit être présente");
      assert.ok(signActivities.timestamp, "Le timestamp doit être présent");
      assert.equal(signActivities.transformation, "c_limit,w_2048,h_2048");
      console.log(`    ✅ Mode Direct Cloudinary actif : ${signActivities.uploadUrl}`);
    } else {
      assert.equal(signActivities.mode, "local_multipart");
      console.log("    ✅ Mode Local Multipart actif (Cloudinary non configuré dans cet env)");
    }

    // ── 4. Audit #6 : Validation Mongoose Strict des URLs HTTP(S) ──
    console.log("  [4/4] Test de la validation d'URLs HTTP(S) strictes dans le modèle Activity...");
    const partner = await User.create({
      name: "Partner URL Test",
      email: `partner_url_${Date.now()}@test.com`,
      password: "Password123456!",
      role: "partner",
    });
    cleanup.users.push(partner._id);

    // Tentative 1 : URL imageUrl malveillante (javascript:) -> doit échouer
    await assert.rejects(
      async () => {
        await Activity.create({
          name: "Activité Invalide",
          category: "food",
          city: "Sfax",
          locationName: "Centre",
          description: "Description test",
          imageUrl: "javascript:alert(1)",
          createdBy: partner._id,
        });
      },
      /L'URL de l'image doit être une URL HTTP\(S\) valide/
    );

    // Tentative 2 : URL dans photos[] invalide -> doit échouer
    await assert.rejects(
      async () => {
        await Activity.create({
          name: "Activité Photos Invalides",
          category: "food",
          city: "Sfax",
          locationName: "Centre",
          description: "Description test",
          imageUrl: "https://example.com/valid.jpg",
          photos: ["ftp://invalid-protocol.com/image.jpg"],
          createdBy: partner._id,
        });
      },
      /L'URL de l'image doit être une URL HTTP\(S\) valide/
    );

    // Tentative 3 : URL dans events[].image invalide -> doit échouer
    await assert.rejects(
      async () => {
        await Activity.create({
          name: "Activité Event Invalide",
          category: "food",
          city: "Sfax",
          locationName: "Centre",
          description: "Description test",
          imageUrl: "https://example.com/valid.jpg",
          events: [
            {
              title: "Soirée Test",
              image: "not-an-url",
            },
          ],
          createdBy: partner._id,
        });
      },
      /L'URL de l'image doit être une URL HTTP\(S\) valide/
    );

    // Succès avec URLs HTTPS valides
    const validActivity = await Activity.create({
      name: "Activité Valide",
      category: "food",
      city: "Sfax",
      locationName: "Centre",
      description: "Description valide",
      imageUrl: "https://res.cloudinary.com/dvk35ybik/image/upload/valid.jpg",
      photos: ["https://res.cloudinary.com/dvk35ybik/image/upload/photo1.jpg"],
      events: [
        {
          title: "Soirée Acoustique",
          image: "https://res.cloudinary.com/dvk35ybik/image/upload/event1.jpg",
        },
      ],
      createdBy: partner._id,
    });
    cleanup.activities.push(validActivity._id);
    assert.ok(validActivity._id);
    console.log("    ✅ Audit #6 validé : URLs malveillantes bloquées, URLs HTTP(S) acceptées");

    console.log("\n==========================================================================");
    console.log("🎉 TOUS LES TESTS DE DURCISSEMENT & DIRECT UPLOAD (4/4) ONT RÉUSSI !");
    console.log("==========================================================================\n");
  } catch (err) {
    console.error("❌ Échec des tests de durcissement :", err);
    process.exit(1);
  } finally {
    if (cleanup.activities.length) await Activity.deleteMany({ _id: { $in: cleanup.activities } });
    if (cleanup.users.length) await User.deleteMany({ _id: { $in: cleanup.users } });
    await mongoose.disconnect();
  }
}

runHardeningTests();
