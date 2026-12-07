import mongoose from "mongoose";
import { LoyaltyCard } from "../../../../models/LoyaltyCard.js";

export function createMongoLoyaltyRepository() {
  return {
    isConnected: () => mongoose.connection?.readyState === 1,
    async findActiveCardsByUser(userId, limit = 5) {
      if (!userId || mongoose.connection?.readyState !== 1) return [];
      return LoyaltyCard.find({ user: userId })
        .populate(
          "activity",
          "name nameFr nameAr nameEn city cityFr cityAr cityEn locationName rating reviewsCount imageUrl photos loyaltyProgram coordinates phone whatsapp"
        )
        .sort({ updatedAt: -1 })
        .limit(limit)
        .lean();
    },
  };
}
