import React from 'react';
import { Link } from 'react-router-dom';
import {
  BookOpen,
  Building2,
  CalendarDays,
  ChevronRight,
  Clock,
  ExternalLink,
  Gift,
  Music,
  Pencil,
  Plus,
  Power,
  Star,
  Tag,
  Trash2,
  Utensils,
  BellRing,
  Eye,
  X,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import type { PartnerActivity } from '../../../services/partnerService';

interface PartnerVenueTabProps {
  activities: PartnerActivity[];
  visibleActivities: PartnerActivity[];
  filter: 'all' | 'approved' | 'pending';
  setFilter: (filter: 'all' | 'approved' | 'pending') => void;
  isPro: boolean;
  isPremium: boolean;
  electricityAlertActive: boolean;
  onOpenAddPlace: () => void;
  onOpenPushDialog: () => void;
  onEditActivity: (activity: PartnerActivity) => void;
  onEditPromotion: (activity: PartnerActivity) => void;
  onDisablePromotion: (activityId: string) => void;
  onEditEvent: (activity: PartnerActivity, event?: any) => void;
  onOpenLoyalty: (activity: PartnerActivity) => void;
  onOpenMenu: (activity: PartnerActivity) => void;
  onDeleteActivity: (activity: PartnerActivity) => void;
  onTogglePower: (activity: PartnerActivity) => void;
}

export const PartnerVenueTab: React.FC<PartnerVenueTabProps> = ({
  activities,
  visibleActivities,
  filter,
  setFilter,
  isPro,
  isPremium,
  electricityAlertActive,
  onOpenAddPlace,
  onOpenPushDialog,
  onEditActivity,
  onEditPromotion,
  onDisablePromotion,
  onEditEvent,
  onOpenLoyalty,
  onOpenMenu,
  onDeleteActivity,
  onTogglePower,
}) => {
  const { t } = useLanguage();

  return (
    <div className="partner-tab-content page-enter">
      {/* En-tête de section Établissements */}
      <div className="partner-list-heading" id="etablissements">
        <div>
          <p className="partner-dashboard-eyebrow">{t('partnerDashboard.management')}</p>
          <h2>{t('partnerDashboard.yourPlaces')}</h2>
        </div>
        <div className="partner-dashboard-actions">
          <button
            type="button"
            className="partner-secondary-button"
            onClick={onOpenPushDialog}
            disabled={!activities.length}
          >
            <BellRing size={17} />
            <span>{t('partnerDashboard.pushTitle')}</span>
          </button>
          <button
            type="button"
            className="partner-primary-button"
            onClick={onOpenAddPlace}
          >
            <Plus size={17} />
            <span>{t('partnerDashboard.addPlace')}</span>
          </button>
        </div>
      </div>

      {/* Barre de Filtres (Tous / En ligne / En attente) */}
      <div className="partner-filter-row" role="group" aria-label={t('partnerDashboard.filterActivities')}>
        {(['all', 'approved', 'pending'] as const).map((key) => (
          <button
            key={key}
            type="button"
            className={filter === key ? 'active' : ''}
            onClick={() => setFilter(key)}
            aria-pressed={filter === key}
          >
            {t(`partnerDashboard.filter.${key}`)}
          </button>
        ))}
      </div>

      {/* Liste des Établissements ou État Vide */}
      {visibleActivities.length === 0 ? (
        <div className="partner-empty-state">
          <Utensils size={32} />
          <h2>
            {activities.length
              ? t('partnerDashboard.noFilteredPlaces')
              : t('partnerDashboard.noPlaces')}
          </h2>
          <p>
            {activities.length
              ? t('partnerDashboard.changeFilter')
              : t('partnerDashboard.addFirstPlace')}
          </p>
          {activities.length === 0 && (
            <button
              type="button"
              className="partner-primary-button"
              onClick={onOpenAddPlace}
            >
              <Plus size={16} />
              <span>{t('partnerDashboard.addPlace')}</span>
            </button>
          )}
        </div>
      ) : (
        <div className="partner-activity-grid">
          {visibleActivities.map((activity) => {
            const hasMenu = Boolean(activity.menuUrl || activity.menuImageUrl);
            const priceLabel =
              activity.priceMin != null || activity.priceMax != null
                ? `${activity.priceMin ?? activity.priceMax}${
                    activity.priceMin != null &&
                    activity.priceMax != null &&
                    activity.priceMin !== activity.priceMax
                      ? `–${activity.priceMax}`
                      : ''
                  } DT`
                : activity.price > 0
                ? `${activity.price} DT`
                : t('hamlaDiscovery.unknownPrice');

            return (
              <article className="partner-venue-card" key={activity._id}>
                {/* Zone 1 : Miniature carrée, Identité, Prix & Corbeille isolée */}
                <div className="partner-venue-top">
                  <div className="partner-venue-thumb">
                    {activity.imageUrl ? (
                      <img src={activity.imageUrl} alt={activity.name} loading="lazy" />
                    ) : (
                      <span>
                        <Building2 size={24} />
                      </span>
                    )}
                  </div>

                  <div className="partner-venue-head">
                    <div className="partner-venue-name-row">
                      <h3>{activity.name}</h3>
                      <div className="partner-venue-head-right">
                        <span className="partner-venue-price-pill">{priceLabel}</span>
                        <button
                          type="button"
                          className="partner-venue-trash-btn"
                          onClick={() => onDeleteActivity(activity)}
                          aria-label={`${t('partnerDashboard.delete')} ${activity.name}`}
                          title={t('partnerDashboard.delete')}
                        >
                          <Trash2 size={15} />
                        </button>
                      </div>
                    </div>

                    <p className="partner-venue-location">
                      {[activity.city, activity.category].filter(Boolean).join(' · ')}
                    </p>

                    <div className="partner-venue-status-row">
                      <span
                        className={`partner-venue-status-dot ${
                          activity.isApproved ? 'is-online' : 'is-pending'
                        }`}
                      />
                      <span
                        className={`partner-venue-status-text ${
                          activity.isApproved ? 'is-online' : 'is-pending'
                        }`}
                      >
                        {activity.isApproved
                          ? t('partnerDashboard.statusOnline')
                          : t('partnerDashboard.statusPending')}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Zone 2 : Barre des 3 métriques clés en pilules douces */}
                <div className="partner-venue-metrics">
                  <span className="partner-venue-metric">
                    <Clock size={13} className="is-emerald" />
                    <span>
                      {activity.openingTime && activity.closingTime
                        ? `${activity.openingTime} – ${activity.closingTime}`
                        : t('partnerDashboard.hoursNotSet')}
                    </span>
                  </span>
                  <span className="partner-venue-metric-sep" aria-hidden="true">|</span>
                  <span className={`partner-venue-metric ${hasMenu ? 'is-indigo' : ''}`}>
                    <BookOpen size={13} />
                    <span>{hasMenu ? 'Menu à jour' : 'Sans menu'}</span>
                  </span>
                  <span className="partner-venue-metric-sep" aria-hidden="true">|</span>
                  <span className="partner-venue-metric">
                    <Star size={13} className="is-amber" />
                    <span>
                      {activity.reviewsCount
                        ? `${activity.rating || 0} (${activity.reviewsCount})`
                        : '0 (0)'}
                    </span>
                  </span>
                </div>

                {/* Zone 3 : Promotion en cours si active */}
                {activity.promotion?.isPromo && (
                  <div className="partner-venue-promo-row">
                    <button
                      type="button"
                      className="partner-venue-promo-main"
                      onClick={() => onEditPromotion(activity)}
                    >
                      <span className="partner-venue-promo-pill">
                        <Tag size={12} />
                        <span>
                          {activity.promotion.promoLabel || `-${activity.promotion.discountPercent}%`}
                        </span>
                      </span>
                      <span className="partner-venue-promo-sub">
                        {activity.promotion.validUntil || 'Offre active'}
                      </span>
                      <ChevronRight size={14} />
                    </button>
                    {isPro && (
                      <button
                        type="button"
                        className="partner-venue-promo-clear"
                        onClick={() => onDisablePromotion(activity._id)}
                        title={t('partnerDashboard.disablePromotion')}
                        aria-label={t('partnerDashboard.disablePromotion')}
                      >
                        <X size={14} />
                      </button>
                    )}
                  </div>
                )}

                {/* Zone 4 : Événements associés */}
                {Boolean(activity.events && activity.events.length > 0) && (
                  <div className="partner-venue-events-box">
                    <div className="partner-venue-events-head">
                      <span className="partner-venue-events-title">
                        <Music size={13} />
                        <span>Soirées &amp; Événements ({activity.events?.length})</span>
                      </span>
                      {isPremium && (
                        <button
                          type="button"
                          className="partner-venue-add-event-btn"
                          onClick={() => onEditEvent(activity)}
                        >
                          <Plus size={13} />
                          <span>Ajouter</span>
                        </button>
                      )}
                    </div>
                    {activity.events?.map((event, index) => (
                      <button
                        type="button"
                        className="partner-card-event partner-event-action"
                        key={event._id || `${activity._id}-${index}`}
                        onClick={() => onEditEvent(activity, event)}
                      >
                        <CalendarDays size={14} />
                        <span>
                          {event.title}
                          {event.date ? ` · ${event.date}` : ''}
                        </span>
                        <Pencil size={13} />
                      </button>
                    ))}
                  </div>
                )}

                {/* Zone 5 : 3 Boutons d'Action Ergonomiques (Modifier, Menu, Aperçu — Parité Mobile) */}
                <div className="partner-venue-actions">
                  <button
                    type="button"
                    className="partner-venue-action-btn is-edit"
                    onClick={() => onEditActivity(activity)}
                  >
                    <Pencil size={15} />
                    <span>Modifier</span>
                  </button>

                  <button
                    type="button"
                    className="partner-venue-action-btn is-menu"
                    onClick={() => onOpenMenu(activity)}
                  >
                    <Utensils size={15} />
                    <span>Menu</span>
                  </button>

                  <Link
                    className="partner-venue-action-btn is-preview"
                    to={`/activites/${encodeURIComponent(activity._id)}`}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <Eye size={15} />
                    <span>Aperçu</span>
                  </Link>
                </div>

                {/* Outils rapides Pro / Premium / Fidélité discrets si disponibles */}
                {(isPro || isPremium) && (
                  <div className="partner-venue-pro-strip">
                    {isPro && (
                      <button
                        type="button"
                        className="partner-venue-mini-pill"
                        onClick={() => onEditPromotion(activity)}
                      >
                        <Tag size={12} />
                        <span>{t('partnerDashboard.promotion')}</span>
                      </button>
                    )}
                    {isPremium && (
                      <button
                        type="button"
                        className="partner-venue-mini-pill"
                        onClick={() => onEditEvent(activity)}
                      >
                        <CalendarDays size={12} />
                        <span>{t('partnerDashboard.event')}</span>
                      </button>
                    )}
                    <button
                      type="button"
                      className="partner-venue-mini-pill"
                      onClick={() => onOpenLoyalty(activity)}
                    >
                      <Gift size={12} />
                      <span>{t('partnerDashboard.loyaltyTitle')}</span>
                    </button>
                  </div>
                )}

                {/* Bascule Mode Secours Électrique si alerte active */}
                {electricityAlertActive && (
                  <div className="partner-power-row">
                    <span>
                      <Power size={15} />
                      {t('partnerDashboard.powerMode')}
                    </span>
                    <button
                      type="button"
                      role="switch"
                      aria-checked={activity.powerBackupMode !== false}
                      className={`partner-switch ${activity.powerBackupMode !== false ? 'on' : ''}`}
                      onClick={() => onTogglePower(activity)}
                      aria-label={t('partnerDashboard.powerMode')}
                    >
                      <i />
                    </button>
                  </div>
                )}
              </article>
            );
          })}
        </div>
      )}

      {/* Note d'Information Modération */}
      <p className="partner-moderation-note">
        <Eye size={15} />
        <span>{t('partnerDashboard.moderationNote')}</span>
      </p>
    </div>
  );
};
