import React from 'react';
import { Compass, Loader2, X } from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import type { MapCity } from '../map/mapUtils';
import { ActivityMap } from '../map/ActivityMap';
import { ActivityCard } from '../ui/ActivityCard';
import { useLanguage } from '../../context/LanguageContext';

export interface ExplorerResultsPanelProps {
  activities: DemoActivity[];
  mapCities: MapCity[];
  totalActivities: number;
  loading: boolean;
  loadingMore: boolean;
  hasMore: boolean;
  viewMode: 'list' | 'map';
  activeFiltersCount: number;
  category: string;
  city: string;
  intent: string;
  maxPrice: number | undefined;
  parking: boolean;
  wifi: boolean;
  onClearCategory: () => void;
  onClearCity: () => void;
  onClearIntent: () => void;
  onClearMaxPrice: () => void;
  onClearParking: () => void;
  onClearWifi: () => void;
  onResetFilters: () => void;
  onLoadMore: () => void;
  onSelectActivity: (activity: DemoActivity) => void;
}

export const ExplorerResultsPanel: React.FC<ExplorerResultsPanelProps> = ({
  activities,
  mapCities,
  totalActivities,
  loading,
  loadingMore,
  hasMore,
  viewMode,
  activeFiltersCount,
  category,
  city,
  intent,
  maxPrice,
  parking,
  wifi,
  onClearCategory,
  onClearCity,
  onClearIntent,
  onClearMaxPrice,
  onClearParking,
  onClearWifi,
  onResetFilters,
  onLoadMore,
  onSelectActivity,
}) => {
  const { t, language } = useLanguage();

  return (
    <div className="explorer-results-col">
      <div className="explorer-active-bar">
        <span className="explorer-count-text">
          {loading
            ? language === 'ar'
              ? 'جاري التحميل...'
              : 'Chargement...'
            : `${activities.length} / ${totalActivities} ${
                language === 'ar' ? 'نتيجة' : language === 'en' ? 'results' : 'adresses'
              }`}
        </span>

        {activeFiltersCount > 0 && (
          <div className="explorer-active-chips">
            {category !== 'all' && (
              <button type="button" className="explorer-active-chip" onClick={onClearCategory}>
                <span>{category}</span>
                <X size={12} />
              </button>
            )}
            {city !== 'all' && (
              <button type="button" className="explorer-active-chip" onClick={onClearCity}>
                <span>{city}</span>
                <X size={12} />
              </button>
            )}
            {intent && (
              <button type="button" className="explorer-active-chip" onClick={onClearIntent}>
                <span>{intent}</span>
                <X size={12} />
              </button>
            )}
            {maxPrice !== undefined && (
              <button type="button" className="explorer-active-chip" onClick={onClearMaxPrice}>
                <span>&lt;= {maxPrice} DT</span>
                <X size={12} />
              </button>
            )}
            {parking && (
              <button type="button" className="explorer-active-chip" onClick={onClearParking}>
                <span>Parking</span>
                <X size={12} />
              </button>
            )}
            {wifi && (
              <button type="button" className="explorer-active-chip" onClick={onClearWifi}>
                <span>Wi-Fi</span>
                <X size={12} />
              </button>
            )}
          </div>
        )}
      </div>

      {loading ? (
        <div className="explorer-empty-state">
          <Loader2 size={28} className="discovery-spin" style={{ margin: '0 auto 10px' }} />
          <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
            {language === 'ar' ? 'جاري البحث...' : 'Chargement des adresses...'}
          </p>
        </div>
      ) : activities.length === 0 ? (
        <div className="explorer-empty-state">
          <Compass size={38} color="var(--color-primary)" style={{ margin: '0 auto 12px' }} />
          <h3 style={{ margin: '0 0 6px', fontWeight: 800, color: 'var(--text-primary)' }}>
            {t('explorer.emptyTitle')}
          </h3>
          <p style={{ margin: '0 0 18px', color: 'var(--text-secondary)', fontSize: '0.9rem' }}>
            {t('explorer.emptySubtitle')}
          </p>
          <button type="button" className="btn btn-secondary" onClick={onResetFilters}>
            {t('explorer.resetFilters')}
          </button>
        </div>
      ) : viewMode === 'map' ? (
        <div className="explorer-map-box">
          <ActivityMap
            activities={activities}
            cities={mapCities}
            onSelectActivity={onSelectActivity}
          />
        </div>
      ) : (
        <>
          <div className="explorer-results-grid">
            {activities.map((activity) => (
              <ActivityCard
                key={activity.id}
                activity={activity}
                variant="explore"
                onSelect={onSelectActivity}
              />
            ))}
          </div>

          {hasMore && (
            <div className="explorer-load-more-wrap">
              <button
                type="button"
                className="btn btn-secondary"
                onClick={onLoadMore}
                disabled={loadingMore}
              >
                {loadingMore ? (
                  <Loader2 size={16} className="discovery-spin" />
                ) : language === 'ar' ? (
                  'عرض المزيد'
                ) : language === 'en' ? (
                  'Load more'
                ) : (
                  'Charger plus'
                )}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
};
