import { useEffect } from 'react';
import { createPortal } from 'react-dom';
import { AlertTriangle, CheckCircle2, PauseCircle, Trash2, X } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

export type AdminConfirmVariant = 'danger' | 'approve' | 'warning';

export interface AdminConfirmSubject {
  name: string;
  subtitle?: string;
  imageUrl?: string;
  badge?: string;
}

interface ConfirmAdminActionDialogProps {
  open: boolean;
  title: string;
  description: string;
  variant?: AdminConfirmVariant;
  confirmLabel?: string;
  subject?: AdminConfirmSubject | null;
  onCancel: () => void;
  onConfirm: () => void;
  busy?: boolean;
}

export function ConfirmAdminActionDialog({
  open,
  title,
  description,
  variant = 'danger',
  confirmLabel,
  subject,
  onCancel,
  onConfirm,
  busy = false,
}: ConfirmAdminActionDialogProps) {
  const { t } = useLanguage();

  useEffect(() => {
    if (!open) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !busy) onCancel();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, busy, onCancel]);

  if (!open) return null;

  const Icon =
    variant === 'approve'
      ? CheckCircle2
      : variant === 'warning'
      ? PauseCircle
      : variant === 'danger'
      ? Trash2
      : AlertTriangle;

  const confirmBtnClass =
    variant === 'approve'
      ? 'admin-approve-button'
      : variant === 'warning'
      ? 'admin-warning-button'
      : 'admin-danger-button';

  return createPortal(
    <div className="app-modal-overlay" onClick={() => !busy && onCancel()}>
      <div
        className={`admin-confirm-dialog is-${variant} modal-no-scrollbar`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="admin-confirm-title"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />

        <div className="admin-confirm-header">
          <div className={`admin-confirm-icon-badge is-${variant}`} aria-hidden="true">
            <Icon size={24} />
          </div>
          <button
            type="button"
            className="admin-confirm-close-btn"
            aria-label={t('admin.cancel')}
            onClick={onCancel}
            disabled={busy}
          >
            <X size={18} />
          </button>
        </div>

        <div className="admin-confirm-body">
          <h2 id="admin-confirm-title">{title}</h2>
          <p className="admin-confirm-description">{description}</p>

          {subject && (
            <div className="admin-confirm-subject-card">
              {subject.imageUrl && (
                <img
                  src={subject.imageUrl}
                  alt=""
                  className="admin-confirm-subject-thumb"
                />
              )}
              <div className="admin-confirm-subject-info">
                <strong>{subject.name}</strong>
                {subject.subtitle && <span>{subject.subtitle}</span>}
              </div>
              {subject.badge && (
                <span className={`admin-confirm-subject-badge is-${variant}`}>
                  {subject.badge}
                </span>
              )}
            </div>
          )}
        </div>

        <div className="admin-confirm-actions">
          <button
            type="button"
            className="admin-secondary-button"
            onClick={onCancel}
            disabled={busy}
          >
            {t('admin.cancel')}
          </button>
          <button
            type="button"
            className={confirmBtnClass}
            onClick={onConfirm}
            disabled={busy}
          >
            <Icon size={16} aria-hidden="true" />
            <span>{busy ? t('admin.working') : confirmLabel || t('admin.confirm')}</span>
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
}
