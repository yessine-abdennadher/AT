import React from 'react';
import { NavLink } from 'react-router-dom';
import { Building2, Utensils, BarChart3 } from 'lucide-react';
import { useLanguage } from '../../../context/LanguageContext';

export const PartnerTabsNav: React.FC = () => {
  const { t } = useLanguage();

  return (
    <nav className="partner-tabs-nav" aria-label={t('admin.tabsLabel') || 'Navigation espace partenaire'}>
      <NavLink
        to="/partenaire/espace"
        end
        className={({ isActive }) => `partner-tab-btn ${isActive ? 'active' : ''}`}
      >
        <Building2 size={18} />
        <span>{t('nav.overview') || 'Aperçu'}</span>
      </NavLink>

      <NavLink
        to="/partenaire/espace/etablissements"
        className={({ isActive }) => `partner-tab-btn ${isActive ? 'active' : ''}`}
      >
        <Utensils size={18} />
        <span>{t('nav.venues') || 'Établissements'}</span>
      </NavLink>

      <NavLink
        to="/partenaire/espace/performances"
        className={({ isActive }) => `partner-tab-btn ${isActive ? 'active' : ''}`}
      >
        <BarChart3 size={18} />
        <span>{t('nav.performances') || 'Performances'}</span>
      </NavLink>
    </nav>
  );
};
