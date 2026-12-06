import React, { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { getRecommendations } from '../../services/recommendationService';
import { mapBackendToActivity } from '../../services/activityApi';
import type { DemoActivity } from '../../data/demoActivities';
import { Sparkles, ArrowRight, ArrowLeft } from 'lucide-react';
import { ActivityCard } from '../ui/ActivityCard';
import { RailScrollControls } from '../ui/RailScrollControls';
import '../../styles/user-discovery.css';

interface PersonalizedRecommendationsRailProps {
  onSelectActivity?: (activity: DemoActivity) => void;
}

export const PersonalizedRecommendationsRail: React.FC<PersonalizedRecommendationsRailProps> = ({
  onSelectActivity,
}) => {
  const { user } = useAuth();
  const { t, isRTL } = useLanguage();
  const [recommendations, setRecommendations] = useState<DemoActivity[]>([]);
  const [loading, setLoading] = useState(true);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let alive = true;
    const fetchRecs = async () => {
      try {
        setLoading(true);
        const cityFilter = user?.city ? { city: user.city } : {};
        const payload = await getRecommendations(cityFilter, 'rating', 1);
        if (alive && payload.activities?.length) {
          const mapped = payload.activities.slice(0, 8).map((item) => mapBackendToActivity(item));
          setRecommendations(mapped);
        }
      } catch {
        // Fallback discret en cas d'erreur réseau
      } finally {
        if (alive) setLoading(false);
      }
    };

    fetchRecs();
    return () => {
      alive = false;
    };
  }, [user?.city]);

  if (loading || recommendations.length === 0) {
    return null; // N'affiche rien si pas de recommandations chargées
  }

  return (
    <section className="discovery-rail-section">
      <div className="discovery-rail-header">
        <div className="discovery-section-head">
          <div className="discovery-section-icon is-cyan" aria-hidden="true">
            <Sparkles size={17} />
          </div>
          <div className="discovery-rail-title-group">
            <h2 className="discovery-rail-title">{t('discovery.forYouTitle')}</h2>
            <p className="discovery-rail-subtitle">{t('discovery.forYouSubtitle')}</p>
          </div>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
          <Link to="/recommandations" className="discovery-rail-link">
            <span>{t('discovery.seeAllRecommendations')}</span>
            {isRTL ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
          </Link>
          <RailScrollControls scrollRef={scrollRef} />
        </div>
      </div>

      <div ref={scrollRef} className="discovery-compact-track modal-no-scrollbar">
        {recommendations.map((activity) => (
          <ActivityCard
            key={activity.id}
            activity={activity}
            variant="compact"
            onSelect={onSelectActivity}
          />
        ))}
      </div>
    </section>
  );
};
