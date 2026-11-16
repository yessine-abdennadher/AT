import React from 'react';
import { useNavigate } from 'react-router-dom';
import {
  RotateCcw,
  Star,
  MapPin,
  Sparkles,
  X,
  Compass,
  ArrowUpDown,
  DollarSign,
  Navigation,
} from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import type { RecommendationFilters } from '../../services/recommendationService';
import { useLanguage } from '../../context/LanguageContext';
import { FavoriteButton } from '../ui/FavoriteButton';

interface RecommendationResultsProps {
  results: DemoActivity[];
  filters: RecommendationFilters;
  sortBy: 'rating' | 'price' | 'distance';
  onSortChange: (sort: 'rating' | 'price' | 'distance') => void;
  onRemoveFilter: (key: keyof RecommendationFilters) => void;
  onClearAll: () => void;
  onRedoWizard: () => void;
  onLoadMore: () => void;
  hasMore: boolean;
  isLoading: boolean;
}

export const RecommendationResults: React.FC<RecommendationResultsProps> = ({
  results,
  filters,
  sortBy,
  onSortChange,
  onRemoveFilter,
  onClearAll,
  onRedoWizard,
  onLoadMore,
  hasMore,
  isLoading,
}) => {
  const navigate = useNavigate();
  const { language } = useLanguage();

  const handleCardClick = (activityId: string) => {
    navigate(`/activites/${encodeURIComponent(activityId)}`);
  };

  const filterLabels: Array<{ key: keyof RecommendationFilters; label: string }> = [];

  if (filters.when) {
    const whenMap: Record<string, string> = {
      now: language === 'ar' ? 'الآن · Tout de suite' : 'Tout de suite',
      tonight: language === 'ar' ? 'الليلة · Ce soir' : 'Ce soir',
      weekend: language === 'ar' ? 'الويكاند · Ce week-end' : 'Ce week-end',
    };
    filterLabels.push({
      key: 'when',
      label: whenMap[filters.when] || filters.when,
    });
  }
  if (filters.group) {
    filterLabels.push({
      key: 'group',
      label: language === 'ar' ? `الرفقة: ${filters.group}` : `Compagnie: ${filters.group}`,
    });
  }
  if (filters.budgetMax) {
    filterLabels.push({
      key: 'budgetMax',
      label: `< ${filters.budgetMax} DT / pers`,
    });
  }
  if (filters.city) {
    filterLabels.push({
      key: 'city',
      label: filters.city,
    });
  }
  if (filters.category) {
    filterLabels.push({
      key: 'category',
      label: filters.category,
    });
  }
  if (filters.situation) {
    const sitMap: Record<string, string> = {
      hot: language === 'ar' ? 'مكيّف Clim' : 'Climatisé',
      rain: language === 'ar' ? 'مسقوف Indoor' : 'Indoor / Couvert',
      powercut: language === 'ar' ? 'مولّد كهربائي' : 'Groupe secours',
      open_now: language === 'ar' ? 'مفتوح الآن' : 'Ouvert en ce moment',
      surprise_me: language === 'ar' ? 'مفاجأة IA' : 'Surprise IA',
    };
    filterLabels.push({
      key: 'situation',
      label: sitMap[filters.situation] || filters.situation,
    });
  }

  return (
    <div className="rec-results-wrapper">
      {/* Barre supérieure : Titre et action de modification */}
      <div className="rec-results-top-bar">
        <div className="rec-results-header-group">
          <h2 className="rec-results-title">
            {language === 'ar'
              ? `أفضل الاقتراحات المخصصة في ${filters.city || 'تونس'}`
              : `Idées de sorties sur mesure à ${filters.city || 'Tunisie'}`}
          </h2>
          <span className="rec-results-count-badge">
            {language === 'ar'
              ? `${results.length} مكان مختار بعناية`
              : `${results.length} adresses trouvées selon vos critères`}
          </span>
        </div>

        <button
          type="button"
          className="rec-redo-wizard-btn"
          onClick={onRedoWizard}
          aria-label="Modifier mes critères"
        >
          <RotateCcw size={16} aria-hidden="true" />
          <span>{language === 'ar' ? 'تعديل الاختيارات' : 'Modifier mes choix'}</span>
        </button>
      </div>

      {/* Barre des Filtres Actifs (Chips cliquables) */}
      {filterLabels.length > 0 && (
        <div className="rec-active-filters-bar">
          <span className="rec-active-filters-label">
            {language === 'ar' ? 'الفلاتر النشطة:' : 'Filtres appliqués :'}
          </span>

          {filterLabels.map((f) => (
            <span key={f.key} className="rec-filter-chip">
              <span>{f.label}</span>
              <button
                type="button"
                className="rec-filter-chip-remove"
                onClick={() => onRemoveFilter(f.key)}
                aria-label={`Supprimer ${f.label}`}
              >
                <X size={13} aria-hidden="true" />
              </button>
            </span>
          ))}

          <button
            type="button"
            className="rec-skip-btn"
            style={{ fontSize: '0.8rem', marginLeft: 'auto' }}
            onClick={onClearAll}
          >
            {language === 'ar' ? 'إلغاء كل الفلاتر' : 'Tout effacer'}
          </button>
        </div>
      )}

      {/* Barre de Tri */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end', marginBottom: '20px' }}>
        <div className="rec-sort-bar">
          <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text-muted)' }}>
            <ArrowUpDown size={14} style={{ display: 'inline', verticalAlign: 'middle', margin: '0 4px' }} />
            {language === 'ar' ? 'ترتيب حسب:' : 'Trier par :'}
          </span>

          <button
            type="button"
            className={`rec-sort-pill ${sortBy === 'rating' ? 'is-active' : ''}`}
            onClick={() => onSortChange('rating')}
          >
            <Star size={13} aria-hidden="true" />
            <span>{language === 'ar' ? 'الأعلى تقييماً' : 'Mieux notés'}</span>
          </button>

          <button
            type="button"
            className={`rec-sort-pill ${sortBy === 'price' ? 'is-active' : ''}`}
            onClick={() => onSortChange('price')}
          >
            <DollarSign size={13} aria-hidden="true" />
            <span>{language === 'ar' ? 'الأقل سعراً' : 'Moins chers'}</span>
          </button>

          <button
            type="button"
            className={`rec-sort-pill ${sortBy === 'distance' ? 'is-active' : ''}`}
            onClick={() => onSortChange('distance')}
          >
            <Navigation size={13} aria-hidden="true" />
            <span>{language === 'ar' ? 'الأقرب' : 'Proximité'}</span>
          </button>
        </div>
      </div>

      {/* Grille de Cartes d'Activités */}
      {results.length === 0 && !isLoading ? (
        <div className="rec-empty-state">
          <div className="rec-empty-icon-box">
            <Compass size={32} aria-hidden="true" />
          </div>
          <h3 className="rec-empty-title">
            {language === 'ar'
              ? 'لم نجد أماكن تطابق كل هذه المعايير بدقة'
              : 'Aucun lieu ne correspond exactement à tous ces critères'}
          </h3>
          <p className="rec-empty-desc">
            {language === 'ar'
              ? 'جرّب توسيع الميزانية أو اختيار كل تونس لاكتشاف أماكن رائعة أخرى.'
              : 'Essayez d’élargir votre budget ou de retirer certains filtres pour voir d’autres pépites.'}
          </p>
          <button
            type="button"
            className="rec-nav-btn next"
            style={{ display: 'inline-flex', margin: '0 auto' }}
            onClick={onClearAll}
          >
            {language === 'ar' ? 'عرض كل الأماكن المتاحة' : 'Voir toutes les adresses'}
          </button>
        </div>
      ) : (
        <div className="rec-cards-grid">
          {results.map((activity, index) => {
            const matchScore = Math.max(82, 98 - index * 2);

            return (
              <article
                key={activity.id}
                className="rec-activity-card"
                onClick={() => handleCardClick(activity.id)}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    handleCardClick(activity.id);
                  }
                }}
                aria-label={`${activity.name} à ${activity.city}`}
              >
                <div className="rec-card-media">
                  <FavoriteButton activityId={activity.id} />

                  <img
                    src={activity.imageUrl || 'https://images.unsplash.com/photo-1517248135467-4c7edcad34c4?auto=format&fit=crop&w=800&q=80'}
                    alt={activity.name}
                    className="rec-card-img"
                    loading="lazy"
                  />

                  {/* Badge % Match IA */}
                  <span className="rec-card-match-badge">
                    <Sparkles size={11} aria-hidden="true" />
                    <span>{matchScore}% Match</span>
                  </span>

                  {/* Badge Catégorie */}
                  <span className="rec-card-cat-badge">
                    {activity.categoryLabel || activity.category}
                  </span>
                </div>

                <div className="rec-card-body">
                  <h3 className="rec-card-name">{activity.name}</h3>

                  <div className="rec-card-location">
                    <MapPin size={14} color="var(--color-primary)" aria-hidden="true" />
                    <span>{activity.locationName || activity.city}</span>
                  </div>

                  <div className="rec-card-footer">
                    <div className="rec-card-rating">
                      <Star size={15} fill="#F59E0B" color="#F59E0B" aria-hidden="true" />
                      <span>{activity.rating > 0 ? activity.rating.toFixed(1) : 'Nouveau'}</span>
                      {activity.reviewCount > 0 && (
                        <span style={{ fontSize: '0.78rem', color: 'var(--text-muted)', fontWeight: 500 }}>
                          ({activity.reviewCount})
                        </span>
                      )}
                    </div>

                    <div className="rec-card-price">
                      {activity.price > 0 ? (
                        <>
                          <span>{activity.price} DT</span>
                          <small> /pers</small>
                        </>
                      ) : (
                        <span style={{ color: 'var(--color-emerald, #10B981)' }}>Gratuit</span>
                      )}
                    </div>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Pagination "Charger plus" */}
      {hasMore && (
        <button
          type="button"
          className="rec-load-more-btn"
          onClick={onLoadMore}
          disabled={isLoading}
        >
          {isLoading
            ? language === 'ar'
              ? 'جاري التحميل...'
              : 'Chargement...'
            : language === 'ar'
            ? 'اكتشف المزيد من الأماكن'
            : 'Charger plus de sorties'}
        </button>
      )}
    </div>
  );
};
