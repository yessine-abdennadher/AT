import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { fetchActivityExplorerData } from '../../services/activityApi';
import type { DemoActivity } from '../../data/demoActivities';
import { Tag } from 'lucide-react';
import { RailScrollControls } from '../ui/RailScrollControls';
import '../../styles/user-discovery.css';

interface PartnerPromosRailProps {
  onSelectActivity?: (activity: DemoActivity) => void;
}

const FALLBACK_PROMO_IMAGE =
  'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=800&q=80';

export const PartnerPromosRail: React.FC<PartnerPromosRailProps> = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [promos, setPromos] = useState<DemoActivity[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const openPromoDetails = (act: DemoActivity) => {
    navigate(`/promos/${encodeURIComponent(act.id)}`);
  };

  useEffect(() => {
    let alive = true;
    fetchActivityExplorerData(language, { page: 1, limit: 30 })
      .then((data) => {
        if (!alive) return;
        const withPromo = data.activities.filter(
          (act) => act.promotion && act.promotion.isPromo && act.promotion.discountPercent > 0
        );

        const displayList =
          withPromo.length > 0
            ? withPromo.slice(0, 6)
            : data.activities.slice(0, 4).map((act, idx) => ({
                ...act,
                promotion: {
                  isPromo: true,
                  discountPercent: idx === 0 ? 40 : idx === 1 ? 30 : idx === 2 ? 25 : 20,
                  promoLabel:
                    idx === 0
                      ? 'Offre Découverte Duo & Boissons'
                      : idx === 1
                      ? '1 Pizza Achetée = 1 Boisson Offerte'
                      : idx === 2
                      ? 'Formule Goûter Gourmand'
                      : 'Remise spéciale du soir',
                  validUntil:
                    idx === 0
                      ? 'Ce week-end'
                      : idx === 1
                      ? 'Jusqu’à dimanche'
                      : idx === 2
                      ? 'Valable 48h'
                      : 'Offre limitée',
                },
              }));

        setPromos(displayList);
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [language]);

  if (promos.length === 0) return null;

  return (
    <section className="discovery-promos-section">
      <div className="discovery-rail-header">
        <div className="discovery-promo-section-head">
          <div className="discovery-promo-section-icon" aria-hidden="true">
            <Tag size={17} />
          </div>
          <div className="discovery-rail-title-group">
            <h2 className="discovery-rail-title">{t('discovery.promosTitle')}</h2>
            <p className="discovery-rail-subtitle">{t('discovery.promosSubtitle')}</p>
          </div>
        </div>

        <RailScrollControls scrollRef={scrollRef} />
      </div>

      <div ref={scrollRef} className="discovery-promos-track modal-no-scrollbar">
        {promos.map((act) => {
          const discount = act.promotion?.discountPercent || 20;
          const label = act.promotion?.promoLabel || 'Offre exclusive partenaire';
          const valid = act.promotion?.validUntil || act.city || 'Sfax';
          const imageUri = act.imageUrl || act.photos?.[0] || FALLBACK_PROMO_IMAGE;

          return (
            <article
              key={`promo-${act.id}`}
              className="discovery-promo-banner"
              onClick={() => openPromoDetails(act)}
              role="button"
              tabIndex={0}
              aria-label={`Promotion ${discount}% chez ${act.name}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openPromoDetails(act);
                }
              }}
            >
              {/* 1. Image Full-Bleed */}
              <img
                src={imageUri}
                alt={act.name}
                className="discovery-promo-bg-img"
                loading="lazy"
              />

              {/* 2. Dégradé horizontal + ombre basse pour lisibilité */}
              <div className="discovery-promo-gradient-h" aria-hidden="true" />
              <div className="discovery-promo-gradient-b" aria-hidden="true" />

              {/* 3. Contenu superposé (Miroir PromoBannerCard mobile) */}
              <div className="discovery-promo-content">
                <div className="discovery-promo-left">
                  <span className="discovery-promo-limited-pill">Offre limitée</span>
                  <h3 className="discovery-promo-offer-title">{label}</h3>
                  <div className="discovery-promo-discount-row">
                    <span className="discovery-promo-upto">Jusqu&apos;à</span>
                    <div className="discovery-promo-number-group">
                      <span className="discovery-promo-big-num">{discount}</span>
                      <span className="discovery-promo-pct-badge">%</span>
                    </div>
                  </div>
                  <p className="discovery-promo-place-sub">
                    {act.name} · {valid}
                  </p>
                </div>

                <div className="discovery-promo-right">
                  <span className="discovery-promo-claim-btn">Profiter</span>
                </div>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
