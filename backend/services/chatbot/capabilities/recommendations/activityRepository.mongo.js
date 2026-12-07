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
  };
}

