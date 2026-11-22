import { Clock3, PlugZap, Zap } from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { useLanguage } from '../../context/LanguageContext';

interface Props {
  reports?: NonNullable<DemoActivity['powerReports']>;
  powerBackupMode?: boolean;
  isSubmitting: boolean;
  onVote: (hasPower: boolean) => void;
}

export function ActivityPowerCommunityReport({ reports, powerBackupMode, isSubmitting, onVote }: Props) {
  const { t, language } = useLanguage();
  const yes = reports?.yesVotes || 0;
  const no = reports?.noVotes || 0;
  const total = yes + no;
  const status = total > 0 ? (yes >= no ? 'on' : 'off') : powerBackupMode !== false ? 'on' : 'unknown';
  const updated = reports?.lastReportAt ? new Intl.DateTimeFormat(language, { dateStyle: 'medium', timeStyle: 'short' }).format(new Date(reports.lastReportAt)) : t('powerReport.noRecentReports');

  return <section className={`activity-power-report status-${status}`} aria-labelledby="activity-power-report-title">
    <div className="activity-power-report-heading"><span className="activity-power-report-icon">{status === 'off' ? <PlugZap size={21} /> : <Zap size={21} />}</span><div><h2 id="activity-power-report-title">{t(status === 'on' ? 'powerReport.statusOn' : status === 'off' ? 'powerReport.statusOff' : 'powerReport.statusUnknown')}</h2><p>{t('powerReport.communityStatus')}</p></div><span className="activity-power-report-time"><Clock3 size={14} />{updated}</span></div>
    {total > 0 && <div className="activity-power-report-results"><div className="activity-power-report-bar" role="img" aria-label={t('powerReport.voteSummary').replace('{yes}', String(yes)).replace('{no}', String(no))}><span style={{ width: `${yes / total * 100}%` }} /><span style={{ width: `${no / total * 100}%` }} /></div><div><span>{t('powerReport.yesVotes').replace('{count}', String(yes))}</span><span>{t('powerReport.noVotes').replace('{count}', String(no))}</span></div></div>}
    <p className="activity-power-report-prompt">{t('powerReport.prompt')}</p>
    <div className="activity-power-report-actions"><button type="button" onClick={() => onVote(true)} disabled={isSubmitting} aria-pressed={reports?.userVote === 'yes'}>{t('powerReport.voteOn')} ({yes})</button><button type="button" onClick={() => onVote(false)} disabled={isSubmitting} aria-pressed={reports?.userVote === 'no'}>{t('powerReport.voteOff')} ({no})</button></div>
  </section>;
}
