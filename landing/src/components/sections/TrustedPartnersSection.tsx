import React, { useEffect, useState } from 'react';
import { CheckCircle2, MapPin, Star } from 'lucide-react';
import { fetchActivityExplorerData } from '../../services/activityApi';
import type { DemoActivity } from '../../data/demoActivities';
import { useLanguage } from '../../context/LanguageContext';
import '../../styles/social-proof.css';

interface TrustedPartnersSectionProps {
  onSelectActivity?: (activity: DemoActivity) => void;
}

const TIER_ORDER: Record<string, number> = {
  premium: 3,
  pro: 2,
  standard: 1,
};

export const TrustedPartnersSection: React.FC<TrustedPartnersSectionProps> = ({
  onSelectActivity,
}) => {
  const { language, isRTL } = useLanguage();
  const [partners, setPartners] = useState<DemoActivity[]>([]);

  useEffect(() => {
    let alive = true;
    fetchActivityExplorerData(language, { page: 1, limit: 24 })
      .then((res) => {
        if (!alive) return;
        const sorted = [...res.activities].sort((a, b) => {
          const tierDiff =
            (TIER_ORDER[b.partnerTier || 'standard'] || 1) -
            (TIER_ORDER[a.partnerTier || 'standard'] || 1);
          if (tierDiff !== 0) return tierDiff;
          return (b.rating || 0) - (a.rating || 0);
        });
        setPartners(sorted.slice(0, 8));
      })
      .catch(() => {
        if (alive) setPartners([]);
      });
    return () => {
      alive = false;
    };
  }, [language]);

  if (partners.length === 0) return null;

  return (
    <section className="social-proof-section is-surface" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="container">
        <div className="social-proof-header">
          <h2 className="social-proof-title">
            {language === 'ar' ? (
              <>
                <span>شركاؤنا </span>
                <span className="text-gradient-tfarhida">الذين يثقون بنا.</span>
              </>
            ) : language === 'en' ? (
              <>
                <span>Venues already </span>
                <span className="text-gradient-tfarhida">with us.</span>
              </>
            ) : (
              <>
                <span>Ils sont déjà </span>
                <span className="text-gradient-tfarhida">avec nous.</span>
              </>
            )}
          </h2>
          <p className="social-proof-subtitle">
            {language === 'ar'
              ? 'أفضل المقاهي والمطاعم ومساحات الترفيه تنشط يومياً على منصتنا.'
              : language === 'en'
                ? 'Verified cafes, restaurants, sports and leisure spots active every day on Tfarhida.'
                : 'Des cafés, restaurants, espaces de loisirs et clubs partenaires vérifiés et actifs chaque jour.'}
          </p>
        </div>

        <div className="trusted-partners-grid">
          {partners.map((partner) => (
            <button
              key={`partner-${partner.id}`}
              type="button"
              className="trusted-partner-card"
              onClick={() => onSelectActivity?.(partner)}
            >
              <img
                src={partner.imageUrl || '/hero-poster.jpg'}
                alt={partner.name}
                className="trusted-partner-thumb"
                loading="lazy"
                onError={(e) => {
                  const img = e.currentTarget;
                  if (img.dataset.fallbackApplied) return;
                  img.dataset.fallbackApplied = '1';
                  img.src = '/hero-poster.jpg';
                }}
              />
              <div className="trusted-partner-info">
                <h3 className="trusted-partner-name">
                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>
                    {partner.name}
                  </span>
                  <CheckCircle2 size={14} color="#0284C7" style={{ flexShrink: 0 }} aria-hidden="true" />
                </h3>
                <p className="trusted-partner-meta">
                  <MapPin size={11} style={{ display: 'inline', verticalAlign: 'middle' }} aria-hidden="true" />{' '}
                  {partner.city}
                  {partner.rating > 0 && (
                    <>
                      {' · '}
                      <Star
                        size={11}
                        fill="#F59E0B"
                        color="#F59E0B"
                        style={{ display: 'inline', verticalAlign: 'middle' }}
                        aria-hidden="true"
                      />{' '}
                      {partner.rating.toFixed(1)}
                    </>
                  )}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
};
