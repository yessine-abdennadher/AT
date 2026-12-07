import mongoose from "mongoose";
import { Review } from "../../../../models/Review.js";

export function createMongoReviewRepository() {
  return {
    isConnected: () => mongoose.connection?.readyState === 1,
    async findRecentApprovedReviews(activityId, limit = 8) {
      if (!activityId || mongoose.connection?.readyState !== 1) return [];
      return Review.find({ activity: activityId, status: { $ne: "rejected" } })
        .select("rating comment createdAt -_id")
        .sort({ createdAt: -1 })
        .limit(limit)
        .lean();
    },
  };
}
