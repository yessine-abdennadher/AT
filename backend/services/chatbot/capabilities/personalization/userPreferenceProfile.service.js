import { createMongoUserPreferenceRepository } from "./userPreferenceRepository.mongo.js";
import { isOpenNow } from "../recommendations/activityRanker.service.js";

const profileCache = new Map();
const PROFILE_TTL_MS = 60_000;
const MAX_PROFILE_CACHE = 1000;

function pruneProfileCache() {
  const now = Date.now();
  for (const [k, entry] of profileCache) {
    if (now >= entry.expiresAt) profileCache.delete(k);
  }
  while (profileCache.size >= MAX_PROFILE_CACHE) {
    const oldestKey = profileCache.keys().next().value;
    if (oldestKey === undefined) break;
    profileCache.delete(oldestKey);
  }
}

export function invalidateUserPreferenceProfile(userId) {
  if (!userId) return;
  profileCache.delete(String(userId));
}

export async function loadUserPreferenceProfile(userId, { repository = createMongoUserPreferenceRepository() } = {}) {
  if (!userId || !repository.isConnected?.()) return null;
  const key = String(userId);
  const cached = profileCache.get(key);
  if (cached && Date.now() < cached.expiresAt) return cached.value;

  try {
    const user = await repository.findUserFavorites(key);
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
    pruneProfileCache();
    profileCache.set(key, { value, expiresAt: Date.now() + PROFILE_TTL_MS });
    return value;
  } catch {
    return null;
  }
}

export async function getUserFavoriteActivities({ userId, openNowOnly = false, limit = 5, repository = createMongoUserPreferenceRepository() } = {}) {
  if (!userId || !repository.isConnected?.()) return [];
  const list = await repository.findApprovedUserFavorites(userId, 20);
  const filtered = openNowOnly
    ? list.filter((a) => isOpenNow(a) === true || (isOpenNow(a) === null && a.isOpenNow === true))
    : list;
  return filtered.slice(0, limit);
}

export async function findSimilarToFavorites({ userProfile, limit = 5, repository = createMongoUserPreferenceRepository() } = {}) {
  if (!userProfile || !repository.isConnected?.()) return [];
  const query = { isApproved: true };
  const excludeIds = [...(userProfile.favoriteIds || [])];
  if (excludeIds.length) query._id = { $nin: excludeIds };
  if (userProfile.preferredCategories?.length) query.category = { $in: userProfile.preferredCategories };
  if (userProfile.preferredCities?.length) query.city = { $in: userProfile.preferredCities };

  return repository.findSimilarActivities(query, limit);
}
