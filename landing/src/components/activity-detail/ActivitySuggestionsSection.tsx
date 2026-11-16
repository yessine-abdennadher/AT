import React, { useEffect, useRef, useState, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Sparkles, MapPin, Star, Compass, Tag, Award, ChevronLeft, ChevronRight } from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { fetchActivityExplorerData } from '../../services/activityApi';
import { useLanguage } from '../../context/LanguageContext';
import { FavoriteButton } from '../ui/FavoriteButton';

interface ActivitySuggestionsSectionProps {
  currentActivity: DemoActivity;
}

const cleanGeoString = (str = ''): string =>
  String(str || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim()
    .toLowerCase();

/**
 * Normalisation géographique utilisant les alias tunisiens courants
 */
export const normalizeCity = (cityStr = ''): string => {
  const clean = cleanGeoString(cityStr);

  const cityMap: Record<string, string> = {
    sfax: 'sfax',
    'صفاقس': 'sfax',
    'sakiet ezzit': 'sfax',
    'ساقية الزيت': 'sfax',
    'sakiet eddaier': 'sfax',
    'ساقية الدائر': 'sfax',
    tunis: 'tunis',
    'تونس': 'tunis',
    marsa: 'tunis',
    'المرسى': 'tunis',
    carthage: 'tunis',
    'قرطاج': 'tunis',
    sousse: 'sousse',
    'سوسة': 'sousse',
    kantaoui: 'sousse',
    'القنطاوي': 'sousse',
    bizerte: 'bizerte',
    'بنزرت': 'bizerte',
    djerba: 'djerba',
    'جربة': 'djerba',
    nabeul: 'nabeul',
    'نابل': 'nabeul',
    hammamet: 'hammamet',
    'الحمامات': 'hammamet',
    monastir: 'monastir',
    'المنستير': 'monastir',
    mahdia: 'mahdia',
    'المهدية': 'mahdia',
    gafsa: 'gafsa',
    'قفصة': 'gafsa',
    gabes: 'gabes',
    'قابس': 'gabes',
    'sidi bouzid': 'sidi_bouzid',
    'سيدي بوزيد': 'sidi_bouzid',
    tozeur: 'tozeur',
    'توزر': 'tozeur',
  };

  for (const [key, canonical] of Object.entries(cityMap)) {
    if (clean.includes(key)) return canonical;
  }
  return clean;
};

const toRadians = (deg: number) => (deg * Math.PI) / 180;

export const calculateHaversineDistanceKm = (
  coordA?: { latitude?: number; longitude?: number },
  coordB?: { latitude?: number; longitude?: number }
): number | null => {
  if (
    !coordA ||
    !coordB ||
    typeof coordA.latitude !== 'number' ||
    typeof coordA.longitude !== 'number' ||
    typeof coordB.latitude !== 'number' ||
    typeof coordB.longitude !== 'number'
  ) {
    return null;
  }

  const R = 6371;
  const dLat = toRadians(coordB.latitude - coordA.latitude);
  const dLon = toRadians(coordB.longitude - coordA.longitude);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRadians(coordA.latitude)) *
      Math.cos(toRadians(coordB.latitude)) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);

  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Number((R * c).toFixed(1));
};

const isPromoValid = (activity: DemoActivity): boolean => {
  if (!activity.promotion?.isPromo || activity.promotion.discountPercent <= 0) return false;
  if (!activity.promotion.validUntil) return true;
  const expiry = Date.parse(activity.promotion.validUntil);
  return Number.isNaN(expiry) || expiry >= Date.now();
};

const hasUpcomingEvents = (activity: DemoActivity): boolean => {
  if (!activity.events || !Array.isArray(activity.events) || activity.events.length === 0) return false;
  return activity.events.some((e) => {
    if (!e || !e.date) return true;
    const parsed = Date.parse(e.date);
    return Number.isNaN(parsed) || parsed >= Date.now() - 24 * 60 * 60 * 1000;
  });
};

export const computeBayesianRating = (rating = 0, reviewCount = 0, m = 5, C = 3.8): number => {
  const v = Math.max(0, Number(reviewCount) || 0);
  const R = Math.max(0, Math.min(5, Number(rating) || 0));
  if (v === 0) return 0;
  return (v / (v + m)) * R + (m / (v + m)) * C;
};

const isColdStartActivity = (candidate: DemoActivity): boolean => {
  if (!candidate) return false;
  return Boolean((candidate as any).isNew);
};

const diversifySuggestions = (items: { item: DemoActivity; score: number }[]): DemoActivity[] => {
  const categoryCounts: Record<string, number> = {};
  const primary: DemoActivity[] = [];
  const secondary: DemoActivity[] = [];

  for (const { item } of items) {
    const cat = item.category || 'other';
    const count = categoryCounts[cat] || 0;
    if (count < 3) {
      categoryCounts[cat] = count + 1;
      primary.push(item);
    } else {
      secondary.push(item);
    }
  }
  return [...primary, ...secondary];
};

/**
 * Algorithme Hybride Intelligent Hamla (Suggestions de Détail) :
 * 1. Filtrage Strict Géographique Pré-Scoring (P0) : Zéro fuite vers d'autres villes
 * 2. Pilier Affinité Thématique & Budget : Même Catégorie (+12 pts), Même Type (+8 pts), Budget proche (+6 pts) = max 26 pts
 * 3. Pilier Qualité & Preuve Sociale : Note Bayésienne + Volume d'avis + Cold start = max 20 pts
 * 4. Pilier Engagement Réel Normalisé (P1) : Log2(whatsapp + 1)*2 (+6 max) + Log10(views + 1)*1.5 (+3 max) = max 9 pts
 * 5. Pilier Temporalité Réelle (P0) : Ouvert maintenant strict (+6 pts), Secours électrique (+4 pts) OU Événements (+6 pts) = max 10 pts
 * 6. Pilier Fraîcheur & Live Réel (P0) : Promo active vérifiée = max 6 pts
 * 7. Boost Partenaire Rééquilibré (P1) : Premium (+8 pts), Pro (+4 pts), Standard (0 pt) avec garde-fou strict rating >= 3.5 et >= 1 avis
 * 8. Diversification Post-Scoring (P2) : Max 3 établissements par catégorie dans le rail
 * Total théorique maximal : 79 pts
 */
export function computeSuggestionScore(current: DemoActivity, candidate: DemoActivity): number {
  let score = 0;

  // 1. Pilier Pertinence Thématique, Budget & Distance (max 26 pts)
  if (candidate.category === current.category) {
    score += 12;
  }
  if (current.type && candidate.type && candidate.type === current.type) {
    score += 8;
  }
  if (Math.abs((candidate.price || 0) - (current.price || 0)) <= 15) {
    score += 4;
  }

  // Calcul GPS de proximité
  const distanceKm = calculateHaversineDistanceKm(current.coordinates, candidate.coordinates);
  if (distanceKm !== null) {
    if (distanceKm <= 2.0) score += 2;
    else if (distanceKm <= 6.0) score += 1;
  }

  // 2. Pilier Qualité & Preuve Sociale (max 20 pts)
  const currentRating = typeof candidate.rating === 'number' ? candidate.rating : 0;
  const reviewsCount = typeof candidate.reviewCount === 'number' ? candidate.reviewCount : 0;
  const bayesianRating = computeBayesianRating(currentRating, reviewsCount);
  const ratingScore = Math.min(15, bayesianRating * 3);
  const reviewsBonus = Math.min(5, Math.log10(reviewsCount + 1) * 2.5);
  const coldStartBonus = isColdStartActivity(candidate) && reviewsCount < 3 ? 3 : 0;
  score += Math.min(20, ratingScore + reviewsBonus + coldStartBonus);

  // 3. Pilier Engagement Réel Normalisé (max 9 pts - P1)
  const whatsappClicks = candidate.analytics?.whatsappClicks || 0;
  const viewsCount = candidate.analytics?.viewsCount || 0;
  const engagementScore =
    Math.min(6, Math.log2(whatsappClicks + 1) * 2) +
    Math.min(3, Math.log10(viewsCount + 1) * 1.5);
  score += engagementScore;

  // 4. Pilier Temporalité Réelle (max 10 pts - P0)
  if (candidate.isOpenNow === true) {
    score += 6;
    if (candidate.lightingActive || candidate.hasPowerBackup) {
      score += 4;
    }
  } else if (hasUpcomingEvents(candidate)) {
    score += 6;
    if (candidate.lightingActive || candidate.hasPowerBackup) {
      score += 4;
    }
  }

  // 5. Pilier Fraîcheur & Live Réel (max 6 pts - P0 : vérification de date d'expiration)
  if (isPromoValid(candidate)) {
    score += 6;
  }

  // 6. Pilier Abonnement Partenaire Rééquilibré (max 8 pts - P1)
  const isQualityAcceptable = Number.isFinite(currentRating) && currentRating >= 3.5 && reviewsCount >= 1;
  if (isQualityAcceptable) {
    if (candidate.partnerTier === 'premium' || candidate.isFeatured) {
      score += 8;
    } else if (candidate.partnerTier === 'pro') {
      score += 4;
    }
  }

  return score;
}

export const ActivitySuggestionsSection: React.FC<ActivitySuggestionsSectionProps> = ({
  currentActivity,
}) => {
  const navigate = useNavigate();
  const { language, isRTL } = useLanguage();
  const [suggestions, setSuggestions] = useState<DemoActivity[]>([]);
  const [loading, setLoading] = useState(true);

  const railRef = useRef<HTMLDivElement>(null);
  const [canScrollPrev, setCanScrollPrev] = useState(false);
  const [canScrollNext, setCanScrollNext] = useState(false);

  const checkScrollState = useCallback(() => {
    const el = railRef.current;
    if (!el) return;

    const { scrollLeft, scrollWidth, clientWidth } = el;
    const maxScroll = Math.max(0, scrollWidth - clientWidth - 4);

    if (maxScroll <= 2) {
      setCanScrollPrev(false);
      setCanScrollNext(false);
      return;
    }

    if (isRTL) {
      const abs = Math.abs(scrollLeft);
      setCanScrollPrev(abs < maxScroll);
      setCanScrollNext(abs > 4);
    } else {
      setCanScrollPrev(scrollLeft > 4);
      setCanScrollNext(scrollLeft < maxScroll);
    }
  }, [isRTL]);

  useEffect(() => {
    let alive = true;
    setLoading(true);

    fetchActivityExplorerData(language, { limit: 50 })
      .then((data) => {
        if (!alive) return;
        const candidates = (data.activities || []).filter(
          (item) => item.id && item.id !== currentActivity.id
        );

        // P0 : Filtrage géographique souverain et strict via normalisation canonique
        const currentCityNorm = normalizeCity(currentActivity.city);
        const sameCityCandidates = currentCityNorm
          ? candidates.filter((item) => normalizeCity(item.city) === currentCityNorm)
          : [];

        // Règle d'or : Ne JAMAIS afficher silencieusement Tunis lorsqu'on recherche Sfax
        const candidatePool = currentCityNorm ? sameCityCandidates : candidates;

        const ranked = candidatePool
          .map((item) => ({
            item,
            score: computeSuggestionScore(currentActivity, item),
          }))
          .sort((a, b) => b.score - a.score || (b.item.rating || 0) - (a.item.rating || 0));

        const diversified = diversifySuggestions(ranked).slice(0, 10);
        setSuggestions(diversified);
      })
      .catch(() => {
        if (alive) setSuggestions([]);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [currentActivity, language]);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    checkScrollState();
    el.addEventListener('scroll', checkScrollState, { passive: true });
    window.addEventListener('resize', checkScrollState);

    return () => {
      el.removeEventListener('scroll', checkScrollState);
      window.removeEventListener('resize', checkScrollState);
    };
  }, [checkScrollState, suggestions, loading]);

  const handleScroll = (direction: 'prev' | 'next') => {
    const el = railRef.current;
    if (!el) return;

    const cardStep = Math.max(300, el.clientWidth * 0.72);
    const sign = direction === 'next' ? 1 : -1;
    const scrollDistance = (isRTL ? -1 : 1) * sign * cardStep;

    el.scrollBy({ left: scrollDistance, behavior: 'smooth' });
  };

  if (!loading && suggestions.length === 0) {
    return null;
  }

  const handleOpenSuggestion = (activityId: string) => {
    navigate(`/activites/${encodeURIComponent(activityId)}`);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <section className="activity-suggestions-section" aria-label="Sorties similaires recommandées">
      <div className="activity-suggestions-header">
        <div className="activity-suggestions-header-left">
          <div className="activity-suggestions-eyebrow">
            <Sparkles size={14} aria-hidden="true" />
            <span>Sélection Intelligente Hamla</span>
          </div>
          <h2 className="activity-suggestions-title">
            Vous aimerez aussi à {currentActivity.city || 'proximité'}
          </h2>
          <p className="activity-suggestions-subtitle">
            Des adresses vérifiées dans votre ville, sélectionnées selon vos goûts et nos partenaires privilégiés.
          </p>
        </div>

        <div className="activity-suggestions-nav-btns" aria-label="Navigation suggestions">
          <button
            type="button"
            className="activity-suggestions-nav-btn"
            onClick={() => handleScroll('prev')}
            disabled={!canScrollPrev}
            aria-label={isRTL ? 'Suivant' : 'Précédent'}
            title={isRTL ? 'Suivant' : 'Précédent'}
          >
            {isRTL ? <ChevronRight size={18} aria-hidden="true" /> : <ChevronLeft size={18} aria-hidden="true" />}
          </button>
          <button
            type="button"
            className="activity-suggestions-nav-btn"
            onClick={() => handleScroll('next')}
            disabled={!canScrollNext}
            aria-label={isRTL ? 'Précédent' : 'Suivant'}
            title={isRTL ? 'Précédent' : 'Suivant'}
          >
            {isRTL ? <ChevronLeft size={18} aria-hidden="true" /> : <ChevronRight size={18} aria-hidden="true" />}
          </button>
        </div>
      </div>

      <div
        className="activity-suggestions-rail"
        ref={railRef}
        role="region"
        aria-label="Carrousel de suggestions"
        tabIndex={0}
      >
        {loading ? (
          [1, 2, 3, 4].map((skeleton) => (
            <div key={skeleton} className="activity-suggestion-skeleton" />
          ))
        ) : (
          suggestions.map((item) => {
            const isPremium = item.partnerTier === 'premium' || item.isFeatured;
            const isPro = item.partnerTier === 'pro';
            const hasPromo = isPromoValid(item);
            const distance = calculateHaversineDistanceKm(currentActivity.coordinates, item.coordinates);

            return (
              <article
                key={item.id}
                className={`activity-suggestion-card ${isPremium ? 'is-premium' : ''}`}
                onClick={() => handleOpenSuggestion(item.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleOpenSuggestion(item.id);
                  }
                }}
              >
                <div className="activity-suggestion-image-wrap">
                  <img
                    src={item.imageUrl}
                    alt={item.name}
                    className="activity-suggestion-image"
                    loading="lazy"
                  />
                  <div className="activity-suggestion-fav-wrap" onClick={(e) => e.stopPropagation()}>
                    <FavoriteButton activityId={item.id} />
                  </div>

                  <div className="activity-suggestion-badges-top">
                    {isPremium ? (
                      <span className="activity-suggestion-badge badge-premium">
                        <Award size={12} aria-hidden="true" />
                        <span>Partenaire d'exception</span>
                      </span>
                    ) : isPro ? (
                      <span className="activity-suggestion-badge badge-pro">
                        <Award size={12} aria-hidden="true" />
                        <span>Partenaire vérifié</span>
                      </span>
                    ) : null}

                    {hasPromo && item.promotion ? (
                      <span className="activity-suggestion-badge badge-promo">
                        <Tag size={12} aria-hidden="true" />
                        <span>-{item.promotion.discountPercent}%</span>
                      </span>
                    ) : null}
                  </div>
                </div>

                <div className="activity-suggestion-content">
                  <div className="activity-suggestion-meta">
                    <span className="activity-suggestion-cat">{item.categoryLabel || item.category}</span>
                    <span className="activity-suggestion-rating">
                      <Star size={13} className="rating-star-icon" fill="currentColor" aria-hidden="true" />
                      <strong>{(item.rating || 0).toFixed(1)}</strong>
                      <span className="activity-suggestion-reviews">({item.reviewCount || 0})</span>
                    </span>
                  </div>

                  <h3 className="activity-suggestion-name">{item.name}</h3>

                  <div className="activity-suggestion-loc">
                    <MapPin size={13} aria-hidden="true" />
                    <span>
                      {item.city}
                      {distance !== null ? ` • à ${distance} km` : ''}
                    </span>
                  </div>

                  <div className="activity-suggestion-footer">
                    <div className="activity-suggestion-price">
                      {item.price > 0 ? (
                        <>
                          <span className="price-amount">{item.price}</span>
                          <span className="price-curr">DT</span>
                        </>
                      ) : (
                        <span className="price-free">Gratuit</span>
                      )}
                    </div>

                    <span className="activity-suggestion-view-link">
                      <span>Voir</span>
                      <Compass size={14} aria-hidden="true" />
                    </span>
                  </div>
                </div>
              </article>
            );
          })
        )}
      </div>
    </section>
  );
};

