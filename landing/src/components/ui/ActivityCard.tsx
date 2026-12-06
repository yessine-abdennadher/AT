import React from 'react';
import { MapPin, ParkingCircle, Star, Tag, Wifi } from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { useLanguage } from '../../context/LanguageContext';
import { FavoriteButton } from './FavoriteButton';
import '../../styles/activity-card.css';

export interface ActivityCardProps {
  activity: DemoActivity;
  variant?: 'compact' | 'explore' | 'showcase';
  onSelect?: (activity: DemoActivity) => void;
}

const FALLBACK_IMAGE = '/hero-poster.jpg';

const isPromotionActive = (activity: DemoActivity): boolean => {
  const promo = activity.promotion;
  if (!promo?.isPromo || promo.discountPercent <= 0) return false;
  if (!promo.validUntil) return true;
  const expiry = Date.parse(promo.validUntil);
  return Number.isNaN(expiry) || expiry >= Date.now();
};

export const ActivityCard: React.FC<ActivityCardProps> = ({
  activity,
  variant = 'compact',
  onSelect,
}) => {
  const { t, language } = useLanguage();

  const priceText =
    activity.price === 0
      ? language === 'ar'
        ? 'مجاني'
        : t('discovery.freeEntry') || (language === 'en' ? 'Free' : 'Gratuit')
      : language === 'ar'
        ? `${activity.price} د.ت`
        : `${activity.price} DT`;

  const imageSrc = activity.imageUrl || FALLBACK_IMAGE;

  const handleImgError = (e: React.SyntheticEvent<HTMLImageElement>) => {
    const img = e.currentTarget;
    if (img.dataset.fallbackApplied) return;
    img.dataset.fallbackApplied = '1';
    img.src = FALLBACK_IMAGE;
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      onSelect?.(activity);
    }
  };

  if (variant === 'compact' || variant === 'showcase') {
    const isShowcase = variant === 'showcase';
    return (
      <article
        className={`discovery-compact-card${isShowcase ? ' is-showcase' : ''}`}
        onClick={() => onSelect?.(activity)}
        role="button"
        tabIndex={0}
        aria-label={`${activity.name}, ${priceText}`}
        onKeyDown={handleKeyDown}
      >
        <img
          src={imageSrc}
          alt={activity.name}
          className="discovery-compact-img"
          loading="lazy"
          onError={handleImgError}
        />
        <div className="discovery-compact-gradient" aria-hidden="true" />

        <div className="discovery-compact-top">
          <span className="discovery-compact-cat">
            {activity.categoryLabel || activity.category}
          </span>
          <div onClick={(e) => e.stopPropagation()}>
            <FavoriteButton activityId={activity.id} />
          </div>
        </div>

        <div className="discovery-compact-bottom">
          <div className="discovery-compact-pills">
            <span className="discovery-compact-price">{priceText}</span>
            {activity.rating > 0 && (
              <span className="discovery-compact-rating">
                <Star size={11} fill="#FDE047" color="#FDE047" aria-hidden="true" />
                <span>{activity.rating.toFixed(1)}</span>
              </span>
            )}
            <span className="discovery-compact-city">
              <MapPin size={11} aria-hidden="true" />
              <span>{activity.city}</span>
            </span>
          </div>
          <h3 className="discovery-compact-title">{activity.name}</h3>
        </div>
      </article>
    );
  }

  const promoActive = isPromotionActive(activity);

  return (
    <article
      className="ui-explore-card"
      onClick={() => onSelect?.(activity)}
      role="button"
      tabIndex={0}
      aria-label={`${activity.name}, ${priceText}`}
      onKeyDown={handleKeyDown}
    >
      <div className="ui-explore-card-media">
        <img src={imageSrc} alt={activity.name} loading="lazy" onError={handleImgError} />
        {promoActive && activity.promotion && (
          <span className="ui-explore-card-promo">
            <Tag size={10} aria-hidden="true" />-{activity.promotion.discountPercent}%
          </span>
        )}
      </div>

      <div className="ui-explore-card-content">
        <div className="ui-explore-card-top">
          <h2 className="ui-explore-card-title">{activity.name}</h2>
        </div>

        <div className="ui-explore-card-location">
          <MapPin size={12} aria-hidden="true" />
          <span>
            {activity.locationName ? `${activity.locationName} · ` : ''}
            {activity.city}
          </span>
        </div>

        <div className="ui-explore-card-meta">
          <span>{activity.categoryLabel || activity.category}</span>
          {activity.rating > 0 && (
            <span className="ui-explore-card-rating">
              <Star size={12} fill="currentColor" aria-hidden="true" />
              <span>{activity.rating.toFixed(1)}</span>
            </span>
          )}
        </div>

        <div className="ui-explore-card-bottom">
          <span className="ui-explore-card-price">{priceText}</span>
          <div className="ui-explore-card-amenities">
            {activity.parkingAccess && activity.parkingAccess !== 'none' && (
              <ParkingCircle size={14} aria-label="Parking" />
            )}
            {activity.wifiQuality && activity.wifiQuality !== 'none' && (
              <Wifi size={14} aria-label="Wi-Fi" />
            )}
          </div>
        </div>
      </div>

      <div className="ui-explore-card-fav" onClick={(e) => e.stopPropagation()}>
        <FavoriteButton activityId={activity.id} size="sm" />
      </div>
    </article>
  );
};
