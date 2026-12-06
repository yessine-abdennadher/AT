import React from 'react';
import { Camera, Mail, MapPin, ShieldCheck } from 'lucide-react';
import type { AuthUser } from '../../services/authService';
import { useLanguage } from '../../context/LanguageContext';

interface AccountHeaderProps {
  user: AuthUser;
  favoritesCount: number;
  onEditAvatar?: () => void;
}

export const AccountHeader: React.FC<AccountHeaderProps> = ({
  user,
  favoritesCount,
  onEditAvatar,
}) => {
  const { t } = useLanguage();

  const userInitials = (user.name || 'U')
    .split(' ')
    .filter(Boolean)
    .map((part) => part[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const roleLabel =
    user.role === 'partner'
      ? user.establishmentName || 'Partenaire Officiel'
      : user.role === 'admin'
      ? 'Administrateur'
      : 'Membre Explorateur';

  return (
    <section className="account-header-card is-hero" aria-label="Profil utilisateur">
      <div className="account-user-meta">
        <div className="account-avatar-wrapper">
          <div className="account-avatar">
            {user.avatar ? (
              <img src={user.avatar} alt={user.name} className="account-avatar-img" referrerPolicy="no-referrer" />
            ) : (
              <span>{userInitials}</span>
            )}
          </div>
          {onEditAvatar && (
            <button
              type="button"
              className="account-avatar-camera-btn"
              onClick={onEditAvatar}
              title="Modifier la photo de profil"
              aria-label="Modifier la photo de profil"
            >
              <Camera size={14} />
            </button>
          )}
        </div>

        <div className="account-user-info">
          <h1>{user.name}</h1>
          <div className="account-user-email">
            <Mail size={15} aria-hidden="true" />
            <span>{user.email}</span>
          </div>
          <div className="account-user-badges">
            <span className="account-role-badge">
              <ShieldCheck size={14} aria-hidden="true" />
              {roleLabel}
            </span>
            {user.city && (
              <span className="account-city-badge">
                <MapPin size={13} aria-hidden="true" />
                {user.city}
              </span>
            )}
          </div>
        </div>
      </div>

      <div className="account-header-stats">
        <div className="account-stat-pill">
          <span className="account-stat-value">{favoritesCount}</span>
          <span className="account-stat-label">{t('nav.favorites')}</span>
        </div>
        <div className="account-stat-pill">
          <span className="account-stat-value">{user.city || 'Sfax'}</span>
          <span className="account-stat-label">Ville active</span>
        </div>
      </div>
    </section>
  );
};
