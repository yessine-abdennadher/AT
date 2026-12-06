import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Eye,
  MessageCircle,
  Phone,
  MapPin,
  Check,
  TrendingUp,
  Tag,
  CalendarDays,
  Lock,
  Sparkles,
  Lightbulb,
} from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';
import type { PartnerActivity, PartnerDashboardData, PartnerTier } from '../../../services/partnerService';

interface PartnerPerformanceTabProps {
  data: PartnerDashboardData | null;
  activities: PartnerActivity[];
  tier: PartnerTier;
  isPro: boolean;
  isPremium: boolean;
}

export const PartnerPerformanceTab: React.FC<PartnerPerformanceTabProps> = ({
  data,
  activities,
  tier,
  isPro,
  isPremium,
}) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'30d' | 'all'>('30d');

  // Règle de fiabilité : Si compte Standard, la fenêtre est strictement restreinte aux 30 derniers jours
  const activePeriod: '30d' | 'all' = !isPro && analyticsPeriod === 'all' ? '30d' : analyticsPeriod;

  const metric = (shortKey: 'viewsCount' | 'whatsappClicks' | 'phoneClicks' | 'mapsClicks') =>
    activities.reduce((total, activity) => {
      const analytics = activity.analytics;
      if (!analytics) return total;
      const periodKey = `${shortKey}30d` as keyof NonNullable<PartnerActivity['analytics']>;
      const value =
        activePeriod === '30d' && typeof analytics[periodKey] === 'number'
          ? analytics[periodKey]
          : analytics[shortKey];
      return total + (typeof value === 'number' ? value : 0);
    }, 0);

  const views = metric('viewsCount');
  const whatsappClicks = metric('whatsappClicks');
  const phoneClicks = metric('phoneClicks');
  const mapsClicks = metric('mapsClicks');
  const contacts = whatsappClicks + phoneClicks;
  const conversion = views ? Math.min(100, Number(((contacts / views) * 100).toFixed(1))) : 0;

  // Recherche de promotion active sur les fiches du partenaire
  const activePromo = activities.find((a) => a.promotion?.isPromo)?.promotion;

  // Décompte des événements planifiés
  const totalEvents = activities.reduce((acc, a) => acc + (a.events?.length || 0), 0);

  return (
    <div className="partner-tab-content page-enter">
      {/* En-tête & Bascule Temporelle */}
      <section className="partner-performance-summary" id="performances" aria-labelledby="partner-performance-title" style={{ marginTop: 0 }}>
        <div className="partner-performance-heading">
          <div>
            <p className="partner-dashboard-eyebrow">{t('partnerDashboard.performanceEyebrow')}</p>
            <h2 id="partner-performance-title">{t('partnerDashboard.performanceTitle')}</h2>
          </div>

          {/* Sélecteur de Période (30j vs Historique Total) */}
          <div className="partner-period-switch" role="group" aria-label={t('partnerDashboard.analyticsPeriod')}>
            <button
              type="button"
              aria-pressed={activePeriod === '30d'}
              className={activePeriod === '30d' ? 'active' : ''}
              onClick={() => setAnalyticsPeriod('30d')}
            >
              {t('partnerDashboard.period.30d')}
            </button>
            <button
              type="button"
              aria-pressed={activePeriod === 'all'}
              className={activePeriod === 'all' ? 'active' : ''}
              onClick={() => {
                if (!isPro) {
                  navigate('/partenaire#tarifs');
                } else {
                  setAnalyticsPeriod('all');
                }
              }}
              title={!isPro ? 'Réservé aux forfaits Pro & Premium' : undefined}
            >
              {!isPro && <Lock size={12} style={{ marginInlineEnd: 4, verticalAlign: 'middle' }} />}
              {t('partnerDashboard.period.all')}
            </button>
          </div>
        </div>

        {/* Grille des 5 Indicateurs de Performance */}
        <div className="partner-performance-grid">
          <article>
            <Eye size={20} />
            <strong>{views}</strong>
            <span>{t('partnerDashboard.views')}</span>
          </article>
          <article>
            <MessageCircle size={20} />
            <strong>{whatsappClicks}</strong>
            <span>{t('partnerDashboard.whatsappClicks')}</span>
          </article>
          <article>
            <Phone size={20} />
            <strong>{phoneClicks}</strong>
            <span>{t('partnerDashboard.phoneClicks')}</span>
          </article>
          <article>
            <MapPin size={20} />
            <strong>{mapsClicks}</strong>
            <span>{t('partnerDashboard.mapsClicks')}</span>
          </article>
          <article>
            <TrendingUp size={20} />
            <strong>{conversion}%</strong>
            <span>{t('partnerDashboard.contactConversion')}</span>
          </article>
        </div>
      </section>

      {/* Avantages selon le Forfait & Optimisations */}
      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(300px, 1fr))', gap: '16px', marginTop: '20px' }}>
        {/* Conseil d'Optimisation Dynamique */}
        <div className="partner-kpi" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-primary)' }}>
            <Lightbulb size={18} />
            <strong style={{ fontSize: '0.95rem' }}>Conseil de visibilité</strong>
          </div>
          <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            {views === 0
              ? 'Complétez les photos et les horaires de votre établissement pour attirer vos premiers visiteurs.'
              : conversion >= 15
              ? `Bravo ! Votre taux de conversion direct (${conversion}%) est excellent. Vos informations WhatsApp et téléphone convertissent très bien.`
              : 'Ajoutez une offre promotionnelle ou une remise directe pour inciter vos visiteurs à vous contacter sur WhatsApp.'}
          </p>
        </div>

        {/* Statut Offres Pro & Événements Premium */}
        {isPro ? (
          <div className="partner-kpi" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: '#b45309' }}>
              <Tag size={18} />
              <strong style={{ fontSize: '0.95rem' }}>Offre promotionnelle en cours</strong>
            </div>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              {activePromo
                ? `Offre active : « ${activePromo.promoLabel} » avec remise de -${activePromo.discountPercent}%.`
                : 'Aucune offre active actuellement. Vous pouvez configurer une remise depuis l’onglet « Établissements ».'}
            </p>
            {isPremium && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', fontSize: '0.8rem', color: '#6b21a8', marginTop: '4px' }}>
                <CalendarDays size={14} />
                <span>{totalEvents} événement(s) programmé(s) avec diffusion prioritaire VIP.</span>
              </div>
            )}
          </div>
        ) : (
          <div className="partner-kpi" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '8px', border: '1px solid var(--border-accent)' }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', color: 'var(--color-primary)' }}>
              <Sparkles size={18} />
              <strong style={{ fontSize: '0.95rem' }}>Passez au Forfait Pro</strong>
            </div>
            <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
              Débloquez l’historique de performances illimité, publiez des réductions directes (-X%) et envoyez des alertes Push à vos clients.
            </p>
            <button
              type="button"
              className="partner-primary-button"
              style={{ marginTop: '6px', minHeight: '38px', padding: '6px 14px', fontSize: '0.85rem' }}
              onClick={() => navigate('/partenaire#tarifs')}
            >
              <span>Découvrir le Pack Pro</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
