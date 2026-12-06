import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Coffee,
  Compass,
  Dumbbell,
  Gamepad2,
  SlidersHorizontal,
  Sparkles,
  Utensils,
  Waves,
} from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { fetchActivityExplorerData, type ExplorerOption } from '../../services/activityApi';
import { useLanguage } from '../../context/LanguageContext';
import { ActivityCard } from '../ui/ActivityCard';
import { RailScrollControls } from '../ui/RailScrollControls';
import '../../styles/user-discovery.css';

type ActivityCategoryFilter = 'all' | 'fun' | 'restaurant' | 'cafe' | 'sport' | 'outdoor' | 'creative';

interface ActivityExplorerProps {
  onSelectActivity?: (activity: DemoActivity) => void;
  searchQuery?: string;
  onResetSearch?: () => void;
}

export const ActivityExplorer: React.FC<ActivityExplorerProps> = ({
  onSelectActivity,
  searchQuery = '',
  onResetSearch,
}) => {
  const { t, language } = useLanguage();
  const [activities, setActivities] = useState<DemoActivity[]>([]);
  const [availableCategories, setAvailableCategories] = useState<ExplorerOption[]>([]);
  const [totalActivities, setTotalActivities] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState(false);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [activeCategory, setActiveCategory] = useState<ActivityCategoryFilter>('all');

  const requestVersion = useRef(0);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;
    const requestId = ++requestVersion.current;
    setLoading(true);
    setLoadError(false);

    const apiCategory =
      activeCategory === 'restaurant' || activeCategory === 'cafe'
        ? 'food'
        : activeCategory === 'all'
          ? undefined
          : activeCategory;
    const apiType =
      activeCategory === 'restaurant' || activeCategory === 'cafe' ? activeCategory : undefined;

    fetchActivityExplorerData(language, {
      page: 1,
      limit: 16,
      ...(apiCategory ? { category: apiCategory } : {}),
      ...(apiType ? { type: apiType } : {}),
      ...(searchQuery.trim() ? { search: searchQuery.trim() } : {}),
    })
      .then((data) => {
        if (!active || requestId !== requestVersion.current) return;
        setActivities(data.activities);
        setTotalActivities(data.total);
        if (data.categories.length) setAvailableCategories(data.categories);
      })
      .catch(() => {
        if (active && requestId === requestVersion.current) setLoadError(true);
      })
      .finally(() => {
        if (active && requestId === requestVersion.current) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [language, activeCategory, searchQuery, reloadVersion]);

  const availableSlugs = new Set(availableCategories.map((c) => c.value));
  const hasFood = availableSlugs.has('food') || activities.some((a) => a.category === 'food');

  const categories: { key: ActivityCategoryFilter; label: string; icon: typeof Compass }[] = [
    { key: 'all', label: t('explorer.catAll'), icon: Compass },
    ...(availableSlugs.has('fun') || activities.some((a) => a.category === 'fun')
      ? [{ key: 'fun' as const, label: t('explorer.catFun'), icon: Gamepad2 }]
      : []),
    ...(hasFood
      ? [
          { key: 'restaurant' as const, label: t('explorer.catRestaurant'), icon: Utensils },
          { key: 'cafe' as const, label: t('explorer.catCafe'), icon: Coffee },
        ]
      : []),
    ...(availableSlugs.has('sport') || activities.some((a) => a.category === 'sport')
      ? [{ key: 'sport' as const, label: t('explorer.catSport'), icon: Dumbbell }]
      : []),
    ...(availableSlugs.has('outdoor')
      ? [{ key: 'outdoor' as const, label: t('explorer.catOutdoor'), icon: Waves }]
      : []),
    ...(availableSlugs.has('creative')
      ? [{ key: 'creative' as const, label: t('explorer.catCreative'), icon: Sparkles }]
      : []),
  ];

  const handleReset = () => {
    setActiveCategory('all');
    onResetSearch?.();
  };

  const headingMain =
    language === 'ar'
      ? 'اكتشف أفضل الأماكن.'
      : language === 'en'
        ? 'Explore the outings.'
        : 'Explorez les sorties.';
  const headingAccent =
    language === 'ar'
      ? 'تجارب تستحق التجربة.'
      : language === 'en'
        ? 'To live right now.'
        : 'À vivre maintenant.';
  const subtitleText =
    language === 'ar'
      ? 'أماكن موثوقة وتواصل مباشر مع أصحابها وتحديثات فورية.'
      : language === 'en'
        ? 'Field-verified spots, direct venue contact and real-time updates.'
        : 'Adresses vérifiées sur le terrain, contact direct avec les gérants et statut en temps réel.';

  return (
    <section
      id="explorer"
      style={{
        padding: '96px 0',
        backgroundColor: 'var(--bg-main)',
        position: 'relative',
      }}
    >
      <div className="container">
        {/* ── En-tête Landing Page (Harmonisé avec BentoPillars & MobileAppShowcase) ── */}
        <div style={{ textAlign: 'center', maxWidth: '780px', margin: '0 auto 40px' }}>
          <h2
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.4rem, 4.5vw, 3.4rem)',
              lineHeight: 1.15,
              fontWeight: 900,
              letterSpacing: '-0.035em',
              color: 'var(--color-navy)',
              marginBottom: '16px',
            }}
          >
            <span>{headingMain}</span>{' '}
            <span className="text-gradient-tfarhida">{headingAccent}</span>
          </h2>
          <p
            style={{
              fontSize: '1.15rem',
              color: 'var(--text-secondary)',
              lineHeight: 1.65,
              maxWidth: '620px',
              margin: '0 auto',
            }}
          >
            {subtitleText}
          </p>
        </div>

        {/* ── Barre de catégories centrée + Contrôles ── */}
        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: '16px',
            marginBottom: '28px',
          }}
        >
          <div
            className="modal-no-scrollbar"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '6px',
              backgroundColor: 'var(--bg-card)',
              border: '1px solid var(--border-strong)',
              padding: '6px',
              borderRadius: 'var(--radius-full)',
              boxShadow: '0 8px 24px -6px rgba(2, 132, 199, 0.12)',
              overflowX: 'auto',
              maxWidth: '100%',
            }}
          >
            {categories.map((cat) => {
              const Icon = cat.icon;
              const isActive = activeCategory === cat.key;
              return (
                <button
                  key={cat.key}
                  type="button"
                  onClick={() => setActiveCategory(cat.key)}
                  aria-pressed={isActive}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    padding: '9px 15px',
                    borderRadius: 'var(--radius-full)',
                    border: 'none',
                    background: isActive
                      ? 'linear-gradient(135deg, var(--color-primary), var(--color-royal-blue, #0284C7))'
                      : 'transparent',
                    color: isActive ? '#ffffff' : 'var(--text-secondary)',
                    fontSize: '0.86rem',
                    fontWeight: 700,
                    cursor: 'pointer',
                    whiteSpace: 'nowrap',
                    transition: 'all 0.18s ease',
                  }}
                >
                  <Icon size={15} aria-hidden="true" />
                  <span>{cat.label}</span>
                </button>
              );
            })}
          </div>

          <div className="discovery-rail-actions" style={{ marginInlineStart: 'auto' }}>
            <Link
              to="/explorer"
              className="discovery-action-pill"
              style={{ textDecoration: 'none' }}
            >
              <SlidersHorizontal size={14} aria-hidden="true" />
              <span>
                {language === 'ar'
                  ? 'كل الفلاتر'
                  : language === 'en'
                    ? 'All filters'
                    : 'Tous les filtres'}
                {totalActivities > 0 ? ` (${totalActivities})` : ''}
              </span>
            </Link>
            <RailScrollControls scrollRef={scrollRef} />
          </div>
        </div>

        {loadError ? (
          <div
            style={{
              textAlign: 'center',
              padding: '36px 20px',
              borderRadius: 'var(--radius-xl)',
              background: 'var(--bg-card)',
              border: '1px solid var(--border-subtle)',
            }}
          >
            <p style={{ margin: '0 0 12px', color: 'var(--text-secondary)' }}>
              {t('explorer.apiError')}
            </p>
            <button
              type="button"
              className="btn btn-primary"
              onClick={() => setReloadVersion((v) => v + 1)}
            >
              {t('explorer.retry')}
            </button>
          </div>
        ) : !loading && activities.length === 0 ? (
          <div
            style={{
              textAlign: 'center',
              padding: '40px 20px',
              borderRadius: 'var(--radius-xl)',
              background: 'var(--bg-card)',
              border: '1px dashed var(--border-strong)',
            }}
          >
            <p style={{ margin: '0 0 14px', color: 'var(--text-secondary)' }}>
              {t('explorer.emptyTitle')}
            </p>
            <button type="button" className="btn btn-secondary" onClick={handleReset}>
              {t('explorer.resetFilters')}
            </button>
          </div>
        ) : (
          <div ref={scrollRef} className="discovery-compact-track modal-no-scrollbar" style={{ gap: '20px' }}>
            {loading
              ? Array.from({ length: 3 }).map((_, i) => (
                  <div
                    key={`explorer-skeleton-${i}`}
                    className="ui-showcase-card-skeleton"
                    aria-hidden="true"
                  />
                ))
              : activities.map((activity) => (
                  <ActivityCard
                    key={activity.id}
                    activity={activity}
                    variant="showcase"
                    onSelect={onSelectActivity}
                  />
                ))}
          </div>
        )}
      </div>
    </section>
  );
};
