import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Award,
  Building2,
  Check,
  ChevronRight,
  Clock3,
  ShieldCheck,
  Star,
  Utensils,
  BarChart3,
  BellRing,
  Plus,
  Power,
  Sparkles,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import type { PartnerDashboardData, PartnerTier } from '../../../services/partnerService';

interface PartnerOverviewTabProps {
  user: any;
  data: PartnerDashboardData | null;
  tier: PartnerTier;
  isPremium: boolean;
  activitiesCount: number;
  electricityAlertActive: boolean;
  onOpenPushDialog: () => void;
  onOpenAddPlace: () => void;
}

export const PartnerOverviewTab: React.FC<PartnerOverviewTabProps> = ({
  user,
  data,
  tier,
  isPremium,
  activitiesCount,
  electricityAlertActive,
  onOpenPushDialog,
  onOpenAddPlace,
}) => {
  const { t } = useLanguage();
  const navigate = useNavigate();

  return (
    <div className="partner-tab-content page-enter">
      {/* 1. Carte Identité & Forfait */}
      <header className="partner-dashboard-hero" id="apercu">
        <div className="partner-dashboard-identity">
          <span className="partner-dashboard-icon">
            <Building2 size={26} />
          </span>
          <div>
            <p className="partner-dashboard-eyebrow">{t('partnerDashboard.eyebrow')}</p>
            <h1>{user?.establishmentName || t('partnerDashboard.title')}</h1>
            <p>
              {user?.name} <span aria-hidden="true">·</span> {user?.email}
            </p>
          </div>
        </div>
        <span className={`partner-tier-badge tier-${tier}`}>
          {t(`partnerDashboard.tier.${tier}`)}
        </span>
      </header>

      {/* 2. Carte Statut & Privilèges Forfait (Parité Mobile TFARHIDA) */}
      <div className={`partner-tier-status-card is-${tier}`}>
        <div className="partner-tier-status-orb" aria-hidden="true" />
        <div className="partner-tier-status-left">
          <span className="partner-tier-status-squircle">
            {tier === 'premium' ? (
              <Award size={21} />
            ) : tier === 'pro' ? (
              <Star size={21} />
            ) : (
              <ShieldCheck size={21} />
            )}
          </span>
          <div className="partner-tier-status-text">
            <strong>TFARHIDA {tier.toUpperCase()}</strong>
            <p>
              {tier === 'premium'
                ? 'Visibilité maximale, événements & stats avancées'
                : tier === 'pro'
                ? 'Promotions %, galeries 5 photos & stats actives'
                : 'Fiche en ligne · Débloquez les promos & la fidélité'}
            </p>
          </div>
        </div>
        <button
          type="button"
          className="partner-tier-status-cta"
          onClick={() => navigate('/partenaire#tarifs')}
        >
          <span>
            {tier === 'premium' ? 'Privilèges' : tier === 'pro' ? 'Passer VIP' : 'Passer Pro'}
          </span>
          <ChevronRight size={15} />
        </button>
      </div>

      {/* 3. Indicateurs Clés Globaux (KPIs) */}
      {data && (
        <div className="partner-kpi-grid" aria-label={t('partnerDashboard.metrics')}>
          <article className="partner-kpi">
            <span>
              <Building2 size={18} />
            </span>
            <strong>{data.stats.total}</strong>
            <p>{t('partnerDashboard.establishments')}</p>
          </article>
          <article className="partner-kpi">
            <span className="success">
              <Check size={18} />
            </span>
            <strong>{data.stats.approved}</strong>
            <p>{t('partnerDashboard.online')}</p>
          </article>
          <article className="partner-kpi">
            <span className="pending">
              <Clock3 size={18} />
            </span>
            <strong>{data.stats.pending}</strong>
            <p>{t('partnerDashboard.pending')}</p>
          </article>
          <article className="partner-kpi">
            <span className="rating">
              <Star size={18} />
            </span>
            <strong>{data.stats.totalReviews}</strong>
            <p>{t('partnerDashboard.reviews')}</p>
          </article>
          <article className="partner-kpi">
            <span className="rating">
              <Star size={18} />
            </span>
            <strong>
              {data.stats.totalReviews
                ? Number(data.stats.averageRating || 0).toFixed(1)
                : '—'}
            </strong>
            <p>{t('partnerDashboard.averageRating')}</p>
          </article>
        </div>
      )}

      {/* 4. Statut Électricité & Réseau de Secours si activé */}
      {electricityAlertActive && (
        <div className="partner-power-alert-banner">
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <Power size={20} color="var(--color-primary)" />
            <div>
              <strong style={{ fontSize: '0.95rem' }}>Système de secours électrique actif</strong>
              <p style={{ margin: '3px 0 0', fontSize: '0.825rem', color: 'var(--text-secondary)' }}>
                Vos clients sont informés en temps réel de votre équipement en groupe électrogène / secours.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* 5. Raccourcis Rapides vers les autres Espaces */}
      <div className="partner-overview-shortcuts">
        <h3 style={{ margin: '0 0 14px', fontSize: '1.05rem', fontFamily: 'var(--font-heading)' }}>
          Actions rapides
        </h3>
        <div className="partner-dashboard-actions">
          <button
            type="button"
            className="partner-primary-button"
            onClick={onOpenAddPlace}
          >
            <Plus size={17} />
            <span>{t('partnerDashboard.addPlace')}</span>
          </button>
          <Link
            to="/partenaire/espace/etablissements"
            className="partner-secondary-button"
          >
            <Utensils size={17} />
            <span>{t('partnerDashboard.yourPlaces')}</span>
          </Link>
          <Link
            to="/partenaire/espace/performances"
            className="partner-secondary-button"
          >
            <BarChart3 size={17} />
            <span>{t('partnerDashboard.performanceTitle')}</span>
          </Link>
          <button
            type="button"
            className="partner-secondary-button"
            onClick={onOpenPushDialog}
            disabled={!activitiesCount}
          >
            <BellRing size={17} />
            <span>{t('partnerDashboard.pushTitle')}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
