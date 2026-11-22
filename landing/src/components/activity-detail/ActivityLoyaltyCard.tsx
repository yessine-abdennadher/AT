import { useCallback, useEffect, useRef, useState } from 'react';
import { Gift, QrCode, Sparkles, TicketCheck } from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchUserLoyaltyCard, validateLoyaltyCard, type UserLoyaltyCard } from '../../services/activityApi';

interface Props { activityId: string; activityName: string; loyaltyProgram: NonNullable<DemoActivity['loyaltyProgram']>; }

export function ActivityLoyaltyCard({ activityId, activityName, loyaltyProgram }: Props) {
  const { user, openAuth } = useAuth();
  const { t } = useLanguage();
  const [card, setCard] = useState<UserLoyaltyCard | null>(null);
  const [open, setOpen] = useState(false);
  const [pin, setPin] = useState('');
  const [showPin, setShowPin] = useState(false);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');
  const dialogRef = useRef<HTMLDialogElement>(null);
  const required = loyaltyProgram.requiredStamps || 5;
  const code = card?.customerCode || user?.id.slice(-6).toUpperCase() || '';
  const payload = `https://hamla.tn/pass/${code}?venue=${activityId}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=280x280&data=${encodeURIComponent(payload)}`;

  const loadCard = useCallback(async () => {
    if (!user || !activityId) return;
    try { setCard(await fetchUserLoyaltyCard(activityId)); setError(''); }
    catch (reason) { setError(reason instanceof Error ? reason.message : t('loyalty.loadError')); }
  }, [activityId, t, user]);

  useEffect(() => { if (user && loyaltyProgram.isActive) void loadCard(); }, [loadCard, loyaltyProgram.isActive, user]);
  useEffect(() => {
    const dialog = dialogRef.current;
    if (open && dialog && !dialog.open) dialog.showModal();
    if (!open && dialog?.open) dialog.close();
    return () => { if (dialog?.open) dialog.close(); };
  }, [open]);

  const openPass = () => {
    if (!user) { openAuth('login', () => setOpen(true)); return; }
    setOpen(true);
  };

  const validatePass = async () => {
    if (pin.replace(/\D/g, '').length < 4) { setError(t('loyalty.pinRequired')); return; }
    setBusy(true); setError(''); setMessage('');
    try {
      const result = await validateLoyaltyCard(activityId, pin, Boolean(card?.rewardReady));
      setMessage(result.message);
      setPin('');
      await loadCard();
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('loyalty.validationError')); }
    finally { setBusy(false); }
  };

  if (!loyaltyProgram.isActive) return null;
  const stamps = card?.stampsCount || 0;
  const rewardReady = Boolean(card?.rewardReady);

  return <>
    <section className={`activity-loyalty-card${rewardReady ? ' is-ready' : ''}`}>
      <div className="activity-loyalty-mark"><Gift size={19} aria-hidden="true" /></div>
      <div className="activity-loyalty-copy"><div className="activity-loyalty-title-row"><h2>{t('loyalty.title')}</h2><span>{rewardReady ? t('loyalty.rewardReady') : `${stamps}/${required} ${t('loyalty.stamps')}`}</span></div>
        <p>{loyaltyProgram.rewardLabel || t('loyalty.defaultReward')}</p>
        <div className="activity-loyalty-progress" role="progressbar" aria-valuenow={stamps} aria-valuemin={0} aria-valuemax={required} aria-label={t('loyalty.progress')}><span style={{ width: `${Math.min(100, stamps / required * 100)}%` }} /></div>
      </div>
      <button type="button" className="activity-loyalty-open" onClick={openPass} aria-label={user ? t('loyalty.showPass') : t('loyalty.loginToJoin')}><QrCode size={18} aria-hidden="true" /><span>{user ? t('loyalty.showPass') : t('loyalty.join')}</span></button>
    </section>
    {open && <dialog ref={dialogRef} className="activity-loyalty-dialog" aria-labelledby="activity-loyalty-dialog-title" onCancel={(event) => { event.preventDefault(); setOpen(false); }}>
      <div className="activity-loyalty-dialog-content"><header><div><p>{activityName}</p><h2 id="activity-loyalty-dialog-title">{rewardReady ? t('loyalty.rewardReady') : t('loyalty.passTitle')}</h2></div><button type="button" aria-label={t('loyalty.close')} onClick={() => { setOpen(false); setShowPin(false); void loadCard(); }}>×</button></header>
        <div className="activity-loyalty-progress-summary"><Sparkles size={18} aria-hidden="true" /><strong>{stamps}/{required} {t('loyalty.stamps')}</strong><span>{loyaltyProgram.rewardLabel || t('loyalty.defaultReward')}</span></div>
        {code && <div className="activity-loyalty-qr"><img src={qrUrl} alt={t('loyalty.qrAlt')} /><strong>#{code}</strong><p>{t('loyalty.presentPass')}</p></div>}
        {!code && <p role="status">{t('loyalty.passLoading')}</p>}
        {error && <p className="activity-loyalty-error" role="alert">{error}</p>}{message && <p className="activity-loyalty-success" role="status"><TicketCheck size={16} />{message}</p>}
        <button type="button" className="activity-loyalty-pin-toggle" aria-expanded={showPin} onClick={() => setShowPin((value) => !value)}>{showPin ? t('loyalty.hidePin') : t('loyalty.usePin')}</button>
        {showPin && <div className="activity-loyalty-pin-form"><label>{t('loyalty.pinLabel')}<input value={pin} onChange={(event) => setPin(event.target.value.replace(/\D/g, '').slice(0, 6))} inputMode="numeric" autoComplete="one-time-code" type="password" minLength={4} maxLength={6} /></label><button type="button" disabled={busy} onClick={() => void validatePass()}>{busy ? t('loyalty.validating') : rewardReady ? t('loyalty.redeem') : t('loyalty.validate')}</button></div>}
      </div>
    </dialog>}
  </>;
}
