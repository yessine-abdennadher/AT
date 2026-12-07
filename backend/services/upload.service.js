import crypto from "crypto";
import fs from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";
import { resolveServerBaseUrl } from "../config/runtimeConfig.js";

export { resolveServerBaseUrl };

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const UPLOADS_DIR = path.join(__dirname, "..", "uploads");
const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
const MAX_PIXEL_DIMENSION = 4096;

/**
 * Extrait les dimensions réelles (largeur, hauteur) depuis les en-têtes binaires
 * Protège contre les bombes de décompression (Pixel Flood / Decompression Bombs)
 */
export const extractImageDimensions = (buffer, mime) => {
  if (!Buffer.isBuffer(buffer) || buffer.length < 24) return null;

  try {
    // 1. PNG : Chunk IHDR commence à l'octet 12
    if (mime === "image/png" && buffer.length >= 24) {
      if (buffer.subarray(12, 16).toString("ascii") === "IHDR") {
        const width = buffer.readUInt32BE(16);
        const height = buffer.readUInt32BE(20);
        return { width, height };
      }
    }

    // 2. JPEG : Recherche des marqueurs SOF0 (0xFFC0), SOF1 (0xFFC1), SOF2 (0xFFC2)
    if (mime === "image/jpeg" && buffer[0] === 0xff && buffer[1] === 0xd8) {
      for (let i = 2; i < buffer.length - 8; i++) {
        if (buffer[i] === 0xff) {
          const marker = buffer[i + 1];
          if (marker === 0xc0 || marker === 0xc1 || marker === 0xc2) {
            const height = buffer.readUInt16BE(i + 5);
            const width = buffer.readUInt16BE(i + 7);
            if (width > 0 && height > 0) {
              return { width, height };
            }
          }
        }
      }
    }

    // 3. WebP : Formats VP8 (lossy), VP8L (lossless) et VP8X (extended)
    if (mime === "image/webp" && buffer.length >= 30) {
      const type = buffer.subarray(12, 16).toString("ascii");
      if (type === "VP8 " && buffer.length >= 30) {
        const width = buffer.readUInt16LE(26) & 0x3fff;
        const height = buffer.readUInt16LE(28) & 0x3fff;
        return { width, height };
      }
      if (type === "VP8L" && buffer.length >= 25 && buffer[20] === 0x2f) {
        const b0 = buffer[21];
        const b1 = buffer[22];
        const b2 = buffer[23];
        const b3 = buffer[24];
        const width = 1 + (((b1 & 0x3f) << 8) | b0);
        const height = 1 + (((b3 & 0x0f) << 10) | (b2 << 2) | ((b1 & 0xc0) >> 6));
        return { width, height };
      }
      if (type === "VP8X" && buffer.length >= 30) {
        const width = 1 + buffer.readUIntLE(24, 3);
        const height = 1 + buffer.readUIntLE(27, 3);
        return { width, height };
      }
    }
  } catch (err) {
    console.warn("[UploadService] Extraction dimensions ignorée :", err.message);
  }

  return null;
};

export const validatePixelDimensions = (buffer, mime) => {
  const dims = extractImageDimensions(buffer, mime);
  if (dims) {
    if (dims.width > MAX_PIXEL_DIMENSION || dims.height > MAX_PIXEL_DIMENSION) {
      const error = new Error(
        `La résolution de l’image (${dims.width}x${dims.height}px) dépasse la limite maximale autorisée de ${MAX_PIXEL_DIMENSION}x${MAX_PIXEL_DIMENSION}px.`
      );
      error.statusCode = 400;
      throw error;
    }
  }
  return dims;
};

const normalizeImageData = (input) => {
  const match = input.match(/^data:(image\/(?:jpeg|png|webp));base64,([a-zA-Z0-9+/]+={0,2})$/);
  const base64 = match ? match[2] : input;
  if (!/^[a-zA-Z0-9+/]+={0,2}$/.test(base64) || base64.length % 4 !== 0) {
    const error = new Error("L’image doit être encodée en base64 valide.");
    error.statusCode = 400;
    throw error;
  }
  const estimatedBytes = Math.floor((base64.length * 3) / 4) - (base64.endsWith("==") ? 2 : base64.endsWith("=") ? 1 : 0);
  if (!estimatedBytes || estimatedBytes > MAX_IMAGE_BYTES) {
    const error = new Error("L’image doit faire 5 Mo maximum.");
    error.statusCode = 413;
    throw error;
  }

  const buffer = Buffer.from(base64, "base64");
  const signatures = [
    { mime: "image/jpeg", ext: "jpg", valid: buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
    { mime: "image/png", ext: "png", valid: buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
    { mime: "image/webp", ext: "webp", valid: buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP" },
  ];
  const detected = signatures.find((signature) => signature.valid);
  if (!detected || (match && match[1] !== detected.mime)) {
    const error = new Error("Le contenu fourni n’est pas une image JPG, PNG ou WEBP valide.");
    error.statusCode = 400;
    throw error;
  }

  // Contrôle strict de la résolution pour bloquer les Pixel Floods
  validatePixelDimensions(buffer, detected.mime);

  return { buffer, ext: detected.ext, dataUri: `data:${detected.mime};base64,${base64}` };
};

export const normalizeBufferData = (buffer) => {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) {
    const error = new Error("Le fichier image est vide ou corrompu.");
    error.statusCode = 400;
    throw error;
  }
  if (buffer.length > MAX_IMAGE_BYTES) {
    const error = new Error("L’image doit faire 5 Mo maximum.");
    error.statusCode = 413;
    throw error;
  }

  const signatures = [
    { mime: "image/jpeg", ext: "jpg", valid: buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff },
    { mime: "image/png", ext: "png", valid: buffer.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) },
    { mime: "image/webp", ext: "webp", valid: buffer.toString("ascii", 0, 4) === "RIFF" && buffer.toString("ascii", 8, 12) === "WEBP" },
  ];
  const detected = signatures.find((signature) => signature.valid);
  if (!detected) {
    const error = new Error("Le contenu fourni n’est pas une image JPG, PNG ou WEBP valide.");
    error.statusCode = 400;
    throw error;
  }

  // Contrôle strict de la résolution pour bloquer les Pixel Floods
  validatePixelDimensions(buffer, detected.mime);

  return {
    buffer,
    ext: detected.ext,
    mime: detected.mime,
    dataUri: `data:${detected.mime};base64,${buffer.toString("base64")}`,
  };
};

// S'assurer que le dossier uploads existe
async function ensureUploadsDir() {
  try {
    await fs.mkdir(UPLOADS_DIR, { recursive: true });
  } catch (err) {
    console.error("[UploadService] Erreur création dossier uploads:", err.message);
  }
}
ensureUploadsDir();

/**
 * Upload vers Cloudinary via API REST directe (ne nécessite pas de dépendance native externe)
 */
async function uploadToCloudinary(base64Data, folder = "tfarhida") {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret) {
    return null; // Cloudinary non configuré
  }

  const timestamp = Math.round(Date.now() / 1000);
  const paramsToSign = `folder=${folder}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

  const formData = new URLSearchParams();
  formData.append("file", base64Data);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("folder", folder);
  formData.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/upload`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formData.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.warn("[UploadService] Échec Cloudinary REST:", errorText);
    return null;
  }

  const result = await response.json();
  let optimizedUrl = result.secure_url || result.url;
  // Injection automatique de f_auto,q_auto pour compression intelligente et format moderne (WebP/AVIF)
  if (optimizedUrl && optimizedUrl.includes("/upload/")) {
    optimizedUrl = optimizedUrl.replace("/upload/", "/upload/f_auto,q_auto/");
  }

  return {
    url: optimizedUrl,
    publicId: result.public_id,
    provider: "cloudinary",
  };
}

/**
 * Extrait le public_id d'une URL Cloudinary
 */
export function extractCloudinaryPublicId(url) {
  if (typeof url !== "string" || !url.includes("cloudinary.com")) return null;
  const uploadIndex = url.indexOf("/upload/");
  if (uploadIndex === -1) return null;

  let pathAfterUpload = url.substring(uploadIndex + "/upload/".length);
  pathAfterUpload = pathAfterUpload.split("?")[0].split("#")[0];

  const segments = pathAfterUpload.split("/");
  const isVersionOrTransform = (seg) => {
    return (
      /^v\d+$/.test(seg) ||
      seg.includes(",") ||
      /^(?:[a-z]{1,3}_[a-zA-Z0-9_-]+)$/.test(seg) ||
      seg === "f_auto,q_auto"
    );
  };

  while (segments.length > 0 && isVersionOrTransform(segments[0])) {
    segments.shift();
  }

  if (segments.length === 0) return null;

  const rawPath = segments.join("/");
  const lastDot = rawPath.lastIndexOf(".");
  if (lastDot !== -1 && lastDot > rawPath.lastIndexOf("/")) {
    return rawPath.substring(0, lastDot);
  }
  return rawPath;
}

/**
 * Supprime une image hébergée sur Cloudinary via son public_id
 */
export async function deleteFromCloudinary(publicId) {
  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  if (!cloudName || !apiKey || !apiSecret || !publicId) {
    return false;
  }

  const timestamp = Math.round(Date.now() / 1000);
  const paramsToSign = `public_id=${publicId}&timestamp=${timestamp}${apiSecret}`;
  const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

  const formData = new URLSearchParams();
  formData.append("public_id", publicId);
  formData.append("api_key", apiKey);
  formData.append("timestamp", String(timestamp));
  formData.append("signature", signature);

  const response = await fetch(`https://api.cloudinary.com/v1_1/${cloudName}/image/destroy`, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: formData.toString(),
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.warn("[UploadService] Échec suppression Cloudinary:", errorText);
    return false;
  }

  const result = await response.json();
  return result.result === "ok";
}

/**
 * Supprime un fichier image local du dossier backend/uploads/
 */
export async function deleteFromLocal(urlOrPath) {
  if (typeof urlOrPath !== "string") return false;
  let filename = "";

  if (urlOrPath.includes("/uploads/")) {
    const parts = urlOrPath.split("/uploads/");
    filename = parts[parts.length - 1].split("?")[0].split("#")[0];
  } else {
    filename = path.basename(urlOrPath);
  }

  // Sécurité anti-traversée de répertoire : validation stricte du nom de fichier
  if (!/^[a-zA-Z0-9_-]+\.(jpg|jpeg|png|webp)$/i.test(filename)) {
    return false;
  }

  const filePath = path.join(UPLOADS_DIR, filename);

  try {
    await fs.unlink(filePath);
    return true;
  } catch (err) {
    if (err.code !== "ENOENT") {
      console.warn("[UploadService] Erreur suppression locale :", err.message);
    }
    return false;
  }
}

/**
 * Supprime une image par son URL (Cloudinary ou local)
 */
export async function deleteImageByUrl(url) {
  if (!url || typeof url !== "string") return false;

  // 1. Cloudinary
  if (url.includes("cloudinary.com")) {
    const publicId = extractCloudinaryPublicId(url);
    if (publicId) {
      return await deleteFromCloudinary(publicId);
    }
    return false;
  }

  // 2. Fichier local (/uploads/...)
  if (url.includes("/uploads/")) {
    return await deleteFromLocal(url);
  }

  return false;
}

/**
 * Planifie le nettoyage asynchrone d'une ou plusieurs URLs sans bloquer la requête HTTP
 */
export function scheduleImagesCleanup(urls = []) {
  const list = (Array.isArray(urls) ? urls : [urls]).filter(
    (u) => typeof u === "string" && u.trim() && (u.includes("cloudinary.com") || u.includes("/uploads/"))
  );
  if (!list.length) return;

  setImmediate(async () => {
    for (const imgUrl of list) {
      try {
        await deleteImageByUrl(imgUrl);
      } catch (err) {
        console.warn("[UploadService] Erreur nettoyage asynchrone image:", err.message);
      }
    }
  });
}

/**
 * Génère une signature signée pour le Direct Signed Upload vers Cloudinary
 * (Permet à l'application mobile d'uploader directement sans transiter par la RAM Node.js)
 */
export function generateUploadSignature(folder = "activities") {
  const sanitizedFolder = String(folder || "activities").trim();
  if (!["activities", "avatars"].includes(sanitizedFolder)) {
    const error = new Error("Dossier d’image invalide.");
    error.statusCode = 400;
    throw error;
  }

  const cloudName = process.env.CLOUDINARY_CLOUD_NAME?.trim();
  const apiKey = process.env.CLOUDINARY_API_KEY?.trim();
  const apiSecret = process.env.CLOUDINARY_API_SECRET?.trim();

  // Si Cloudinary est configuré : mode direct vers le CDN
  if (cloudName && apiKey && apiSecret) {
    const timestamp = Math.round(Date.now() / 1000);
    const targetFolder = `tfarhida/${sanitizedFolder}`;
    const transformation = "c_limit,w_2048,h_2048";

    // Les paramètres doivent être triés par ordre alphabétique pour la signature Cloudinary
    const paramsToSign = `folder=${targetFolder}&timestamp=${timestamp}&transformation=${transformation}${apiSecret}`;
    const signature = crypto.createHash("sha1").update(paramsToSign).digest("hex");

    return {
      mode: "cloudinary_direct",
      uploadUrl: `https://api.cloudinary.com/v1_1/${cloudName}/image/upload`,
      apiKey,
      timestamp,
      signature,
      folder: targetFolder,
      transformation,
    };
  }

  // Fallback dev local si Cloudinary non configuré
  return {
    mode: "local_multipart",
    uploadUrl: "/api/upload/image",
    folder: sanitizedFolder,
  };
}

/**
 * Sauvegarde locale dans le dossier backend/uploads/
 */
async function saveLocally(imageData, reqHost, folder = "activities") {
  await ensureUploadsDir();
  const buffer = imageData.buffer;
  const ext = imageData.ext;

  // Nettoyage strict du nom de dossier contre les traversées de répertoire
  const sanitizedFolder = String(folder || "activities").replace(/[^a-zA-Z0-9_-]/g, "");
  const uniqueId = crypto.randomUUID();
  const filename = `${sanitizedFolder}-${uniqueId}.${ext}`;
  const filePath = path.join(UPLOADS_DIR, filename);

  await fs.writeFile(filePath, buffer);

  // Construction de l'URL publique canonique protégée contre le Host Header Poisoning
  const baseUrl = resolveServerBaseUrl(reqHost);
  const url = `${baseUrl}/uploads/${filename}`;

  return {
    url,
    filename,
    provider: "local",
  };
}

/**
 * Point d'entrée principal pour traiter l'upload d'image (supporte Multipart direct et Base64)
 */
export async function processImageUpload(data = {}, reqHost = "", user = null, file = null) {
  const folder = (data.folder || "activities").trim();

  if (!["activities", "avatars"].includes(folder)) {
    const error = new Error("Dossier d’image invalide.");
    error.statusCode = 400;
    throw error;
  }

  let normalizedImage;

  // 1. Priorité au streaming binaire Multipart (Multer) - Évite les pics de RAM JSON/Base64
  if (file && file.buffer) {
    normalizedImage = normalizeBufferData(file.buffer);
  } else if (data.image && typeof data.image === "string") {
    // 2. Repli Base64 pour compatibilité ascendante
    normalizedImage = normalizeImageData(data.image);
  } else {
    const error = new Error("Aucune image valide fournie (fichier multipart ou base64 requis).");
    error.statusCode = 400;
    throw error;
  }

  const isProduction = process.env.NODE_ENV === "production";
  const hasCloudinaryConfig = Boolean(
    process.env.CLOUDINARY_CLOUD_NAME?.trim() &&
    process.env.CLOUDINARY_API_KEY?.trim() &&
    process.env.CLOUDINARY_API_SECRET?.trim()
  );

  if (isProduction && !hasCloudinaryConfig) {
    const error = new Error("Le service Cloudinary est obligatoire en production mais n'est pas configuré.");
    error.statusCode = 503;
    throw error;
  }

  // 1. Tenter l'upload Cloudinary si configuré
  if (hasCloudinaryConfig) {
    try {
      const cloudinaryResult = await uploadToCloudinary(normalizedImage.dataUri, `tfarhida/${folder}`);
      if (cloudinaryResult) {
        console.log(`[UploadService] ✅ Image uploadée sur Cloudinary par ${user?.email || 'anonyme'}: ${cloudinaryResult.url}`);
        return cloudinaryResult;
      }
      if (isProduction) {
        const error = new Error("Échec de l'upload Cloudinary en production.");
        error.statusCode = 502;
        throw error;
      }
    } catch (cloudErr) {
      if (isProduction) {
        throw cloudErr;
      }
      console.warn("[UploadService] Erreur Cloudinary, basculement local :", cloudErr.message);
    }
  }

  // 2. Basculement sur stockage local sécurisé en développement
  const localResult = await saveLocally(normalizedImage, reqHost, folder);
  console.log(`[UploadService] 💾 Image stockée localement par ${user?.email || 'anonyme'}: ${localResult.url}`);
  return localResult;
}

export async function userOwnsActivityImage(userId, cleanUrl) {
  if (!userId || !cleanUrl) return false;
  const { Activity } = await import("../models/Activity.js");
  return Boolean(
    await Activity.exists({
      createdBy: userId,
      $or: [
        { imageUrl: cleanUrl },
        { image: cleanUrl },
        { photos: cleanUrl },
        { "events.image": cleanUrl },
        { "menu.image": cleanUrl },
      ],
    })
  );
}
