import { useEffect, useRef, useState } from 'react';
import { useLanguage } from '../../context/LanguageContext';
import { partnerService, type PartnerActivity, type PartnerPushQuota } from '../../services/partnerService';

interface Props { activities: PartnerActivity[]; tier: 'standard' | 'pro' | 'premium'; onClose: () => void; onSent: () => Promise<void>; }

export function PartnerPushDialog({ activities, tier, onClose, onSent }: Props) {
  const { t } = useLanguage();
  const ref = useRef<HTMLDialogElement>(null);
  const [quota, setQuota] = useState<PartnerPushQuota | null>(null);
  const [activityId, setActivityId] = useState(activities[0]?._id || '');
  const [campaignType, setCampaignType] = useState<'geo_proximity' | 'event' | 'promo'>(tier === 'premium' ? 'event' : 'geo_proximity');
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (ref.current && !ref.current.open) ref.current.showModal();
    void partnerService.pushQuota().then(setQuota).catch((reason: unknown) => setError(reason instanceof Error ? reason.message : t('partnerDashboard.loadError')));
    return () => { if (ref.current?.open) ref.current.close(); };
  }, [t]);

  const send = async (event: React.FormEvent) => {
    event.preventDefault(); setBusy(true); setError(''); setNotice('');
    try {
      const result = await partnerService.sendPushCampaign({ title: title.trim(), body: body.trim(), campaignType, activityId: activityId || null });
      setNotice(t('partnerDashboard.pushSent').replace('{count}', String(result.audienceCount)).replace('{delivered}', String(result.deliveredPushCount)));
      setQuota(await partnerService.pushQuota());
      await onSent();
      setTitle(''); setBody('');
    } catch (reason) { setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError')); }
    finally { setBusy(false); }
  };
  const disabled = busy || !quota?.canSend;

  return <dialog ref={ref} className="partner-editor-dialog" aria-labelledby="partner-push-title" onCancel={(event) => { event.preventDefault(); onClose(); }} onClose={onClose}>
    <form onSubmit={(event) => void send(event)}>
      <header className="partner-dialog-heading"><div><p>{t('partnerDashboard.pushEyebrow')}</p><h2 id="partner-push-title">{t('partnerDashboard.pushTitle')}</h2></div><button type="button" className="partner-icon-button" aria-label={t('partnerDashboard.close')} onClick={onClose}>×</button></header>
      <div className="partner-push-quota" role="status">{quota ? t('partnerDashboard.pushQuota').replace('{remaining}', String(quota.remainingQuota)).replace('{total}', String(quota.monthlyAllowed)) : t('partnerDashboard.loading')}</div>
      <div className="partner-form-grid">
        <label className="partner-field"><span>{t('partnerDashboard.campaignType')}</span><select value={campaignType} onChange={(event) => setCampaignType(event.target.value as typeof campaignType)}><option value="geo_proximity">{t('partnerDashboard.campaignNearby')}</option><option value="event" disabled={tier !== 'premium'}>{t('partnerDashboard.campaignEvent')}</option><option value="promo" disabled={tier !== 'premium'}>{t('partnerDashboard.campaignPromo')}</option></select></label>
        <label className="partner-field"><span>{t('partnerDashboard.linkedVenue')}</span><select value={activityId} onChange={(event) => setActivityId(event.target.value)}>{activities.map((item) => <option key={item._id} value={item._id}>{item.name}</option>)}</select></label>
        <label className="partner-field"><span>{t('partnerDashboard.pushNotificationTitle')}</span><input required maxLength={80} value={title} onChange={(event) => setTitle(event.target.value)} /></label>
        <label className="partner-field"><span>{t('partnerDashboard.pushMessage')}</span><textarea required rows={4} maxLength={240} value={body} onChange={(event) => setBody(event.target.value)} /></label>
      </div>
      <p className="partner-tool-hint">{t('partnerDashboard.pushAudienceHint')}</p>
      {Boolean(quota?.history.length) && <section className="partner-push-history"><h3>{t('partnerDashboard.pushHistory')}</h3><ul>{quota?.history.slice(0, 5).map((campaign, index) => <li key={`${campaign.sentAt}-${index}`}><span><strong>{campaign.title}</strong><small>{new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' }).format(new Date(campaign.sentAt))}</small></span><span>{t('partnerDashboard.pushAudienceCount').replace('{count}', String(campaign.audienceCount))}</span></li>)}</ul></section>}
      {error && <p className="partner-form-error" role="alert">{error}</p>}{notice && <p className="partner-tool-success" role="status">{notice}</p>}
      <footer className="partner-dialog-actions"><button type="button" className="partner-secondary-button" onClick={onClose}>{t('partnerDashboard.cancel')}</button><button type="submit" className="partner-primary-button" disabled={disabled}>{busy ? t('partnerDashboard.saving') : t('partnerDashboard.sendPush')}</button></footer>
    </form>
  </dialog>;
}
