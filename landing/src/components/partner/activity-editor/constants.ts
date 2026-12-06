import type { PartnerTier } from '../../../services/partnerService';

export const TUNISIAN_CITIES = [
  'Sfax',
  'Tunis',
  'Sousse',
  'Ariana',
  'Ben Arous',
  'Manouba',
  'Nabeul',
  'Hammamet',
  'Monastir',
  'Mahdia',
  'Bizerte',
  'Djerba',
  'Médenine',
  'Gabès',
  'Kairouan',
  'Gafsa',
  'Tozeur',
  'Kébili',
  'Tataouine',
  'Béja',
  'Jendouba',
  'Le Kef',
  'Siliana',
  'Sidi Bouzid',
  'Kasserine',
  'Zaghouan',
] as const;

export const PARTNER_CATEGORIES = [
  { key: 'food', label: 'Restaurant & Gastronomie', defaultType: 'restaurant' as const },
  { key: 'relax', label: 'Café & Salon de thé', defaultType: 'cafe' as const },
  { key: 'fun', label: 'Loisirs & Jeux', defaultType: 'activity' as const },
  { key: 'sport', label: 'Sport & Fitness', defaultType: 'activity' as const },
  { key: 'outdoor', label: 'Plein Air & Mer', defaultType: 'activity' as const },
  { key: 'creative', label: 'Culture & Créatif', defaultType: 'activity' as const },
  { key: 'music', label: 'Musique & Soirées', defaultType: 'activity' as const },
] as const;

export const PARTNER_AMENITIES = [
  { key: 'wifi', label: 'Wi-Fi haut débit' },
  { key: 'terrace', label: 'Terrasse / Plein air' },
  { key: 'parking', label: 'Parking dédié' },
  { key: 'card_payment', label: 'Paiement Carte / TPE' },
  { key: 'sports_broadcast', label: 'Diffusion Matchs / Sport' },
  { key: 'coworking', label: 'Prises & Espace travail' },
  { key: 'kids_friendly', label: 'Espace Famille' },
  { key: 'chicha', label: 'Espace Chicha' },
  { key: 'accessible', label: 'Accès PMR' },
  { key: 'pets_friendly', label: 'Animaux bienvenus' },
] as const;

export const OPEN_DAYS_OPTIONS = [
  'Tous les jours',
  'Lun - Sam',
  'Lun - Ven',
  'Week-end uniquement',
] as const;

export const MAX_PHOTOS_BY_TIER: Record<PartnerTier, number> = {
  standard: 1,
  pro: 5,
  premium: 10,
};

/**
 * Supprime le préfixe +216 / 00216 pour manipuler uniquement les chiffres locaux.
 */
export function strip216(phoneStr?: string): string {
  if (!phoneStr) return '';
  return phoneStr
    .replace(/^\+?216\s*/, '')
    .replace(/^00216\s*/, '')
    .trim();
}

export function sanitizeLocalPhone(raw: string): string {
  return raw
    .replace(/^\+?216\s*/, '')
    .replace(/^00216\s*/, '')
    .replace(/[^\d\s]/g, '')
    .slice(0, 12);
}
