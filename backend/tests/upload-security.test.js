import assert from "node:assert/strict";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { resolveServerBaseUrl } from "../config/runtimeConfig.js";
import { processImageUpload } from "../services/upload.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

// 1x1 pixel JPEG minimal en base64 valide
const TINY_JPEG_BASE64 =
  "/9j/4AAQSkZJRgABAQEASABIAAD/2wBDAP//////////////////////////////////////////////////////////////////////////////////////wgALCAABAAEBAREA/8QAFBABAAAAAAAAAAAAAAAAAAAAAP/aAAgBAQABPxA=";

async function runTests() {
  console.log("🧪 Lancement des tests de sécurité Upload & Prévention Host Header Poisoning...\n");

  const createdFiles = [];

  try {
    // ── 1. Test Priorité Absolue : APP_URL explicite ──
    console.log("  [1/6] Test de la priorité de APP_URL contre le Host Header...");
    const urlFromAppUrl = resolveServerBaseUrl("evil-attacker.com", {
      APP_URL: "https://api.tfarhida.tn/",
      NODE_ENV: "production",
    });
    assert.equal(urlFromAppUrl, "https://api.tfarhida.tn", "Le slash de fin doit être nettoyé et l'hôte malveillant ignoré");
    console.log("    ✅ APP_URL neutralise tout en-tête Host injecté");

    // ── 2. Test Priorité SERVER_URL explicite ──
    console.log("  [2/6] Test de la priorité de SERVER_URL (ex: IP locale fixe)...");
    const urlFromServerUrl = resolveServerBaseUrl("malicious-domain.xyz:8080", {
      SERVER_URL: "http://192.168.0.161:5000",
      NODE_ENV: "development",
    });
    assert.equal(urlFromServerUrl, "http://192.168.0.161:5000");
    console.log("    ✅ SERVER_URL respecté et hôte injecté ignoré");

    // ── 3. Test Autorisation des IPs Locales / LAN en Développement ──
    console.log("  [3/6] Test de la validation des hôtes locaux et adresses LAN privées...");
    const devEnv = { NODE_ENV: "development", PORT: "5000" };
    assert.equal(resolveServerBaseUrl("localhost:5000", devEnv), "http://localhost:5000");
    assert.equal(resolveServerBaseUrl("127.0.0.1:5000", devEnv), "http://127.0.0.1:5000");
    assert.equal(resolveServerBaseUrl("192.168.100.9:5000", devEnv), "http://192.168.100.9:5000");
    assert.equal(resolveServerBaseUrl("10.0.2.2:5000", devEnv), "http://10.0.2.2:5000");
    console.log("    ✅ Localhost et adresses RFC 1918 (LAN) autorisés en dev");

    // ── 4. Test Neutralisation des Domaines Non Autorisés (Attaques Host Header) ──
    console.log("  [4/6] Test de neutralisation des attaques Host Header (domaines arbitraires & malformés)...");
    assert.equal(resolveServerBaseUrl("evil.com", devEnv), "http://localhost:5000");
    assert.equal(resolveServerBaseUrl("phishing.site:3000", devEnv), "http://localhost:5000");
    assert.equal(resolveServerBaseUrl("evil.com/path?hack=1", devEnv), "http://localhost:5000");
    assert.equal(resolveServerBaseUrl("localhost:99999", devEnv), "http://localhost:5000");
    assert.equal(resolveServerBaseUrl("not@valid:host", devEnv), "http://localhost:5000");
    console.log("    ✅ Domaines attaquants et ports invalides neutralisés avec repli sécurisé");

    // ── 5. Test Whitelist Stricte en Production (ALLOWED_HOSTS) ──
    console.log("  [5/6] Test du mode production avec ALLOWED_HOSTS...");
    const prodEnv = {
      NODE_ENV: "production",
      PORT: "5000",
      ALLOWED_HOSTS: "api.tfarhida.tn,tfarhida.tn",
    };
    // Hôte whitelisté en prod -> HTTPS obligatoire
    assert.equal(resolveServerBaseUrl("api.tfarhida.tn", prodEnv), "https://api.tfarhida.tn");
    // Hôte non whitelisté en prod -> Retombée sur le premier hôte autorisé
    assert.equal(resolveServerBaseUrl("attacker.org", prodEnv), "https://api.tfarhida.tn");
    console.log("    ✅ Mode production applique HTTPS et respecte strictement la whitelist");

    // ── 6. Test Intégration Upload Local avec En-tête Host Attaquant Spécifié ──
    console.log("  [6/6] Test d'upload réel en local avec tentative d'empoisonnement Host Header...");
    // Sauvegarder les clés Cloudinary actuelles et les vider temporairement pour forcer le stockage local
    const savedCloudName = process.env.CLOUDINARY_CLOUD_NAME;
    process.env.CLOUDINARY_CLOUD_NAME = "";

    try {
      const spoofedHost = "attacker-domain.xyz:1337";
      const uploadResult = await processImageUpload(
        {
          image: `data:image/jpeg;base64,${TINY_JPEG_BASE64}`,
          folder: "activities",
        },
        spoofedHost,
        { email: "test@tfarhida.tn" }
      );

      assert.equal(uploadResult.provider, "local");
      assert.ok(uploadResult.url.startsWith("http://localhost:5000/uploads/"), `L'URL ne doit PAS contenir attacker-domain.xyz. Reçu: ${uploadResult.url}`);
      assert.ok(!uploadResult.url.includes("attacker-domain.xyz"), "L'en-tête malveillant ne doit jamais apparaître dans l'URL");

      if (uploadResult.filename) {
        createdFiles.push(path.join(UPLOADS_DIR, uploadResult.filename));
      }
      console.log(`    ✅ Upload local génère une URL saine : ${uploadResult.url}`);
    } finally {
      process.env.CLOUDINARY_CLOUD_NAME = savedCloudName;
    }

    console.log("\n=======================================================");
    console.log("🎉 TOUS LES TESTS DE SÉCURITÉ UPLOAD (6/6) SONT PASSÉS !");
    console.log("=======================================================\n");
  } finally {
    // Nettoyage des fichiers temporaires créés
    for (const file of createdFiles) {
      try {
        await fs.unlink(file);
      } catch {}
    }
  }
}

runTests().catch((err) => {
  console.error("❌ Échec des tests :", err);
  process.exit(1);
});
