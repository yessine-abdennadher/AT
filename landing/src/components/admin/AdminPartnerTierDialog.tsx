import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useLanguage } from '../../context/LanguageContext';
import type { AdminPartnerSummary } from '../../services/adminService';

export function AdminPartnerTierDialog({ partner, busy, onClose, onConfirm }: { partner: AdminPartnerSummary | null; busy: boolean; onClose: () => void; onConfirm: (tier: AdminPartnerSummary['partnerTier']) => void }) {
  const [tier, setTier] = useState<AdminPartnerSummary['partnerTier']>('standard');
  const { t } = useLanguage();
  useEffect(() => { if (partner) setTier(partner.partnerTier); }, [partner]);
  useEffect(() => {
    if (!partner) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [partner, onClose]);

  if (!partner) return null;

  return createPortal(
    <div className="app-modal-overlay" onClick={onClose}>
      <div
        className="admin-confirm-dialog modal-no-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-tier-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />
        <h2 id="admin-tier-title">{t('admin.partners.changeTier')}</h2>
        <p>{partner.establishmentName || partner.name}</p>
        <fieldset className="admin-tier-options">
          <legend>{t('admin.partners.tier')}</legend>
          {(['standard','pro','premium'] as const).map((value)=><label key={value}><input type="radio" name="partner-tier" value={value} checked={tier===value} onChange={()=>setTier(value)} />{t('admin.partners.tiers.' + value)}</label>)}
        </fieldset>
        <div className="admin-dialog-actions">
          <button type="button" className="admin-secondary-button" onClick={onClose} disabled={busy}>{t('admin.cancel')}</button>
          <button type="button" className="admin-primary-button" onClick={()=>onConfirm(tier)} disabled={busy}>{busy?t('admin.working'):t('admin.confirm')}</button>
        </div>
      </div>
    </div>,
    document.body
  );
}
