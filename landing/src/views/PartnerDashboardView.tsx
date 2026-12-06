import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { CircleAlert, RefreshCw, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import {
  partnerService,
  type PartnerActivity,
  type PartnerActivityInput,
  type PartnerDashboardData,
  type PartnerTier,
} from '../services/partnerService';
import { PartnerEditorDialog, type EditorMode, type EditorValue } from '../components/partner/PartnerEditorDialog';
import { PartnerLoyaltyDialog } from '../components/partner/PartnerLoyaltyDialog';
import { PartnerPushDialog } from '../components/partner/PartnerPushDialog';
import { PartnerMenuModal } from '../components/partner/PartnerMenuModal';
import { PartnerTabsNav } from '../components/partner/tabs/PartnerTabsNav';
import { PartnerOverviewTab } from '../components/partner/tabs/PartnerOverviewTab';
import { PartnerVenueTab } from '../components/partner/tabs/PartnerVenueTab';
import { PartnerPerformanceTab } from '../components/partner/tabs/PartnerPerformanceTab';
import '../styles/partner-dashboard.css';

export type PartnerTab = 'overview' | 'venues' | 'performances';

export function PartnerDashboardView({ activeTab = 'overview' }: { activeTab?: PartnerTab }) {
  const { user } = useAuth();
  const { t } = useLanguage();
  const [data, setData] = useState<PartnerDashboardData | null>(null);
  const [electricityAlertActive, setElectricityAlertActive] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');
  const [filter, setFilter] = useState<'all' | 'approved' | 'pending'>('all');
  const [editor, setEditor] = useState<{
    mode: EditorMode;
    activity: PartnerActivity | null;
    event?: NonNullable<PartnerActivity['events']>[number] | null;
  } | null>(null);
  const [loyaltyActivity, setLoyaltyActivity] = useState<PartnerActivity | null>(null);
  const [menuActivity, setMenuActivity] = useState<PartnerActivity | null>(null);
  const [pushDialogOpen, setPushDialogOpen] = useState(false);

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

  useEffect(() => {
    void load().finally(() => setLoading(false));
  }, [load]);

  const refresh = async () => {
    setRefreshing(true);
    try {
      await load();
    } finally {
      setRefreshing(false);
    }
  };

  const tier: PartnerTier = data?.partnerTier || user?.partnerTier || 'standard';
  const isPro = tier === 'pro' || tier === 'premium';
  const isPremium = tier === 'premium';
  const activities = data?.activities || [];
  const visibleActivities = activities.filter(
    (activity) => filter === 'all' || (filter === 'approved' ? activity.isApproved : !activity.isApproved)
  );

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
    try {
      await partnerService.deleteActivity(activity._id);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError'));
    }
  };

  const disablePromotion = async (activityId: string) => {
    if (!window.confirm(t('partnerDashboard.confirmDisablePromotion'))) return;
    try {
      await partnerService.deletePromotion(activityId);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError'));
    }
  };

  const togglePower = async (activity: PartnerActivity) => {
    try {
      await partnerService.setPowerMode(activity._id, activity.powerBackupMode === false);
      await load();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError'));
    }
  };

  return (
    <section className="partner-dashboard page-enter" data-partner-tier={tier}>
      {/* 1. Ligne Supérieure : Lien Retour Sorties & Bouton Actualiser */}
      <div className="partner-dashboard-topline">
        <Link to="/partenaire" className="partner-back-link">
          {t('partnerDashboard.backToPartner')}
        </Link>
        <button
          className="partner-refresh-button"
          onClick={() => void refresh()}
          disabled={refreshing}
          aria-label={t('partnerDashboard.refresh')}
        >
          <RefreshCw size={16} className={refreshing ? 'is-spinning' : ''} />
          <span>{t('partnerDashboard.refresh')}</span>
        </button>
      </div>

      {/* 2. Barre d'Onglets Segmentée Intégrée */}
      <PartnerTabsNav />

      {/* 3. Messages d'Erreur & Chargement */}
      {error && (
        <div className="partner-error-banner" role="alert">
          <CircleAlert size={18} />
          <span>{error}</span>
          <button onClick={() => setError('')} aria-label={t('partnerDashboard.dismiss')}>
            <X size={16} />
          </button>
        </div>
      )}

      {loading ? (
        <div className="partner-loading">
          <span className="partner-spinner" />
          <span>{t('partnerDashboard.loading')}</span>
        </div>
      ) : error && !data ? (
        <div className="partner-empty-state">
          <CircleAlert size={28} />
          <h2>{t('partnerDashboard.couldNotLoad')}</h2>
          <button className="partner-primary-button" onClick={() => void refresh()}>
            {t('partnerDashboard.retry')}
          </button>
        </div>
      ) : (
        <>
          {/* 4. Rendu de l'Interface Active */}
          {activeTab === 'overview' && (
            <PartnerOverviewTab
              user={user}
              data={data}
              tier={tier}
              isPremium={isPremium}
              activitiesCount={activities.length}
              electricityAlertActive={electricityAlertActive}
              onOpenPushDialog={() => setPushDialogOpen(true)}
              onOpenAddPlace={() => setEditor({ mode: 'activity', activity: null })}
            />
          )}

          {activeTab === 'venues' && (
            <PartnerVenueTab
              activities={activities}
              visibleActivities={visibleActivities}
              filter={filter}
              setFilter={setFilter}
              isPro={isPro}
              isPremium={isPremium}
              electricityAlertActive={electricityAlertActive}
              onOpenAddPlace={() => setEditor({ mode: 'activity', activity: null })}
              onOpenPushDialog={() => setPushDialogOpen(true)}
              onEditActivity={(activity) => setEditor({ mode: 'activity', activity })}
              onEditPromotion={(activity) => setEditor({ mode: 'promotion', activity })}
              onDisablePromotion={disablePromotion}
              onEditEvent={(activity, event) => setEditor({ mode: 'event', activity, event })}
              onOpenLoyalty={(activity) => setLoyaltyActivity(activity)}
              onOpenMenu={(activity) => setMenuActivity(activity)}
              onDeleteActivity={deleteActivity}
              onTogglePower={togglePower}
            />
          )}

          {activeTab === 'performances' && (
            <PartnerPerformanceTab
              data={data}
              activities={activities}
              tier={tier}
              isPro={isPro}
              isPremium={isPremium}
            />
          )}
        </>
      )}

      {/* 5. Modales & Dialogues Partenaire */}
      {editor && (
        <PartnerEditorDialog
          key={`${editor.mode}-${editor.activity?._id || 'new'}-${editor.event?._id || 'new'}`}
          mode={editor.mode}
          activity={editor.activity}
          event={editor.event}
          partnerTier={tier}
          onClose={() => setEditor(null)}
          onSave={saveEditor}
        />
      )}
      {loyaltyActivity && (
        <PartnerLoyaltyDialog
          activity={loyaltyActivity}
          onClose={() => setLoyaltyActivity(null)}
          onSaved={load}
        />
      )}
      {menuActivity && (
        <PartnerMenuModal
          activity={menuActivity}
          onClose={() => setMenuActivity(null)}
          onSaveMenu={async (activityId, menuImageUrl, menuUrl, sections) => {
            await partnerService.updateActivity(activityId, {
              menuImageUrl,
              menuUrl,
              menu: sections ? { sections } : undefined,
            });
            await load();
          }}
        />
      )}
      {pushDialogOpen && (
        <PartnerPushDialog
          activities={activities}
          tier={tier}
          onClose={() => setPushDialogOpen(false)}
          onSent={load}
        />
      )}
    </section>
  );
}
