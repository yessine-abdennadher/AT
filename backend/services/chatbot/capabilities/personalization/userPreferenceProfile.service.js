import mongoose from "mongoose";
import { User } from "../../../../models/User.js";
import { Activity } from "../../../../models/Activity.js";
import { isOpenNow } from "../recommendations/activityRanker.service.js";

const profileCache = new Map();
const PROFILE_TTL_MS = 60_000;

export async function loadUserPreferenceProfile(userId) {
  if (!userId || mongoose.connection?.readyState !== 1) return null;
  const key = String(userId);
  const cached = profileCache.get(key);
  if (cached && Date.now() < cached.expiresAt) return cached.value;

  try {
    const user = await User.findById(key)
      .select("favorites city")
      .populate("favorites", "category city district type amenities tags isOpenNow openingTime closingTime")
      .lean();
    if (!user) return null;

    const favorites = Array.isArray(user.favorites) ? user.favorites : [];
    const favoriteIds = new Set(favorites.map((f) => String(f._id || f)));
    const catCount = new Map();
    const cityCount = new Map();

    for (const fav of favorites) {
      if (fav?.category) catCount.set(fav.category, (catCount.get(fav.category) || 0) + 1);
      if (fav?.city) cityCount.set(fav.city, (cityCount.get(fav.city) || 0) + 1);
    }

    const preferredCategories = [...catCount.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    const preferredCities = [...cityCount.entries()].sort((a, b) => b[1] - a[1]).map(([c]) => c);
    if (!preferredCities.length && user.city) preferredCities.push(user.city);

    const value = { favoriteIds, preferredCategories, preferredCities };
    profileCache.set(key, { value, expiresAt: Date.now() + PROFILE_TTL_MS });
    return value;
  } catch {
    return null;
  }
}

export async function getUserFavoriteActivities({ userId, openNowOnly = false, limit = 5 } = {}) {
  if (!userId || mongoose.connection?.readyState !== 1) return [];
  const user = await User.findById(userId)
    .select("favorites")
    .populate({
      path: "favorites",
      match: { isApproved: true },
      options: { limit: 20 },
    })
    .lean();
  const list = Array.isArray(user?.favorites) ? user.favorites : [];
  const filtered = openNowOnly
    ? list.filter((a) => isOpenNow(a) === true || (isOpenNow(a) === null && a.isOpenNow === true))
    : list;
  return filtered.slice(0, limit);
}

export async function findSimilarToFavorites({ userProfile, limit = 5 } = {}) {
  if (!userProfile || mongoose.connection?.readyState !== 1) return [];
  const query = { isApproved: true };
  const excludeIds = [...(userProfile.favoriteIds || [])];
  if (excludeIds.length) query._id = { $nin: excludeIds };
  if (userProfile.preferredCategories?.length) query.category = { $in: userProfile.preferredCategories };
  if (userProfile.preferredCities?.length) query.city = { $in: userProfile.preferredCities };

  return Activity.find(query).sort({ rating: -1, reviewsCount: -1 }).limit(limit).lean();
}
