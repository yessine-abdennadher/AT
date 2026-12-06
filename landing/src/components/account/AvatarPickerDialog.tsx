import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Camera, Check, Upload, X, AlertCircle } from 'lucide-react';
import { authService } from '../../services/authService';

const PRESET_AVATARS = [
  'https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1507003211169-0a1dd7228f2d?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1517841905240-472988babdf9?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1500648767791-00dcc994a43e?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=200&q=80',
  'https://images.unsplash.com/photo-1539571696357-5a69c17a67c6?auto=format&fit=crop&w=200&q=80',
];

interface AvatarPickerDialogProps {
  open: boolean;
  currentAvatar?: string;
  onClose: () => void;
  onSelectAvatar: (url: string) => Promise<void>;
}

export const AvatarPickerDialog: React.FC<AvatarPickerDialogProps> = ({
  open,
  currentAvatar,
  onClose,
  onSelectAvatar,
}) => {
  const [selected, setSelected] = useState(currentAvatar || '');
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setSelected(currentAvatar || '');
    setError('');
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !saving && !uploading) onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', onKey);
    };
  }, [open, currentAvatar, saving, uploading, onClose]);

  if (!open) return null;

  const handleUpload = async (file?: File) => {
    if (!file) return;
    setError('');
    setUploading(true);
    try {
      const url = await authService.uploadAvatar(file);
      setSelected(url);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Erreur lors du chargement de la photo.');
    } finally {
      setUploading(false);
    }
  };

  const handleConfirm = async () => {
    if (!selected) return;
    setSaving(true);
    setError('');
    try {
      await onSelectAvatar(selected);
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de mettre à jour la photo.');
    } finally {
      setSaving(false);
    }
  };

  return createPortal(
    <div className="app-modal-overlay" onClick={() => !saving && !uploading && onClose()}>
      <div
        className="account-modal-dialog modal-no-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="avatar-modal-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />

        <div className="account-modal-header">
          <div className="account-modal-header-left">
            <div className="account-modal-icon-box">
              <Camera size={20} />
            </div>
            <div>
              <h2 id="avatar-modal-title">Photo de profil</h2>
              <p>Importez votre photo ou choisissez un avatar Tfarhida</p>
            </div>
          </div>
          <button
            type="button"
            className="account-modal-close-btn"
            aria-label="Fermer"
            onClick={onClose}
            disabled={saving || uploading}
          >
            <X size={18} />
          </button>
        </div>

        <div className="account-modal-body">
          {error && (
            <div className="profile-alert profile-alert-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}

          <label className="account-avatar-upload-zone">
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              style={{ display: 'none' }}
              disabled={uploading || saving}
              onChange={(e) => {
                void handleUpload(e.target.files?.[0]);
                e.target.value = '';
              }}
            />
            <Upload size={18} />
            <span>
              {uploading ? 'Téléchargement en cours...' : 'Importer une photo depuis votre appareil'}
            </span>
          </label>

          <div className="account-avatar-presets-label">Ou choisir un avatar :</div>
          <div className="account-avatar-presets-grid">
            {PRESET_AVATARS.map((url) => {
              const isSelected = selected === url;
              return (
                <button
                  key={url}
                  type="button"
                  className={`account-avatar-preset-btn ${isSelected ? 'is-selected' : ''}`}
                  onClick={() => setSelected(url)}
                >
                  <img src={url} alt="Avatar" />
                  {isSelected && (
                    <span className="account-avatar-check">
                      <Check size={12} />
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          {selected && !PRESET_AVATARS.includes(selected) && (
            <div className="account-avatar-custom-preview">
              <img src={selected} alt="Aperçu personnalisé" />
              <span>Photo importée prête</span>
            </div>
          )}
        </div>

        <div className="account-modal-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={onClose}
            disabled={saving || uploading}
          >
            Annuler
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => void handleConfirm()}
            disabled={!selected || saving || uploading}
          >
            {saving ? 'Enregistrement...' : 'Enregistrer la photo'}
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
