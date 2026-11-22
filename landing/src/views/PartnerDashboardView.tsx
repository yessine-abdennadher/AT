import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Building2, CalendarDays, Check, CircleAlert, Clock3, Eye, MapPin, Pencil, Plus, Power, RefreshCw, Star, Tag, Trash2, Utensils, X, Gift, BellRing, MessageCircle, Phone, ExternalLink } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { partnerService, type PartnerActivity, type PartnerActivityInput, type PartnerDashboardData, type PartnerTier } from '../services/partnerService';
import { PartnerEditorDialog, type EditorMode, type EditorValue } from '../components/partner/PartnerEditorDialog';
import { PartnerLoyaltyDialog } from '../components/partner/PartnerLoyaltyDialog';
import { PartnerPushDialog } from '../components/partner/PartnerPushDialog';
import '../styles/partner-dashboard.css';

export function PartnerDashboardView() {
  const { user } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [data, setData] = useState<PartnerDashboardData | null>(null);
  const [electricityAlertActive, setElectricityAlertActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'approved' | 'pending'>('all');
  const [editor, setEditor] = useState<{ mode: EditorMode; activity: PartnerActivity | null; event?: NonNullable<PartnerActivity['events']>[number] | null } | null>(null);
  const [loyaltyActivity, setLoyaltyActivity] = useState<PartnerActivity | null>(null);
  const [pushDialogOpen, setPushDialogOpen] = useState(false);
  const [analyticsPeriod, setAnalyticsPeriod] = useState<'30d' | 'all'>('30d');

  const load = useCallback(async () => {
    setError('');
    try {
      const dashboard = await partnerService.dashboard();
      setData(dashboard);
      const status = await partnerService.systemStatus().catch(() => ({ electricityAlertActive: false }));
      setElectricityAlertActive(Boolean(status.electricityAlertActive));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('partnerDashboard.loadError'));
    }
  }, [t]);

  useEffect(() => { void load().finally(() => setLoading(false)); }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try { await load(); } finally { setRefreshing(false); }
  };

  const tier: PartnerTier = data?.partnerTier || user?.partnerTier || 'standard';
  const isPro = tier === 'pro' || tier === 'premium';
  const isPremium = tier === 'premium';
  const activities = data?.activities || [];
  const visibleActivities = activities.filter((activity) => filter === 'all' || (filter === 'approved' ? activity.isApproved : !activity.isApproved));
  const metric = (shortKey: 'viewsCount' | 'whatsappClicks' | 'phoneClicks' | 'mapsClicks') => activities.reduce((total, activity) => {
    const analytics = activity.analytics;
    if (!analytics) return total;
    const periodKey = `${shortKey}30d` as keyof NonNullable<PartnerActivity['analytics']>;
    const value = analyticsPeriod === '30d' && typeof analytics[periodKey] === 'number'
      ? analytics[periodKey]
      : analytics[shortKey];
    return total + (typeof value === 'number' ? value : 0);
  }, 0);
  const views = metric('viewsCount');
  const contacts = metric('whatsappClicks') + metric('phoneClicks');
  const conversion = views ? Math.min(100, Number(((contacts / views) * 100).toFixed(1))) : 0;

  const saveEditor = async (value: EditorValue) => {
    if (!editor) return;
    if (editor.mode === 'activity') {
      const input = value as PartnerActivityInput;
      if (editor.activity) await partnerService.updateActivity(editor.activity._id, input);
      else await partnerService.createActivity(input);
    } else if (editor.mode === 'promotion' && editor.activity) {
      await partnerService.setPromotion(editor.activity._id, value as NonNullable<PartnerActivity['promotion']>);
    } else if (editor.mode === 'event' && editor.activity) {
      const event = value as NonNullable<PartnerActivity['events']>[number] & { _delete?: boolean };
      if (editor.event?._id && event._delete) await partnerService.deleteEvent(editor.activity._id, editor.event._id);
      else if (editor.event?._id) await partnerService.updateEvent(editor.activity._id, editor.event._id, event);
      else await partnerService.addEvent(editor.activity._id, event);
    }
    setEditor(null);
    await load();
  };

  const deleteActivity = async (activity: PartnerActivity) => {
    if (!window.confirm(t('partnerDashboard.confirmDelete').replace('{name}', activity.name))) return;
    try { await partnerService.deleteActivity(activity._id); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError')); }
  };

  const togglePower = async (activity: PartnerActivity) => {
    try { await partnerService.setPowerMode(activity._id, activity.powerBackupMode === false); await load(); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError')); }
  };

  return <section className="partner-dashboard page-enter">
    <div className="partner-dashboard-topline"><Link to="/partenaire" className="partner-back-link">{t('partnerDashboard.backToPartner')}</Link>
      <button className="partner-refresh-button" onClick={() => void refresh()} disabled={refreshing} aria-label={t('partnerDashboard.refresh')}><RefreshCw size={16} className={refreshing ? 'is-spinning' : ''} />{t('partnerDashboard.refresh')}</button>
    </div>
    <header className="partner-dashboard-hero">
      <div className="partner-dashboard-identity"><span className="partner-dashboard-icon"><Building2 size={25} /></span><div>
        <p className="partner-dashboard-eyebrow">{t('partnerDashboard.eyebrow')}</p>
        <h1>{user?.establishmentName || t('partnerDashboard.title')}</h1>
        <p>{user?.name} <span aria-hidden="true">·</span> {user?.email}</p>
      </div></div>
      <span className={`partner-tier-badge tier-${tier}`}>{t(`partnerDashboard.tier.${tier}`)}</span>
    </header>

    <div className="partner-tier-notice"><div><strong>{t('partnerDashboard.tierSummaryTitle')} · {t(`partnerDashboard.tier.${tier}`)}</strong>
      <p>{tier === 'standard' ? t('partnerDashboard.standardBenefits') : tier === 'pro' ? t('partnerDashboard.proBenefits') : t('partnerDashboard.premiumBenefits')}</p></div>
      {!isPremium && <button className="partner-secondary-button" onClick={() => navigate('/partenaire#tarifs')}>{t('partnerDashboard.seePlans')}</button>}
    </div>

    {data && <div className="partner-kpi-grid" aria-label={t('partnerDashboard.metrics')}>
      <article className="partner-kpi"><span><Building2 size={17} /></span><strong>{data.stats.total}</strong><p>{t('partnerDashboard.establishments')}</p></article>
      <article className="partner-kpi"><span className="success"><Check size={17} /></span><strong>{data.stats.approved}</strong><p>{t('partnerDashboard.online')}</p></article>
      <article className="partner-kpi"><span className="pending"><Clock3 size={17} /></span><strong>{data.stats.pending}</strong><p>{t('partnerDashboard.pending')}</p></article>
      <article className="partner-kpi"><span className="rating"><Star size={17} /></span><strong>{data.stats.totalReviews}</strong><p>{t('partnerDashboard.reviews')}</p></article>
      <article className="partner-kpi"><span className="rating"><Star size={17} /></span><strong>{data.stats.totalReviews ? Number(data.stats.averageRating || 0).toFixed(1) : '—'}</strong><p>{t('partnerDashboard.averageRating')}</p></article>
    </div>}

    {data && <section className="partner-performance-summary" aria-labelledby="partner-performance-title">
      <div className="partner-performance-heading"><div><p className="partner-dashboard-eyebrow">{t('partnerDashboard.performanceEyebrow')}</p><h2 id="partner-performance-title">{t('partnerDashboard.performanceTitle')}</h2></div>
        <div className="partner-period-switch" role="group" aria-label={t('partnerDashboard.analyticsPeriod')}>
          {(['30d', 'all'] as const).map((period) => <button key={period} type="button" aria-pressed={analyticsPeriod === period} className={analyticsPeriod === period ? 'active' : ''} onClick={() => setAnalyticsPeriod(period)}>{t(`partnerDashboard.period.${period}`)}</button>)}
        </div>
      </div>
      <div className="partner-performance-grid">
        <article><Eye size={18} /><strong>{views}</strong><span>{t('partnerDashboard.views')}</span></article>
        <article><MessageCircle size={18} /><strong>{metric('whatsappClicks')}</strong><span>{t('partnerDashboard.whatsappClicks')}</span></article>
        <article><Phone size={18} /><strong>{metric('phoneClicks')}</strong><span>{t('partnerDashboard.phoneClicks')}</span></article>
        <article><MapPin size={18} /><strong>{metric('mapsClicks')}</strong><span>{t('partnerDashboard.mapsClicks')}</span></article>
        <article><Check size={18} /><strong>{conversion}%</strong><span>{t('partnerDashboard.contactConversion')}</span></article>
      </div>
    </section>}

    <div className="partner-list-heading"><div><p className="partner-dashboard-eyebrow">{t('partnerDashboard.management')}</p><h2>{t('partnerDashboard.yourPlaces')}</h2></div>
      <div className="partner-dashboard-actions"><button className="partner-secondary-button" onClick={() => setPushDialogOpen(true)} disabled={!activities.length}><BellRing size={17} />{t('partnerDashboard.pushTitle')}</button><button className="partner-primary-button" onClick={() => setEditor({ mode: 'activity', activity: null })}><Plus size={17} />{t('partnerDashboard.addPlace')}</button></div>
    </div>

    {error && <div className="partner-error-banner" role="alert"><CircleAlert size={18} /><span>{error}</span><button onClick={() => setError('')} aria-label={t('partnerDashboard.dismiss')}><X size={16} /></button></div>}
    {loading ? <div className="partner-loading"><span className="partner-spinner" />{t('partnerDashboard.loading')}</div> : error && !data ? <div className="partner-empty-state"><CircleAlert size={28} /><h2>{t('partnerDashboard.couldNotLoad')}</h2><button className="partner-primary-button" onClick={() => void refresh()}>{t('partnerDashboard.retry')}</button></div> : <>
      <div className="partner-filter-row" role="group" aria-label={t('partnerDashboard.filterActivities')}>
        {(['all', 'approved', 'pending'] as const).map((key) => <button key={key} className={filter === key ? 'active' : ''} onClick={() => setFilter(key)} aria-pressed={filter === key}>{t(`partnerDashboard.filter.${key}`)}</button>)}
      </div>
      {visibleActivities.length === 0 ? <div className="partner-empty-state"><Utensils size={30} /><h2>{activities.length ? t('partnerDashboard.noFilteredPlaces') : t('partnerDashboard.noPlaces')}</h2>
        <p>{activities.length ? t('partnerDashboard.changeFilter') : t('partnerDashboard.addFirstPlace')}</p>{activities.length === 0 && <button className="partner-primary-button" onClick={() => setEditor({ mode: 'activity', activity: null })}><Plus size={16} />{t('partnerDashboard.addPlace')}</button>}</div> :
        <div className="partner-activity-grid">{visibleActivities.map((activity) => <article className="partner-activity-card" key={activity._id}>
          <div className="partner-activity-cover">{activity.imageUrl ? <img src={activity.imageUrl} alt={activity.name} loading="lazy" /> : <span><Building2 size={28} /></span>}
            <span className={`partner-status ${activity.isApproved ? 'approved' : 'pending'}`}>{activity.isApproved ? t('partnerDashboard.statusOnline') : t('partnerDashboard.statusPending')}</span></div>
          <div className="partner-activity-content"><div className="partner-activity-title"><div><h3>{activity.name}</h3><p><MapPin size={14} />{[activity.city, activity.address].filter(Boolean).join(' · ')}</p></div>
            <strong>{activity.priceMin != null || activity.priceMax != null
              ? `${activity.priceMin ?? activity.priceMax}${activity.priceMin != null && activity.priceMax != null && activity.priceMin !== activity.priceMax ? `–${activity.priceMax}` : ''} DT`
              : activity.price > 0 ? `${activity.price} DT` : t('hamlaDiscovery.unknownPrice')}</strong></div>
          {(activity.district || activity.parkingAccess || activity.wifiQuality) && <p className="partner-activity-discovery-facts">
            {[activity.district && t(`hamlaDiscovery.districts.${activity.district}`),
              activity.parkingAccess && `${t('hamlaDiscovery.parking')}: ${t(`hamlaDiscovery.${activity.parkingAccess}`)}`,
              activity.wifiQuality && `${t('hamlaDiscovery.wifi')}: ${t(`hamlaDiscovery.${activity.wifiQuality}`)}`].filter(Boolean).join(' · ')}
          </p>}
            <p className="partner-activity-description">{activity.description || t('partnerDashboard.noDescription')}</p>
            <div className="partner-activity-meta"><span><Star size={14} />{activity.reviewsCount ? `${activity.rating || 0} (${activity.reviewsCount})` : t('partnerDashboard.noReviews')}</span>
              <span>{activity.openingTime && activity.closingTime ? `${activity.openingTime} – ${activity.closingTime}` : t('partnerDashboard.hoursNotSet')}</span></div>
            {activity.promotion?.isPromo && <div className="partner-card-promo"><Tag size={15} /><span>{activity.promotion.promoLabel} · −{activity.promotion.discountPercent}%</span></div>}
            {activity.events?.map((event, index) => <button type="button" className="partner-card-event partner-event-action" key={event._id || `${activity._id}-${index}`} onClick={() => setEditor({ mode: 'event', activity, event })}><CalendarDays size={15} /><span>{event.title}{event.date ? ` · ${event.date}` : ''}</span><Pencil size={14} /></button>)}
            <div className="partner-card-actions">
              <button className="partner-secondary-button" onClick={() => setEditor({ mode: 'activity', activity })}><Pencil size={15} />{t('partnerDashboard.edit')}</button>
              <Link className="partner-secondary-button" to={`/activites/${encodeURIComponent(activity._id)}`} target="_blank" rel="noreferrer"><ExternalLink size={15} />{t('partnerDashboard.preview')}</Link>
              {isPro && <button className="partner-secondary-button" onClick={() => setEditor({ mode: 'promotion', activity })}><Tag size={15} />{t('partnerDashboard.promotion')}</button>}
              {isPro && activity.promotion?.isPromo && <button className="partner-danger-button" onClick={async () => {
                if (!window.confirm(t('partnerDashboard.confirmDisablePromotion'))) return;
                try { await partnerService.deletePromotion(activity._id); await load(); }
                catch (reason) { setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError')); }
              }}>{t('partnerDashboard.disablePromotion')}</button>}
              {isPremium && <button className="partner-secondary-button" onClick={() => setEditor({ mode: 'event', activity })}><CalendarDays size={15} />{t('partnerDashboard.event')}</button>}
              <button className="partner-secondary-button" onClick={() => setLoyaltyActivity(activity)}><Gift size={15} />{t('partnerDashboard.loyaltyTitle')}</button>
              <button className="partner-danger-button" onClick={() => void deleteActivity(activity)} aria-label={`${t('partnerDashboard.delete')} ${activity.name}`}><Trash2 size={16} /></button>
            </div>
            {electricityAlertActive && <div className="partner-power-row"><span><Power size={15} />{t('partnerDashboard.powerMode')}</span><button type="button" role="switch" aria-checked={activity.powerBackupMode !== false} className={`partner-switch ${activity.powerBackupMode !== false ? 'on' : ''}`} onClick={() => void togglePower(activity)} aria-label={t('partnerDashboard.powerMode')}><i /></button></div>}
          </div>
        </article>)}</div>}
    </>}
    <p className="partner-moderation-note"><Eye size={15} />{t('partnerDashboard.moderationNote')}</p>
    {editor && <PartnerEditorDialog key={`${editor.mode}-${editor.activity?._id || 'new'}-${editor.event?._id || 'new'}`} mode={editor.mode} activity={editor.activity} event={editor.event} onClose={() => setEditor(null)} onSave={saveEditor} />}
    {loyaltyActivity && <PartnerLoyaltyDialog activity={loyaltyActivity} onClose={() => setLoyaltyActivity(null)} onSaved={load} />}
    {pushDialogOpen && <PartnerPushDialog activities={activities} tier={tier} onClose={() => setPushDialogOpen(false)} onSent={load} />}
  </section>;
}
