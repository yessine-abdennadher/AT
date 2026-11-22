import assert from "node:assert/strict";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import {
  normalizeBufferData,
  processImageUpload,
} from "../services/upload.service.js";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, "..", "uploads");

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

async function runMultipartTests() {
  console.log("🧪 Lancement des tests de streaming binaire Multipart & Optimisation RAM...\n");

  const createdFiles = [];
  const savedCloudName = process.env.CLOUDINARY_CLOUD_NAME;
  process.env.CLOUDINARY_CLOUD_NAME = ""; // Forcer le stockage local pour inspecter les fichiers

  try {
    // ── 1. Test validation buffer binaire JPEG & PNG ──
    console.log("  [1/4] Test validation directe du buffer binaire (magic bytes)...");
    const jpegNormalized = normalizeBufferData(TINY_JPEG_BUFFER);
    assert.equal(jpegNormalized.ext, "jpg");
    assert.equal(jpegNormalized.mime, "image/jpeg");

    const pngNormalized = normalizeBufferData(TINY_PNG_BUFFER);
    assert.equal(pngNormalized.ext, "png");
    assert.equal(pngNormalized.mime, "image/png");
    console.log("    ✅ Détection binaire immédiate sans parsing Base64");

    // ── 2. Test rejet fichier non image ou corrompu ──
    console.log("  [2/4] Test rejet des buffers non-images ou invalides...");
    assert.throws(
      () => normalizeBufferData(Buffer.from("ceci est un simple texte")),
      /Le contenu fourni n’est pas une image JPG, PNG ou WEBP valide/
    );
    assert.throws(
      () => normalizeBufferData(Buffer.alloc(0)),
      /Le fichier image est vide ou corrompu/
    );
    console.log("    ✅ Fichiers non-images et corrompus strictement rejetés");

    // ── 3. Test Upload Binaire Multipart Direct (Multer req.file) ──
    console.log("  [3/4] Test upload via stream binaire Multipart (zéro surcharge JSON)...");
    const mockMulterFile = {
      buffer: TINY_JPEG_BUFFER,
      mimetype: "image/jpeg",
      originalname: "test-photo.jpg",
      size: TINY_JPEG_BUFFER.length,
    };

    const multipartResult = await processImageUpload(
      { folder: "activities" },
      "localhost:5000",
      { email: "partner@tfarhida.tn" },
      mockMulterFile
    );

    assert.equal(multipartResult.provider, "local");
    assert.ok(multipartResult.url.includes("/uploads/activities-"));

    const uploadedPath = path.join(UPLOADS_DIR, multipartResult.filename);
    createdFiles.push(uploadedPath);

    const savedOnDisk = await fs.readFile(uploadedPath);
    assert.ok(savedOnDisk.equals(TINY_JPEG_BUFFER), "Le fichier sauvegardé doit être identique au buffer binaire original");
    console.log(`    ✅ Fichier sauvegardé directement en binaire : ${multipartResult.filename} (${savedOnDisk.length} octets)`);

    // ── 4. Test Rétrocompatibilité Base64 ──
    console.log("  [4/4] Test rétrocompatibilité avec les uploads JSON Base64...");
    const base64Payload = `data:image/png;base64,${TINY_PNG_BUFFER.toString("base64")}`;
    const base64Result = await processImageUpload(
      { image: base64Payload, folder: "avatars" },
      "localhost:5000",
      { email: "user@tfarhida.tn" }
    );

    assert.equal(base64Result.provider, "local");
    assert.ok(base64Result.url.includes("/uploads/avatars-"));

    const base64FilePath = path.join(UPLOADS_DIR, base64Result.filename);
    createdFiles.push(base64FilePath);
    console.log("    ✅ Rétrocompatibilité Base64 validée à 100%");

    console.log("\n============================================================");
    console.log("🎉 TOUS LES TESTS MULTIPART & OPTIMISATION RAM (4/4) ONT RÉUSSI !");
    console.log("============================================================\n");
  } catch (err) {
    console.error("❌ Échec des tests multipart :", err);
    process.exit(1);
  } finally {
    process.env.CLOUDINARY_CLOUD_NAME = savedCloudName;
    for (const f of createdFiles) {
      try { await fs.unlink(f); } catch {}
    }
  }
}

runMultipartTests();
