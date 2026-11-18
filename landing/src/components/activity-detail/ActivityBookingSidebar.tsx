import React from 'react';
import { Star, MessageCircle, Phone, ExternalLink, MapPin, Clock, Zap, ShieldCheck, Sparkles, Wifi, Car } from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { useLanguage } from '../../context/LanguageContext';

const InstagramIcon: React.FC<{ size?: number }> = ({ size = 16 }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
    <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
    <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
  </svg>
);

interface ActivityBookingSidebarProps {
  activity: DemoActivity;
  averageRating: number;
  reviewsCount: number;
}

export const ActivityBookingSidebar: React.FC<ActivityBookingSidebarProps> = ({
  activity,
  averageRating,
  reviewsCount,
}) => {
  const { t } = useLanguage();

  const cleanWhatsapp = (activity.whatsapp || '').replace(/[^0-9]/g, '');
  const cleanPhone = (activity.phone || '').trim();

  // Priorité aux avis réels reçus, avec repli sur la note officielle de l'activité
  const ratingValue = reviewsCount > 0 ? averageRating : (activity.rating || 0);
  const countValue = reviewsCount > 0 ? reviewsCount : (activity.reviewCount || 0);
  const priceKnown = activity.priceMin != null || activity.priceMax != null || activity.price > 0;
  const priceText = activity.priceMin != null || activity.priceMax != null
    ? activity.priceMin != null && activity.priceMax != null && activity.priceMin !== activity.priceMax
      ? `${activity.priceMin}–${activity.priceMax} DT`
      : `${activity.priceMin ?? activity.priceMax} DT`
    : activity.price > 0 ? `${activity.price} DT` : '';
  const socialUrl = (value: string, network: 'instagram' | 'tiktok') =>
    /^https?:\/\//i.test(value) ? value : `https://${network}.com/${value.replace(/^@/, '')}`;

  const mapsUrl =
    activity.coordinates?.latitude && activity.coordinates?.longitude
      ? `https://www.google.com/maps?q=${activity.coordinates.latitude},${activity.coordinates.longitude}`
      : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
        `${activity.name} ${activity.locationName || activity.city}`
      )}`;

  return (
    <aside className="activity-detail-sidebar" aria-label="Réservation et contact">
      <div className="activity-detail-booking-card">
      

        {/* Prix & Note */}
        <div className="activity-detail-price-box">
          <div>
            {priceKnown ? (
              <>
                <span className="activity-detail-price-amount">{priceText}</span>
                {activity.priceUnit && <span className="activity-detail-price-label"> / {t(`hamlaDiscovery.per${activity.priceUnit[0].toUpperCase()}${activity.priceUnit.slice(1)}`)}</span>}
              </>
            ) : (
              <span className="activity-detail-price-amount" style={{ fontSize: '1.1rem' }}>
                {t('hamlaDiscovery.unknownPrice')}
              </span>
            )}
          </div>

          {ratingValue > 0 ? (
            <div className="activity-detail-rating-pill">
              <Star size={15} fill="#D97706" color="#D97706" aria-hidden="true" />
              <span>{ratingValue.toFixed(1)}</span>
              {countValue > 0 && (
                <span style={{ fontSize: '0.8rem', opacity: 0.85, fontWeight: 600 }}>
                  ({countValue})
                </span>
              )}
            </div>
          ) : (
            <div
              className="activity-detail-rating-pill"
              style={{ background: 'rgba(2, 132, 199, 0.1)', color: 'var(--color-primary)' }}
            >
              <Sparkles size={14} aria-hidden="true" />
              <span>Nouveau lieu</span>
            </div>
          )}
        </div>

        {/* Actions de Contact Direct */}
        <div className="activity-detail-actions-list">
          {cleanWhatsapp && (
            <a
              href={`https://wa.me/${cleanWhatsapp}?text=${encodeURIComponent(
                `Bonjour, je souhaite réserver via Tfarhida : ${activity.name}`
              )}`}
              target="_blank"
              rel="noopener noreferrer"
              className="activity-detail-btn-whatsapp"
            >
              <MessageCircle size={19} aria-hidden="true" />
              <span>Réserver sur WhatsApp</span>
            </a>
          )}

          {cleanPhone && (
            <a href={`tel:${cleanPhone}`} className="activity-detail-btn-phone">
              <Phone size={17} aria-hidden="true" />
              <span>
                {t('detail.call')} ({cleanPhone})
              </span>
            </a>
          )}

          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="activity-detail-btn-phone"
            style={{ fontSize: '0.88rem' }}
          >
            <ExternalLink size={16} aria-hidden="true" />
            <span>Itinéraire Google Maps</span>
          </a>
        </div>

        {/* Informations pratiques */}
        <div
          style={{
            display: 'flex',
            flexDirection: 'column',
            gap: '12px',
            paddingTop: '14px',
            borderTop: '1px solid var(--border-subtle)',
          }}
        >
          <div className="activity-detail-info-row">
            <MapPin size={16} color="var(--color-primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>{activity.locationName || activity.city}</span>
          </div>

          <div className="activity-detail-info-row">
            <Clock size={16} color="var(--color-primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>{t('hamlaDiscovery.hoursToConfirm')}</span>
          </div>

          {activity.parkingAccess && <div className="activity-detail-info-row"><Car size={16} color="var(--color-primary)" aria-hidden="true" /><span>{t('hamlaDiscovery.parking')}: {t(`hamlaDiscovery.${activity.parkingAccess}`)}</span></div>}
          {activity.wifiQuality && <div className="activity-detail-info-row"><Wifi size={16} color="var(--color-primary)" aria-hidden="true" /><span>{t('hamlaDiscovery.wifi')}: {t(`hamlaDiscovery.${activity.wifiQuality}`)}</span></div>}
          {activity.instagram && <a className="activity-detail-info-row" href={socialUrl(activity.instagram, 'instagram')} target="_blank" rel="noopener noreferrer"><InstagramIcon size={16} /><span>Instagram</span></a>}
          {activity.tiktok && <a className="activity-detail-info-row" href={socialUrl(activity.tiktok, 'tiktok')} target="_blank" rel="noopener noreferrer"><ExternalLink size={16} aria-hidden="true" /><span>TikTok</span></a>}

          {activity.lightingActive && (
            <div className="activity-detail-info-row" style={{ color: '#059669', fontWeight: 700 }}>
              <Zap size={16} color="#059669" style={{ flexShrink: 0 }} aria-hidden="true" />
              <span>Groupe secours électricité actif</span>
            </div>
          )}

          <div className="activity-detail-info-row" style={{ fontSize: '0.82rem', color: 'var(--text-muted)' }}>
            <ShieldCheck size={16} color="var(--color-primary)" style={{ flexShrink: 0 }} aria-hidden="true" />
            <span>Établissement vérifié Tfarhida</span>
          </div>
        </div>
      </div>
    </aside>
  );
};
