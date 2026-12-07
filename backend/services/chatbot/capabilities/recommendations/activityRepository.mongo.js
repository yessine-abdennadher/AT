import mongoose from "mongoose";

/**
 * Dépôt Mongo par défaut. Retourne [] si la base n'est pas connectée
 * (évite le buffering Mongoose en tests/hors-ligne).
 */
export function createMongoActivityRepository() {
  return {
    isConnected: () => mongoose.connection?.readyState === 1,
    async find(query, limit = 40, { userCoords = null, nearMe = false } = {}) {
      if (mongoose.connection.readyState !== 1) return [];
      const actModule = await import("../../../../models/Activity.js");
      const Activity = actModule.Activity || actModule.default;
      const mongoQuery = { isApproved: true, ...query };
      const lat = Number(userCoords?.latitude ?? userCoords?.lat);
      const lng = Number(userCoords?.longitude ?? userCoords?.lng ?? userCoords?.lon);
      if (nearMe && Number.isFinite(lat) && Number.isFinite(lng)) {
        mongoQuery.geoPoint = {
          $nearSphere: {
            $geometry: { type: "Point", coordinates: [lng, lat] },
          },
        };
      }
      return Activity.find(mongoQuery).limit(limit).lean();
    },
    async findByNeighborhood(neighQuery, limit = 10) {
      if (mongoose.connection.readyState !== 1) return [];
      const actModule = await import("../../../../models/Activity.js");
      const Activity = actModule.Activity || actModule.default;
      return Activity.find(neighQuery)
        .populate("createdBy", "name role establishmentName")
        .sort({ rating: -1, _id: 1 })
        .limit(limit)
        .lean();
    },
    async findById(id) {
      if (mongoose.connection.readyState !== 1 || !id) return null;
      const actModule = await import("../../../../models/Activity.js");
      const Activity = actModule.Activity || actModule.default;
      return Activity.findOne({ _id: id, isApproved: true }).lean().catch(() => null);
    },
    async findByName(rawText) {
      if (mongoose.connection.readyState !== 1 || typeof rawText !== "string") return null;
      const cleaned = rawText
        .replace(/^(?:donne(?:-moi)?|montre(?:-moi)?|quel(?:le)?s?\s+(?:est|sont)|c\s*est\s+quoi|qu\s*est\s+ce\s+que\s+tu\s+penses\s+de|ton\s+avis\s+sur|les\s+avis(?:\s+des\s+(?:users|clients|utilisateurs))?\s+(?:de|du|sur)|le\s+menu\s+(?:de|du)|menu\s+(?:de|du)|horaires?\s+(?:de|du)|adresse\s+(?:de|du)|contact\s+(?:de|du)|chrayek\s+fi|chnowa\s+ray(?:ek| ennes)\s+fi|شنوة\s+رايك\s+في|آراء\s+(?:الناس|المستخدمين)\s+في|منيو)\s+/iu, "")
        .replace(/^(?:du|de\s+la|de\s+l'|de|des|le|la|l'|un|une|ce|cet|cette)\s+/iu, "")
        .replace(/^(?:restaurant|resto|caf[eé]|9ahwa|lieu|endroit)\s+(?:du|de\s+la|de\s+l'|de|le|la|l')?\s*/iu, "")
        .replace(/[?!.،؟]+$/g, "")
        .trim();
      if (cleaned.length < 3) return null;
      const esc = cleaned.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const rx = new RegExp(esc, "i");
      const actModule = await import("../../../../models/Activity.js");
      const Activity = actModule.Activity || actModule.default;
      const candidates = await Activity.find({
        isApproved: true,
        $or: [{ name: rx }, { nameFr: rx }, { nameAr: rx }, { nameEn: rx }],
      })
        .limit(5)
        .lean();
      if (!candidates.length) return null;
      const needle = cleaned.toLowerCase();
      return candidates
        .map((c) => {
          const names = [c.name, c.nameFr, c.nameAr, c.nameEn].filter(Boolean).map((n) => String(n).toLowerCase());
          let score = Number(c.rating) || 0;
          if (names.some((n) => n === needle)) score += 10;
          else if (names.some((n) => n.startsWith(needle))) score += 5;
          else if (names.some((n) => n.includes(needle))) score += 2;
          return { c, score };
        })
        .sort((a, b) => b.score - a.score)[0].c;
    },
  };
}

