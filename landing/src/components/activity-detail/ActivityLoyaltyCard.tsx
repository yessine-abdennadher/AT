import { useCallback, useEffect, useState } from 'react';
import { Gift, QrCode } from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchUserLoyaltyCard, type UserLoyaltyCard } from '../../services/activityApi';
import { LoyaltyPassModal } from '../ui/LoyaltyPassModal';

interface Props { activityId: string; activityName: string; loyaltyProgram: NonNullable<DemoActivity['loyaltyProgram']>; }

export function ActivityLoyaltyCard({ activityId, activityName, loyaltyProgram }: Props) {
  const { user, openAuth } = useAuth();
  const { t } = useLanguage();
  const [card, setCard] = useState<UserLoyaltyCard | null>(null);
  const [open, setOpen] = useState(false);
  const required = loyaltyProgram.requiredStamps || 5;

  const loadCard = useCallback(async () => {
    if (!user || !activityId) return;
    try { setCard(await fetchUserLoyaltyCard(activityId)); }
    catch { /* Silencieux hors-ligne */ }
  }, [activityId, user]);

  useEffect(() => { if (user && loyaltyProgram.isActive) void loadCard(); }, [loadCard, loyaltyProgram.isActive, user]);

  const openPass = () => {
    if (!user) { openAuth('login', () => setOpen(true)); return; }
    setOpen(true);
  };

  if (!loyaltyProgram.isActive) return null;
  const stamps = card?.stampsCount || 0;
  const rewardReady = Boolean(card?.rewardReady || stamps >= required);

  return <>
    <section className={`activity-loyalty-card${rewardReady ? ' is-ready' : ''}`}>
      <div className="activity-loyalty-mark"><Gift size={19} aria-hidden="true" /></div>
      <div className="activity-loyalty-copy">
        <div className="activity-loyalty-title-row">
          <h2>{t('loyalty.title')}</h2>
          <span>{rewardReady ? t('loyalty.rewardReady') : `${stamps}/${required} ${t('loyalty.stamps')}`}</span>
        </div>
        <p>{loyaltyProgram.rewardLabel || t('loyalty.defaultReward')}</p>
        <div className="activity-loyalty-progress" role="progressbar" aria-valuenow={stamps} aria-valuemin={0} aria-valuemax={required} aria-label={t('loyalty.progress')}>
          <span style={{ width: `${Math.min(100, (stamps / required) * 100)}%` }} />
        </div>
      </div>
      <button type="button" className="activity-loyalty-open" onClick={openPass} aria-label={user ? t('loyalty.showPass') : t('loyalty.loginToJoin')}>
        <QrCode size={18} aria-hidden="true" />
        <span>{user ? t('loyalty.showPass') : t('loyalty.join')}</span>
      </button>
    </section>

    <LoyaltyPassModal
      isOpen={open}
      activityId={activityId}
      activityName={activityName}
      loyaltyProgram={loyaltyProgram}
      onClose={() => {
        setOpen(false);
        void loadCard();
      }}
    />
  </>;
}
