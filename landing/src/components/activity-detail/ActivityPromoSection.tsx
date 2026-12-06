import React from 'react';
import { Calendar, Sparkles, Tag } from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { useLanguage } from '../../context/LanguageContext';

interface ActivityPromoSectionProps {
  activity: DemoActivity;
  highlighted?: boolean;
}

export const ActivityPromoSection: React.FC<ActivityPromoSectionProps> = ({
  activity,
  highlighted = false,
}) => {
  const { language } = useLanguage();
  const promo = activity.promotion;
  if (!promo?.isPromo || promo.discountPercent <= 0) return null;

  const title =
    language === 'ar'
      ? 'عرض حصري'
      : language === 'en'
        ? 'Exclusive Offer'
        : 'Offre Exclusive Partenaire';

  const subtitle = promo.promoLabel || (language === 'ar'
    ? `خصم ${promo.discountPercent}% عند ${activity.name}`
    : language === 'en'
      ? `${promo.discountPercent}% off at ${activity.name}`
      : `Profitez de -${promo.discountPercent}% chez ${activity.name}`);

  return (
    <section
      id="activity-promo-section"
      className="activity-detail-section"
      style={{
        border: highlighted
          ? '2px solid rgba(249, 115, 22, 0.65)'
          : '1px solid rgba(249, 115, 22, 0.28)',
        background:
          'linear-gradient(135deg, rgba(249, 115, 22, 0.1) 0%, rgba(234, 88, 12, 0.04) 100%)',
        borderRadius: 'var(--radius-xl)',
        padding: '20px',
      }}
    >
      <div
        style={{
          display: 'flex',
          flexWrap: 'wrap',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: '12px',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <div
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '14px',
              background: 'linear-gradient(135deg, #f97316, #ea580c)',
              color: '#ffffff',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
            }}
          >
            <Tag size={20} aria-hidden="true" />
          </div>
          <div>
            <div
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '6px',
                fontSize: '0.78rem',
                fontWeight: 800,
                textTransform: 'uppercase',
                letterSpacing: '0.04em',
                color: '#ea580c',
              }}
            >
              <Sparkles size={13} aria-hidden="true" />
              <span>{title}</span>
            </div>
            <h2
              style={{
                margin: '4px 0 0',
                fontSize: '1.15rem',
                fontWeight: 800,
                color: 'var(--text-primary)',
              }}
            >
              {subtitle}
            </h2>
          </div>
        </div>

        <span
          style={{
            padding: '8px 16px',
            borderRadius: 'var(--radius-full)',
            background: 'linear-gradient(135deg, #f97316, #ea580c)',
            color: '#ffffff',
            fontSize: '1.05rem',
            fontWeight: 900,
          }}
        >
          -{promo.discountPercent}%
        </span>
      </div>

      {promo.validUntil && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            marginTop: '12px',
            fontSize: '0.85rem',
            fontWeight: 600,
            color: 'var(--text-secondary)',
          }}
        >
          <Calendar size={14} aria-hidden="true" />
          <span>
            {language === 'ar'
              ? `صالح حتى: ${promo.validUntil}`
              : language === 'en'
                ? `Valid until: ${promo.validUntil}`
                : `Valable jusqu'au : ${promo.validUntil}`}
          </span>
        </div>
      )}
    </section>
  );
};
