import mongoose from "mongoose";
import { User } from "../../../../models/User.js";
import { Activity } from "../../../../models/Activity.js";

export function createMongoUserPreferenceRepository() {
  return {
    isConnected: () => mongoose.connection?.readyState === 1,
    async findUserFavorites(userId) {
      if (!userId || mongoose.connection?.readyState !== 1) return null;
      return User.findById(userId)
        .select("favorites city")
        .populate("favorites", "category city district type amenities tags isOpenNow openingTime closingTime")
        .lean();
    },
    async findApprovedUserFavorites(userId, limit = 20) {
      if (!userId || mongoose.connection?.readyState !== 1) return [];
      const user = await User.findById(userId)
        .select("favorites")
        .populate({
          path: "favorites",
          match: { isApproved: true },
          options: { limit },
        })
        .lean();
      return Array.isArray(user?.favorites) ? user.favorites : [];
    },
    async findSimilarActivities(query, limit = 5) {
      if (mongoose.connection?.readyState !== 1) return [];
      return Activity.find(query).sort({ rating: -1, reviewsCount: -1 }).limit(limit).lean();
    },
  };
}
