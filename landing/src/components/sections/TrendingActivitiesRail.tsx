import React, { useEffect, useRef, useState } from 'react';
import { Flame } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { fetchActivityExplorerData } from '../../services/activityApi';
import type { DemoActivity } from '../../data/demoActivities';
import { ActivityCard } from '../ui/ActivityCard';
import { RailScrollControls } from '../ui/RailScrollControls';
import '../../styles/user-discovery.css';

interface TrendingActivitiesRailProps {
  onSelectActivity?: (activity: DemoActivity) => void;
}

const TIER_WEIGHT: Record<string, number> = {
  premium: 3,
  pro: 2,
  standard: 1,
};

export const TrendingActivitiesRail: React.FC<TrendingActivitiesRailProps> = ({
  onSelectActivity,
}) => {
  const { language, t } = useLanguage();
  const [trending, setTrending] = useState<DemoActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    fetchActivityExplorerData(language, { page: 1, limit: 30 })
      .then((data) => {
        if (!alive) return;
        const sorted = [...(data.activities || [])]
          .sort((a, b) => {
            const tierDiff =
              (TIER_WEIGHT[b.partnerTier || 'standard'] || 1) -
              (TIER_WEIGHT[a.partnerTier || 'standard'] || 1);
            if (tierDiff !== 0) return tierDiff;
            const featDiff = (b.isFeatured ? 1 : 0) - (a.isFeatured ? 1 : 0);
            if (featDiff !== 0) return featDiff;
            return (b.rating || 0) - (a.rating || 0);
          })
          .slice(0, 10);
        setTrending(sorted);
      })
      .catch(() => {})
      .finally(() => {
        if (alive) setLoading(false);
      });

    return () => {
      alive = false;
    };
  }, [language]);

  if (!loading && trending.length === 0) return null;

  const title =
    language === 'ar' ? 'أفضل الأنشطة' : language === 'en' ? 'Trending' : 'À la une';
  const subtitle =
    language === 'ar'
      ? 'أبرز التجارب المميزة'
      : language === 'en'
      ? 'Top featured picks'
      : 'Sélection coup de cœur';
  const countLabel =
    loading && trending.length === 0
      ? language === 'ar'
        ? 'جاري التحميل...'
        : 'Chargement...'
      : `${trending.length} ${language === 'ar' ? 'نشاط' : 'sorties'}`;

  return (
    <section className="discovery-rail-section">
      <div className="discovery-rail-header">
        <div className="discovery-section-head">
          <div className="discovery-section-icon is-orange" aria-hidden="true">
            <Flame size={17} />
          </div>
          <div className="discovery-rail-title-group">
            <h2 className="discovery-rail-title">{title}</h2>
            <p className="discovery-rail-subtitle">{subtitle}</p>
          </div>
        </div>

        <div className="discovery-rail-actions">
          <span className="discovery-count-pill">{countLabel}</span>
          <RailScrollControls scrollRef={scrollRef} />
        </div>
      </div>

      <div ref={scrollRef} className="discovery-compact-track modal-no-scrollbar">
        {loading && trending.length === 0
          ? Array.from({ length: 4 }).map((_, i) => (
              <div key={`skeleton-${i}`} className="discovery-compact-skeleton" aria-hidden="true" />
            ))
          : trending.map((activity) => (
              <ActivityCard
                key={`trending-${activity.id}`}
                activity={activity}
                variant="compact"
                onSelect={onSelectActivity}
              />
            ))}
      </div>
    </section>
  );
};
