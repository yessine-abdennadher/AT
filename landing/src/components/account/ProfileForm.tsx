import React, { useState, useEffect, type FormEvent } from 'react';
import { User, Mail, MapPin, FileText, Building2, CheckCircle2, AlertCircle } from 'lucide-react';
import type { AuthUser, ProfileUpdateInput } from '../../services/authService';
import { TUNISIAN_CITIES } from '../../data/cities';
import { useLanguage } from '../../context/LanguageContext';

interface ProfileFormProps {
  user: AuthUser;
  onSave: (updates: ProfileUpdateInput) => Promise<void>;
}

export const ProfileForm: React.FC<ProfileFormProps> = ({ user, onSave }) => {
  const { t } = useLanguage();
  const [name, setName] = useState(user.name || '');
  const [city, setCity] = useState(user.city || 'Sfax');
  const [bio, setBio] = useState(user.bio || '');
  const [establishmentName, setEstablishmentName] = useState(user.establishmentName || '');
  const [isSaving, setIsSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState('');
  const [saveError, setSaveError] = useState('');

  useEffect(() => {
    setName(user.name || '');
    setCity(user.city || 'Sfax');
    setBio(user.bio || '');
    setEstablishmentName(user.establishmentName || '');
  }, [user]);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setSaveError('');
    setSaveSuccess('');
    setIsSaving(true);
    try {
      const payload: ProfileUpdateInput = {
        name: name.trim(),
        city: city.trim(),
        bio: bio.trim(),
      };
      if (user.role === 'partner') {
        payload.establishmentName = establishmentName.trim();
      }
      await onSave(payload);
      setSaveSuccess(t('account.profileSaved'));
      setTimeout(() => setSaveSuccess(''), 4000);
    } catch (cause) {
      setSaveError(cause instanceof Error ? cause.message : t('account.saveError'));
    } finally {
      setIsSaving(false);
    }
  };

  return (
    <section className="profile-content-card" aria-label="Paramètres de profil">
      <div className="profile-card-header">
        <h2>{t('nav.profile')}</h2>
        <p>Gérez vos informations personnelles, votre bio et vos préférences de recommandation.</p>
      </div>

      <form onSubmit={handleSubmit} className="profile-form-grid">
        {saveSuccess && (
          <div className="profile-alert profile-alert-success" role="status">
            <CheckCircle2 size={18} />
            <span>{saveSuccess}</span>
          </div>
        )}

        {saveError && (
          <div className="profile-alert profile-alert-error" role="alert">
            <AlertCircle size={18} />
            <span>{saveError}</span>
          </div>
        )}

        <div className="profile-field-group">
          <label htmlFor="account-name" className="profile-field-label">
            <User size={16} color="var(--color-primary)" aria-hidden="true" />
            <span>{t('auth.name')}</span>
          </label>
          <div className="profile-input-wrapper">
            <User size={18} className="profile-input-icon" aria-hidden="true" />
            <input
              id="account-name"
              type="text"
              required
              minLength={2}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="profile-input-control"
              placeholder="Votre nom complet"
            />
          </div>
        </div>

        <div className="profile-field-group">
          <label htmlFor="account-email" className="profile-field-label">
            <Mail size={16} color="var(--color-primary)" aria-hidden="true" />
            <span>{t('auth.email')}</span>
          </label>
          <div className="profile-input-wrapper">
            <Mail size={18} className="profile-input-icon" aria-hidden="true" />
            <input
              id="account-email"
              type="email"
              disabled
              value={user.email}
              className="profile-input-control"
              title="L'adresse email est liée à votre compte."
            />
          </div>
          <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>
            Adresse vérifiée liée à votre compte Tfarhida.
          </span>
        </div>

        <div className="profile-field-group">
          <label htmlFor="account-city" className="profile-field-label">
            <MapPin size={16} color="var(--color-primary)" aria-hidden="true" />
            <span>{t('account.preferredCity')}</span>
          </label>
          <div className="profile-input-wrapper">
            <MapPin size={18} className="profile-input-icon" aria-hidden="true" />
            <select
              id="account-city"
              value={city}
              onChange={(e) => setCity(e.target.value)}
              className="profile-input-control profile-city-select"
            >
              {TUNISIAN_CITIES.map((c) => (
                <option key={c} value={c}>
                  {c}
                </option>
              ))}
            </select>
          </div>
        </div>

        {user.role === 'partner' && (
          <div className="profile-field-group">
            <label htmlFor="account-establishment" className="profile-field-label">
              <Building2 size={16} color="var(--color-primary)" aria-hidden="true" />
              <span>Nom commercial de l&apos;établissement</span>
            </label>
            <div className="profile-input-wrapper">
              <Building2 size={18} className="profile-input-icon" aria-hidden="true" />
              <input
                id="account-establishment"
                type="text"
                value={establishmentName}
                onChange={(e) => setEstablishmentName(e.target.value)}
                className="profile-input-control"
                placeholder="Ex: Le Moulin Café & Lounge"
              />
            </div>
          </div>
        )}

        <div className="profile-field-group profile-field-full">
          <label htmlFor="account-bio" className="profile-field-label">
            <FileText size={16} color="var(--color-primary)" aria-hidden="true" />
            <span>Bio / Présentation</span>
          </label>
          <textarea
            id="account-bio"
            rows={3}
            maxLength={300}
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            className="profile-textarea-control"
            placeholder="Parlez un peu de vos sorties préférées ou de votre activité..."
          />
        </div>

        <div className="profile-form-actions">
          <button type="submit" className="btn btn-primary" disabled={isSaving}>
            {isSaving ? t('account.saving') : t('account.saveProfile')}
          </button>
        </div>
      </form>
    </section>
  );
};
