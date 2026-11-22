import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { partnerService, type PartnerActivity } from '../../services/partnerService';
import { PartnerQrScanner } from './PartnerQrScanner';

interface Props { activity: PartnerActivity; onClose: () => void; onSaved: () => Promise<void>; }

export function PartnerLoyaltyDialog({ activity, onClose, onSaved }: Props) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const [active, setActive] = useState(Boolean(activity.loyaltyProgram?.isActive));
  const [stamps, setStamps] = useState(String(activity.loyaltyProgram?.requiredStamps ?? 6));
  const [rewardType, setRewardType] = useState<'free' | 'discount' | 'gift'>(activity.loyaltyProgram?.rewardType || 'free');
  const [discount, setDiscount] = useState(String(activity.loyaltyProgram?.rewardDiscountPercent ?? 100));
  const [rewardLabel, setRewardLabel] = useState(activity.loyaltyProgram?.rewardLabel || '');
  const [pin, setPin] = useState('');
  const [customerCode, setCustomerCode] = useState('');
  const [scannerOpen, setScannerOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => { if (ref.current && !ref.current.open) ref.current.showModal(); return () => { if (ref.current?.open) ref.current.close(); }; }, []);

  const save = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      await partnerService.saveLoyaltyProgram(activity._id, {
        isActive: active,
        requiredStamps: Math.min(20, Math.max(2, Number(stamps) || 6)),
        rewardType,
        rewardDiscountPercent: Math.min(100, Math.max(1, Number(discount) || 100)),
        rewardLabel: rewardLabel.trim(),
        ...(pin.trim() ? { cashierPin: pin.trim() } : {}),
      });
      setNotice(t('partnerDashboard.loyaltySaved'));
      await onSaved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError')); }
    finally { setBusy(false); }
  };

  const validateCustomer = async (action: 'stamp' | 'redeem') => {
    if (!customerCode.trim()) { setError(t('partnerDashboard.customerCodeRequired')); return; }
    setBusy(true); setError(''); setNotice('');
    try {
      const result = await partnerService.stampCustomer(activity._id, customerCode.trim(), action);
      setNotice(t(action === 'stamp' ? 'partnerDashboard.stampSuccess' : 'partnerDashboard.rewardSuccess')
        .replace('{name}', result.customerName)
        .replace('{current}', String(result.card.stampsCount))
        .replace('{required}', String(result.requiredStamps)));
      setCustomerCode('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError')); }
    finally { setBusy(false); }
  };

  return <dialog ref={ref} className="partner-editor-dialog" aria-labelledby="partner-loyalty-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClose={onClose}>
    <form onSubmit={(event) => void save(event)}>
      <header className="partner-dialog-heading"><div><p>{activity.name}</p><h2 id="partner-loyalty-title">{t('partnerDashboard.loyaltyTitle')}</h2></div><button type="button" className="partner-icon-button" aria-label={t('partnerDashboard.close')} onClick={onClose}>×</button></header>
      <section className="partner-tool-section"><h3>{t('partnerDashboard.loyaltySetup')}</h3>
        <label className="partner-check"><input type="checkbox" checked={active} onChange={(event) => setActive(event.target.checked)} />{t('partnerDashboard.loyaltyActive')}</label>
        <div className="partner-form-grid">
          <label className="partner-field"><span>{t('partnerDashboard.stampsRequired')}</span><input type="number" min="2" max="20" required value={stamps} onChange={(event) => setStamps(event.target.value)} /></label>
          <label className="partner-field"><span>{t('partnerDashboard.rewardType')}</span><select value={rewardType} onChange={(event) => setRewardType(event.target.value as typeof rewardType)}><option value="free">{t('partnerDashboard.rewardFree')}</option><option value="discount">{t('partnerDashboard.rewardDiscount')}</option><option value="gift">{t('partnerDashboard.rewardGift')}</option></select></label>
          {rewardType === 'discount' && <label className="partner-field"><span>{t('partnerDashboard.rewardDiscountPercent')}</span><input type="number" min="1" max="100" value={discount} onChange={(event) => setDiscount(event.target.value)} /></label>}
          <label className="partner-field"><span>{t('partnerDashboard.rewardLabel')}</span><input required={active} value={rewardLabel} onChange={(event) => setRewardLabel(event.target.value)} /></label>
          <label className="partner-field"><span>{t('partnerDashboard.cashierPin')}</span><input inputMode="numeric" minLength={4} maxLength={8} value={pin} onChange={(event) => setPin(event.target.value)} autoComplete="new-password" /><small>{t('partnerDashboard.pinHint')}</small></label>
        </div>
        <button className="partner-primary-button" type="submit" disabled={busy}>{busy ? t('partnerDashboard.saving') : t('partnerDashboard.saveLoyalty')}</button>
      </section>
      <section className="partner-tool-section"><h3>{t('partnerDashboard.validateVisit')}</h3><p>{t('partnerDashboard.customerCodeHint')}</p>
        <label className="partner-field"><span>{t('partnerDashboard.customerCode')}</span><input value={customerCode} onChange={(event) => setCustomerCode(event.target.value)} autoComplete="off" /></label>
        {!scannerOpen ? <button type="button" className="partner-secondary-button" onClick={() => setScannerOpen(true)}>{t('partnerDashboard.scanQr')}</button> : <PartnerQrScanner onScan={(value) => { setCustomerCode(value); setScannerOpen(false); }} onClose={() => setScannerOpen(false)} />}
        <div className="partner-dialog-actions"><button type="button" className="partner-secondary-button" disabled={busy || !active} onClick={() => void validateCustomer('stamp')}>{t('partnerDashboard.addStamp')}</button><button type="button" className="partner-secondary-button" disabled={busy || !active} onClick={() => void validateCustomer('redeem')}>{t('partnerDashboard.redeemReward')}</button></div>
      </section>
      {error && <p className="partner-form-error" role="alert">{error}</p>}{notice && <p className="partner-tool-success" role="status">{notice}</p>}
    </form>
  </dialog>;
}
