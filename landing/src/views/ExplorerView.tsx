import React, { useEffect, useState } from 'react';
import { List, Map as MapIcon, RotateCcw, SlidersHorizontal, X } from 'lucide-react';
import type { DemoActivity } from '../data/demoActivities';
import { ExplorerFiltersPanel } from '../components/explorer/ExplorerFiltersPanel';
import { ExplorerResultsPanel } from '../components/explorer/ExplorerResultsPanel';
import { useExplorerFilters } from '../hooks/useExplorerFilters';
import { useLanguage } from '../context/LanguageContext';
import '../styles/explorer-view.css';

interface ExplorerViewProps {
  onSelectActivity: (activity: DemoActivity) => void;
}

export const ExplorerView: React.FC<ExplorerViewProps> = ({ onSelectActivity }) => {
  const { t, language, isRTL } = useLanguage();
  const [isMobileDrawerOpen, setIsMobileDrawerOpen] = useState(false);

  const {
    activities,
    availableCategories,
    cities,
    mapCities,
    totalActivities,
    loading,
    loadingMore,
    hasMore,
    activeFiltersCount,
    filters,
    setSearch,
    setCategory,
    setCity,
    setIntent,
    setMaxPrice,
    setParking,
    setWifi,
    setViewMode,
    loadMore,
    resetFilters,
  } = useExplorerFilters(language);

  useEffect(() => {
    if (!isMobileDrawerOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setIsMobileDrawerOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isMobileDrawerOpen]);

  const filterPanelProps = {
    search: filters.search,
    category: filters.category,
    city: filters.city,
    intent: filters.intent,
    maxPrice: filters.maxPrice,
    parking: filters.parking,
    wifi: filters.wifi,
    availableCategories,
    cities,
    onSearchChange: setSearch,
    onCategoryChange: setCategory,
    onCityChange: setCity,
    onIntentChange: setIntent,
    onMaxPriceChange: setMaxPrice,
    onParkingChange: setParking,
    onWifiChange: setWifi,
  };

  return (
    <section className="explorer-page" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="container">
        <div className="explorer-page-header">
          <div className="explorer-page-title-wrap">
            <h1 className="explorer-page-title">
              {language === 'ar'
                ? 'استكشاف الأنشطة والأماكن'
                : language === 'en'
                  ? 'Explore outings & places'
                  : 'Explorer les sorties & adresses'}
            </h1>
            <p className="explorer-page-subtitle">
              {language === 'ar'
                ? 'تصفية حسب الفئة والمدينة والميزانية والمرافق'
                : language === 'en'
                  ? 'Filter by category, city, budget and amenities'
                  : 'Filtrez par catégorie, ville, ambiance, budget et équipements'}
            </p>
          </div>

          <div className="explorer-header-controls">
            <button
              type="button"
              className="explorer-mobile-filter-btn"
              onClick={() => setIsMobileDrawerOpen(true)}
            >
              <SlidersHorizontal size={16} aria-hidden="true" />
              <span>{t('hamlaDiscovery.advancedFilters')}</span>
              {activeFiltersCount > 0 && (
                <span className="explorer-badge-count">{activeFiltersCount}</span>
              )}
            </button>

            <div className="explorer-view-switch" role="group" aria-label="Mode d'affichage">
              <button
                type="button"
                className={`explorer-view-switch-btn ${filters.viewMode === 'list' ? 'is-active' : ''}`}
                onClick={() => setViewMode('list')}
                aria-pressed={filters.viewMode === 'list'}
              >
                <List size={15} aria-hidden="true" />
                <span>{t('hamlaDiscovery.viewList')}</span>
              </button>
              <button
                type="button"
                className={`explorer-view-switch-btn ${filters.viewMode === 'map' ? 'is-active' : ''}`}
                onClick={() => setViewMode('map')}
                aria-pressed={filters.viewMode === 'map'}
              >
                <MapIcon size={15} aria-hidden="true" />
                <span>{t('hamlaDiscovery.viewMap')}</span>
              </button>
            </div>
          </div>
        </div>

        <div className="explorer-layout">
          <aside className="explorer-sidebar" aria-label={t('hamlaDiscovery.advancedFilters')}>
            <div className="explorer-sidebar-header">
              <h2 className="explorer-sidebar-title">
                <SlidersHorizontal size={17} color="var(--color-primary)" aria-hidden="true" />
                <span>{t('hamlaDiscovery.advancedFilters')}</span>
                {activeFiltersCount > 0 && (
                  <span className="explorer-badge-count">{activeFiltersCount}</span>
                )}
              </h2>
              {activeFiltersCount > 0 && (
                <button type="button" className="explorer-reset-btn" onClick={resetFilters}>
                  <RotateCcw size={12} aria-hidden="true" />
                  <span>{language === 'ar' ? 'إعادة' : 'Reset'}</span>
                </button>
              )}
            </div>

            <ExplorerFiltersPanel idPrefix="sidebar" {...filterPanelProps} />
          </aside>

          <ExplorerResultsPanel
            activities={activities}
            mapCities={mapCities}
            totalActivities={totalActivities}
            loading={loading}
            loadingMore={loadingMore}
            hasMore={hasMore}
            viewMode={filters.viewMode}
            activeFiltersCount={activeFiltersCount}
            category={filters.category}
            city={filters.city}
            intent={filters.intent}
            maxPrice={filters.maxPrice}
            parking={filters.parking}
            wifi={filters.wifi}
            onClearCategory={() => setCategory('all')}
            onClearCity={() => setCity('all')}
            onClearIntent={() => setIntent('')}
            onClearMaxPrice={() => setMaxPrice(undefined)}
            onClearParking={() => setParking(false)}
            onClearWifi={() => setWifi(false)}
            onResetFilters={resetFilters}
            onLoadMore={loadMore}
            onSelectActivity={onSelectActivity}
          />
        </div>
      </div>

      {isMobileDrawerOpen && (
        <div
          className="explorer-mobile-drawer-backdrop"
          onClick={(e) => {
            if (e.target === e.currentTarget) setIsMobileDrawerOpen(false);
          }}
        >
          <div
            className="explorer-mobile-drawer"
            role="dialog"
            aria-modal="true"
            aria-label={t('hamlaDiscovery.advancedFilters')}
          >
            <div className="explorer-sidebar-header">
              <h2 className="explorer-sidebar-title">
                <SlidersHorizontal size={17} color="var(--color-primary)" aria-hidden="true" />
                <span>{t('hamlaDiscovery.advancedFilters')}</span>
              </h2>
              <button
                type="button"
                className="explorer-reset-btn"
                onClick={() => setIsMobileDrawerOpen(false)}
                aria-label="Fermer"
              >
                <X size={16} />
              </button>
            </div>

            <ExplorerFiltersPanel idPrefix="drawer" {...filterPanelProps} />

            <div className="explorer-drawer-footer">
              <button
                type="button"
                className="btn btn-secondary"
                style={{ flex: 1 }}
                onClick={resetFilters}
              >
                {t('explorer.resetFilters')}
              </button>
              <button
                type="button"
                className="btn btn-primary"
                style={{ flex: 1 }}
                onClick={() => setIsMobileDrawerOpen(false)}
              >
                {language === 'ar' ? 'عرض النتائج' : language === 'en' ? 'Show results' : 'Voir les résultats'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
};
