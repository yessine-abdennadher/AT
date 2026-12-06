import React, { useState, type FormEvent } from 'react';
import {
  Lock,
  LogOut,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  ShieldCheck,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { authService } from '../../services/authService';

interface SecurityCardProps {
  userEmail: string;
  onLogout: () => void;
}

function getPasswordStrength(pw: string): { label: string; score: number; color: string } {
  if (!pw) return { label: '', score: 0, color: 'transparent' };
  let score = 0;
  if (pw.length >= 12) score++;
  if (/[A-Z]/.test(pw) && /[a-z]/.test(pw)) score++;
  if (/\d/.test(pw)) score++;
  if (/[^A-Za-z0-9]/.test(pw)) score++;

  if (score <= 1) return { label: 'Faible', score: 25, color: '#EF4444' };
  if (score === 2) return { label: 'Moyen', score: 55, color: '#F59E0B' };
  if (score === 3) return { label: 'Bon', score: 80, color: '#0284C7' };
  return { label: 'Fort', score: 100, color: '#10B981' };
}

export const SecurityCard: React.FC<SecurityCardProps> = ({ userEmail, onLogout }) => {
  const { t } = useLanguage();
  const [showForm, setShowForm] = useState(false);
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showCurrent, setShowCurrent] = useState(false);
  const [showNew, setShowNew] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState('');

  const strength = getPasswordStrength(newPassword);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    setSuccess('');

    if (newPassword.length < 12) {
      setError('Le nouveau mot de passe doit contenir au moins 12 caractères.');
      return;
    }
    if (newPassword !== confirmPassword) {
      setError('Les deux nouveaux mots de passe ne correspondent pas.');
      return;
    }

    setSaving(true);
    try {
      const res = await authService.changePassword(currentPassword, newPassword);
      setSuccess(res.message || 'Mot de passe mis à jour avec succès.');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowForm(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Impossible de modifier le mot de passe.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <section className="security-content-card" aria-label="Sécurité et session">
      <div className="profile-card-header">
        <h2>Sécurité &amp; Paramètres de Compte</h2>
        <p>Contrôlez vos identifiants, votre mot de passe et l&apos;état de votre session.</p>
      </div>

      {success && (
        <div className="profile-alert profile-alert-success" role="status">
          <CheckCircle2 size={18} />
          <span>{success}</span>
        </div>
      )}

      {error && (
        <div className="profile-alert profile-alert-error" role="alert">
          <AlertCircle size={18} />
          <span>{error}</span>
        </div>
      )}

      <div className="security-item is-column-on-open">
        <div className="security-item-row">
          <div className="security-item-info">
            <h4>Protection du mot de passe</h4>
            <p>Modifiez votre mot de passe directement depuis votre espace sécurisé.</p>
          </div>
          <button
            type="button"
            className="btn btn-secondary"
            onClick={() => {
              setShowForm((prev) => !prev);
              setError('');
              setSuccess('');
            }}
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
          >
            <Lock size={15} aria-hidden="true" />
            <span>{showForm ? 'Fermer' : 'Changer le mot de passe'}</span>
          </button>
        </div>

        {showForm && (
          <form onSubmit={handleSubmit} className="security-password-form">
            <div className="profile-field-group">
              <label htmlFor="pw-current" className="profile-field-label">
                <span>Mot de passe actuel</span>
              </label>
              <div className="profile-input-wrapper">
                <Lock size={16} className="profile-input-icon" aria-hidden="true" />
                <input
                  id="pw-current"
                  type={showCurrent ? 'text' : 'password'}
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  className="profile-input-control"
                  placeholder="Saisissez votre mot de passe actuel"
                  autoComplete="current-password"
                />
                <button
                  type="button"
                  className="profile-eye-btn"
                  onClick={() => setShowCurrent((v) => !v)}
                  aria-label="Afficher ou masquer"
                >
                  {showCurrent ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
            </div>

            <div className="profile-field-group">
              <label htmlFor="pw-new" className="profile-field-label">
                <span>Nouveau mot de passe (min. 12 caractères)</span>
              </label>
              <div className="profile-input-wrapper">
                <ShieldCheck size={16} className="profile-input-icon" aria-hidden="true" />
                <input
                  id="pw-new"
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={12}
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="profile-input-control"
                  placeholder="Minimum 12 caractères"
                  autoComplete="new-password"
                />
                <button
                  type="button"
                  className="profile-eye-btn"
                  onClick={() => setShowNew((v) => !v)}
                  aria-label="Afficher ou masquer"
                >
                  {showNew ? <EyeOff size={16} /> : <Eye size={16} />}
                </button>
              </div>
              {newPassword && (
                <div className="pw-strength-meter">
                  <div className="pw-strength-track">
                    <div
                      className="pw-strength-fill"
                      style={{ width: `${strength.score}%`, backgroundColor: strength.color }}
                    />
                  </div>
                  <span style={{ color: strength.color }}>{strength.label}</span>
                </div>
              )}
            </div>

            <div className="profile-field-group">
              <label htmlFor="pw-confirm" className="profile-field-label">
                <span>Confirmer le nouveau mot de passe</span>
              </label>
              <div className="profile-input-wrapper">
                <ShieldCheck size={16} className="profile-input-icon" aria-hidden="true" />
                <input
                  id="pw-confirm"
                  type={showNew ? 'text' : 'password'}
                  required
                  minLength={12}
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  className="profile-input-control"
                  placeholder="Répétez le nouveau mot de passe"
                  autoComplete="new-password"
                />
              </div>
            </div>

            <div className="security-password-actions">
              <button type="submit" className="btn btn-primary" disabled={saving}>
                {saving ? 'Mise à jour...' : 'Mettre à jour le mot de passe'}
              </button>
            </div>
          </form>
        )}
      </div>

      <div className="security-item">
        <div className="security-item-info">
          <h4>Session active</h4>
          <p>
            Connecté en tant que <strong>{userEmail}</strong>
          </p>
        </div>
        <button
          type="button"
          className="btn"
          onClick={onLogout}
          style={{
            backgroundColor: 'rgba(239, 68, 68, 0.1)',
            color: '#DC2626',
            border: '1px solid rgba(239, 68, 68, 0.25)',
            display: 'inline-flex',
            alignItems: 'center',
            gap: '8px',
            fontWeight: 700,
          }}
        >
          <LogOut size={16} aria-hidden="true" />
          <span>{t('auth.logout')}</span>
        </button>
      </div>
    </section>
  );
};
