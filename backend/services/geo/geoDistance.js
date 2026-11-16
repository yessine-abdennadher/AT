/**
 * Calcul géodésique de précision (Haversine)
 * Détermine la distance exacte en kilomètres entre deux points GPS.
 */

const EARTH_RADIUS_KM = 6371;

const toRadians = (degrees) => (degrees * Math.PI) / 180;

/**
 * Calcule la distance en kilomètres entre deux coordonnées GPS.
 * Retourne null si l'une des coordonnées est invalide.
 */
export const calculateHaversineDistanceKm = (coordA, coordB) => {
  if (
    !coordA ||
    !coordB ||
    !Number.isFinite(coordA.latitude) ||
    !Number.isFinite(coordA.longitude) ||
    !Number.isFinite(coordB.latitude) ||
    !Number.isFinite(coordB.longitude)
  ) {
    return null;
  }

  const lat1 = toRadians(coordA.latitude);
  const lon1 = toRadians(coordA.longitude);
  const lat2 = toRadians(coordB.latitude);
  const lon2 = toRadians(coordB.longitude);

  const dLat = lat2 - lat1;
  const dLon = lon2 - lon1;

  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) * Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  const distance = EARTH_RADIUS_KM * c;
  return Number(distance.toFixed(2));
};

/**
 * Paliers de proximité configurables en km :
 * 1 km : Hyper-proximité (à pied) -> 4 pts
 * 5 km : Proximité immédiate (quartier) -> 3 pts
 * 10 km : Même agglomération -> 2 pts
 * 20 km : Rayon étendu -> 1 pt
 * Au-delà de 20 km : 0 pt
 */
export const getProximityScore = (distanceKm) => {
  if (distanceKm === null || distanceKm === undefined) return 0;
  if (distanceKm <= 1.0) return 4;
  if (distanceKm <= 5.0) return 3;
  if (distanceKm <= 10.0) return 2;
  if (distanceKm <= 20.0) return 1;
  return 0;
};
