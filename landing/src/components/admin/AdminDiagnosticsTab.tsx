import { useCallback, useEffect, useState } from 'react';
import { Activity, Monitor, RefreshCw, Zap } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { adminService, type AdminDiagnostics } from '../../services/adminService';
import { ConfirmAdminActionDialog } from './ConfirmAdminActionDialog';

export function AdminDiagnosticsTab() {
  const { t } = useLanguage();
  const [data, setData] = useState<AdminDiagnostics | null>(null);
  const [electricityActive, setElectricityActive] = useState<boolean | undefined>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [confirmValue, setConfirmValue] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [notice, setNotice] = useState('');
  const load = useCallback(async () => {
    setLoading(true); setError(false);
    try {
      const response = await adminService.getDiagnostics();
      setData(response.diagnostics ?? null);
      setElectricityActive(response.diagnostics?.electricityAlertActive);
    } catch { setError(true); }
    finally { setLoading(false); }
  }, []);
  useEffect(() => { void load(); }, [load]);

  const saveElectricityMode = async () => {
    if (confirmValue === null) return;
    const requestedValue = confirmValue; setBusy(true); setNotice('');
    try {
      const response = await adminService.setElectricityMode(requestedValue);
      setElectricityActive(response.electricityAlertActive);
      setNotice(t('admin.actionSuccess'));
      setConfirmValue(null);
    } catch { setNotice(t('admin.actionError')); }
    finally { setBusy(false); }
  };

  return <div className="admin-list-module">
    {notice && <p className="admin-notice" role="status">{notice}</p>}
    {loading ? <p className="admin-panel-state" role="status">{t('admin.loading')}</p>
      : error ? <div className="admin-panel-state" role="alert"><p>{t('admin.loadError')}</p><button className="admin-secondary-button" type="button" onClick={() => void load()}><RefreshCw size={16} aria-hidden="true" />{t('admin.retry')}</button></div>
        : !data ? <p className="admin-panel-state" role="status">{t('admin.unavailable')}</p>
          : <>
            <section className="admin-diagnostic-card" aria-labelledby="admin-electricity-title">
              <span className="admin-title-icon"><Zap aria-hidden="true" /></span><div className="admin-diagnostic-content"><h3 id="admin-electricity-title">{t('admin.diagnostics.electricityMode')}</h3><p>{electricityActive === undefined ? t('admin.unavailable') : electricityActive ? t('admin.diagnostics.modeActive') : t('admin.diagnostics.modeInactive')}</p></div>
              <button type="button" className="admin-secondary-button" disabled={electricityActive === undefined || busy} onClick={() => setConfirmValue(!electricityActive)}>{electricityActive ? t('admin.diagnostics.deactivate') : t('admin.diagnostics.activate')}</button>
            </section>
            <section className="admin-diagnostic-card" aria-labelledby="admin-telemetry-title">
              <span className="admin-title-icon"><Monitor aria-hidden="true" /></span><div className="admin-diagnostic-content"><h3 id="admin-telemetry-title">{t('admin.diagnostics.mobileSessions')}</h3><p>{data.telemetry?.totalSessions === undefined ? t('admin.unavailable') : data.telemetry.totalSessions.toLocaleString()}</p></div>
            </section>
            <section className="admin-panel admin-screens-card" aria-labelledby="admin-screens-title">
              <h3 id="admin-screens-title"><span className="admin-title-icon"><Activity aria-hidden="true" /></span>{t('admin.diagnostics.screenViews')}</h3>
              {data.telemetry?.screenViews?.length ? <ul className="admin-city-list">{data.telemetry.screenViews.map((item)=><li key={item.screenName}><span>{item.screenName}</span><strong>{item.count.toLocaleString()}</strong></li>)}</ul> : <p className="admin-muted">{t('admin.diagnostics.noTelemetry')}</p>}
            </section>
          </>}
    <ConfirmAdminActionDialog open={confirmValue !== null} title={t('admin.diagnostics.confirmTitle')} description={t(confirmValue ? 'admin.diagnostics.confirmActivate' : 'admin.diagnostics.confirmDeactivate')} onCancel={()=>setConfirmValue(null)} onConfirm={()=>void saveElectricityMode()} busy={busy}/>
  </div>;
}
