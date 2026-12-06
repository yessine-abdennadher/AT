import React, { useState, useEffect, useRef } from 'react';
import {
  ChevronDown,
  Sun,
  Moon,
  Globe,
  Menu,
  X,
  Building2,
  ArrowLeft,
  ArrowRight,
  Check,
  Heart,
  UserRound,
  LogOut,
  Sparkles,
  ShieldCheck,
  BarChart3,
  Utensils,
  Home,
} from 'lucide-react';
import { NavLink, Link, useNavigate, useLocation } from 'react-router-dom';
import { useTheme } from '../../context/ThemeContext';
import { useLanguage, type Language } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';
import { NotificationBell } from './NotificationBell';

interface NavbarProps {
  isPartnerView?: boolean;
  onToggleView: (view: 'client' | 'partner') => void;
  onOpenApp?: () => void;
  onOpenProModal?: () => void;
  onOpenAuth?: () => void;
}

export const Navbar: React.FC<NavbarProps> = ({
  isPartnerView = false,
  onToggleView,
  onOpenApp,
  onOpenProModal,
  onOpenAuth,
}) => {
  const { toggleTheme, isDark } = useTheme();
  const { language, setLanguage, t, isRTL } = useLanguage();
  const [isScrolled, setIsScrolled] = useState(false);
  const [langMenuOpen, setLangMenuOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const langMenuRef = useRef<HTMLDivElement>(null);
  const userMenuRef = useRef<HTMLDivElement>(null);
  const navigate = useNavigate();
  const location = useLocation();
  const { user, signOut } = useAuth();

  // Détection du scroll pour adapter le fond de la navbar
  useEffect(() => {
    const handleScroll = () => {
      setIsScrolled(window.scrollY > 20);
    };
    window.addEventListener('scroll', handleScroll, { passive: true });
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  // Fermeture des menus au clic extérieur
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      const target = e.target as Node;
      if (langMenuRef.current && !langMenuRef.current.contains(target)) {
        setLangMenuOpen(false);
      }
      if (userMenuRef.current && !userMenuRef.current.contains(target)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Fermeture via la touche Échap
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLangMenuOpen(false);
        setUserMenuOpen(false);
        setMobileMenuOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  // Fermeture automatique lors d'un changement de page
  useEffect(() => {
    setMobileMenuOpen(false);
    setLangMenuOpen(false);
    setUserMenuOpen(false);
  }, [location.pathname, location.hash]);

  // Verrouillage du scroll arrière-plan quand le tiroir mobile est ouvert
  useEffect(() => {
    if (mobileMenuOpen) {
      const originalOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
      return () => {
        document.body.style.overflow = originalOverflow;
      };
    }
  }, [mobileMenuOpen]);

  const languages: { code: Language; label: string; badge: string }[] = [
    { code: 'fr', label: 'Français', badge: 'FR' },
    { code: 'ar', label: 'العربية', badge: 'AR' },
    { code: 'en', label: 'English', badge: 'EN' },
  ];

  // Le mode transparent cinématographique s'applique EXCLUSIVEMENT sur la page d'accueil avec hero vidéo en mode sombre
  const isHeroActive = location.pathname === '/' && !isPartnerView && !isScrolled && isDark;

  // L'accès Espace Établissements est visible pour les visiteurs ou partenaires/admins
  const canShowPartnerSwitch = !user || user.role === 'partner' || user.role === 'admin';

  // Le CTA d'inscription (S'inscrire) n'est affiché qu'aux prospects non encore partenaires.
  // Si l'utilisateur est déjà partenaire ou admin, ce bouton est complètement masqué pour éviter toute duplication.
  const canShowPartnerRegisterCTA = isPartnerView && (!user || (user.role !== 'partner' && user.role !== 'admin'));

  // Gestion fluide des ancres avec redirection si on n'est pas sur la bonne page
  const handleNavAnchor = (e: React.MouseEvent, targetHash: string, fallbackPath: string) => {
    e.preventDefault();
    const targetId = targetHash.replace('#', '');
    if (location.pathname === fallbackPath) {
      if (targetId === 'explorer') onOpenApp?.();
      const element = document.getElementById(targetId);
      if (element) {
        element.scrollIntoView({ behavior: 'smooth' });
      }
    } else {
      navigate(`${fallbackPath}#${targetId}`);
    }
  };

  return (
    <>
      <header className={`site-header ${isHeroActive ? 'on-hero' : 'scrolled'}`}>
        <div className="container navbar-inner">
          {/* 1. Marque & Logo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px' }}>
            <a
              href="/"
              onClick={(e) => {
                e.preventDefault();
                onToggleView('client');
              }}
              className="navbar-brand"
              aria-label="Hamla"
            >
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }} dir="ltr">
                <img
                  src={isDark || isHeroActive ? '/logo-hamla-white.png' : '/logo-hamla.png'}
                  alt="Hamla"
                  className="navbar-brand-logo-full"
                  style={{ height: '36px', width: 'auto' }}
                />
                {isPartnerView && (
                  <span className="navbar-brand-domain" style={{ fontWeight: 800, fontSize: '1.25rem' }}>
                    {' '}Business
                  </span>
                )}
              </div>
            </a>
          </div>

          {/* 2. Liens Centraux Desktop (Adaptés selon la vue Client vs Partenaire) */}
          {!isPartnerView ? (
            <nav className="navbar-links" aria-label="Navigation principale">
              {user && (
                <NavLink
                  to="/"
                  end
                  className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                >
                  {language === 'ar' ? 'الرئيسية' : language === 'en' ? 'Home' : 'Accueil'}
                </NavLink>
              )}

              {user ? (
                <NavLink
                  to="/explorer"
                  className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                >
                  {t('nav.explore')}
                </NavLink>
              ) : (
                <a
                  href="/#explorer"
                  className="navbar-link"
                  onClick={(e) => handleNavAnchor(e, 'explorer', '/')}
                >
                  {t('nav.explore')}
                </a>
              )}

              {user && (
                <>
                  <NavLink
                    to="/recommandations"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                  >
                    {t('nav.recommendations')}
                  </NavLink>
                  <NavLink
                    to="/favoris"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                  >
                    {t('nav.favorites')}
                  </NavLink>
                </>
              )}

              {user?.role === 'admin' && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                >
                  {t('admin.navLink')}
                </NavLink>
              )}

              {!user && (
                <a
                  href="/#piliers"
                  className="navbar-link"
                  onClick={(e) => handleNavAnchor(e, 'piliers', '/')}
                >
                  {t('nav.advantages')}
                </a>
              )}

              {canShowPartnerSwitch && (
                <button
                  type="button"
                  onClick={() => onToggleView('partner')}
                  className="navbar-link navbar-link-partner"
                >
                  <Building2 size={16} />
                  <span>{t('partnerPortal.switchPartner')}</span>
                </button>
              )}
            </nav>
          ) : (
            <nav className="navbar-links" aria-label="Navigation partenaire">
              {user?.role === 'partner' ? (
                <>
                  <NavLink
                    to="/partenaire/espace"
                    end
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                  >
                    <Building2 size={16} />
                    <span>{t('nav.overview')}</span>
                  </NavLink>

                  <NavLink
                    to="/partenaire/espace/etablissements"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                  >
                    <Utensils size={16} />
                    <span>{t('nav.venues')}</span>
                  </NavLink>

                  <NavLink
                    to="/partenaire/espace/performances"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                  >
                    <BarChart3 size={16} />
                    <span>{t('nav.performances')}</span>
                  </NavLink>
                </>
              ) : (
                <a
                  href="/partenaire#tarifs"
                  className="navbar-link"
                  onClick={(e) => handleNavAnchor(e, 'tarifs', '/partenaire')}
                >
                  {t('nav.pricing')}
                </a>
              )}

              {user?.role === 'admin' && (
                <NavLink
                  to="/admin"
                  className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                >
                  <ShieldCheck size={16} />
                  <span>{t('admin.navLink')}</span>
                </NavLink>
              )}

              <button
                type="button"
                onClick={() => onToggleView('client')}
                className="navbar-link navbar-link-partner"
              >
                {isRTL ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
                <span>{t('partnerPortal.switchClient')}</span>
              </button>
            </nav>
          )}

          {/* 3. Contrôles de Droite (Langue, Thème, Espace Utilisateur / CTA, Burger) */}
          <div className="navbar-actions">
            {/* CTA Partenaire Desktop (affiché uniquement pour les prospects non partenaires) */}
            {canShowPartnerRegisterCTA && onOpenProModal && (
              <button
                type="button"
                onClick={onOpenProModal}
                className="btn btn-primary nav-cta-btn"
              >
                <Building2 size={16} />
                <span>{t('nav.registerSteps')}</span>
              </button>
            )}

            {/* Sélecteur de Langue (FR / AR / EN) */}
            <div ref={langMenuRef} style={{ position: 'relative' }}>
              <button
                type="button"
                onClick={() => setLangMenuOpen(!langMenuOpen)}
                className={`nav-pill-btn ${langMenuOpen ? 'active' : ''}`}
                title={t('nav.language') || 'Language'}
                aria-label={t('nav.language') || 'Language'}
                aria-expanded={langMenuOpen}
                aria-haspopup="true"
              >
                <Globe size={14} className="nav-btn-icon" />
                <span>{language.toUpperCase()}</span>
                <ChevronDown size={13} className={`nav-chevron-icon ${langMenuOpen ? 'open' : ''}`} />
              </button>

              {langMenuOpen && (
                <div className="nav-dropdown-menu" role="menu">
                  {languages.map((l) => (
                    <button
                      key={l.code}
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setLanguage(l.code);
                        setLangMenuOpen(false);
                      }}
                      className={`nav-dropdown-item ${language === l.code ? 'active' : ''}`}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span className="nav-lang-badge">{l.badge}</span>
                        <span>{l.label}</span>
                      </span>
                      {language === l.code && <Check size={14} color="var(--color-primary)" />}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Bouton Thème Sombre / Clair */}
            <button
              type="button"
              onClick={toggleTheme}
              className="theme-toggle-btn"
              title={isDark ? t('theme.lightMode') : t('theme.darkMode')}
              aria-label={t('theme.switch')}
            >
              {isDark ? (
                <Sun size={18} className="theme-icon-sun" />
              ) : (
                <Moon size={18} className="theme-icon-moon" />
              )}
            </button>

            {/* Cloche Notifications (réservée aux utilisateurs connectés) */}
            {user && <NotificationBell />}

            {/* Zone Utilisateur : Menu Déroulant unifié si connecté, sinon Bouton de Connexion */}
            {user ? (
              <div ref={userMenuRef} className="navbar-user-dropdown-wrapper">
                <button
                  type="button"
                  className={`nav-pill-btn nav-user-btn ${userMenuOpen ? 'active' : ''}`}
                  aria-label={t('nav.account')}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="menu"
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                >
                  {user.avatar ? (
                    <img
                      src={user.avatar}
                      alt={user.name}
                      className="nav-user-avatar"
                      referrerPolicy="no-referrer"
                    />
                  ) : (
                    <UserRound size={16} className="nav-btn-icon" />
                  )}
                  <span className="nav-user-name">{user.name.split(' ')[0]}</span>
                  <ChevronDown size={13} className={`nav-chevron-icon ${userMenuOpen ? 'open' : ''}`} />
                </button>

                {userMenuOpen && (
                  <div className="nav-dropdown-menu nav-user-menu" role="menu">
                    {/* En-tête du profil avec rôle */}
                    <div className="nav-user-menu-header">
                      <div className="nav-user-menu-info">
                        <span className="nav-user-menu-name">{user.name}</span>
                        {user.email && <span className="nav-user-menu-email">{user.email}</span>}
                      </div>
                      {user.role === 'admin' ? (
                        <span className="nav-badge nav-badge-admin">{t('admin.users.roles.admin')}</span>
                      ) : user.role === 'partner' ? (
                        <span className="nav-badge nav-badge-partner">{t('admin.users.roles.partner')}</span>
                      ) : null}
                    </div>

                    <div className="nav-dropdown-divider" />

                    {/* Liens du Menu */}
                    <Link
                      to="/profil"
                      className="nav-dropdown-item"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <span className="nav-dropdown-item-content">
                        <UserRound size={15} />
                        <span>{t('nav.profile')}</span>
                      </span>
                    </Link>

                    <Link
                      to="/favoris"
                      className="nav-dropdown-item"
                      role="menuitem"
                      onClick={() => setUserMenuOpen(false)}
                    >
                      <span className="nav-dropdown-item-content">
                        <Heart size={15} />
                        <span>{t('nav.favorites')}</span>
                      </span>
                    </Link>

                    {user.role === 'partner' && (
                      <Link
                        to="/partenaire/espace"
                        className="nav-dropdown-item"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <span className="nav-dropdown-item-content">
                          <Building2 size={15} />
                          <span>{t('partnerDashboard.navLink')}</span>
                        </span>
                      </Link>
                    )}

                    {user.role === 'admin' && (
                      <Link
                        to="/admin"
                        className="nav-dropdown-item"
                        role="menuitem"
                        onClick={() => setUserMenuOpen(false)}
                      >
                        <span className="nav-dropdown-item-content">
                          <ShieldCheck size={15} />
                          <span>{t('admin.navLink')}</span>
                        </span>
                      </Link>
                    )}

                    <div className="nav-dropdown-divider" />

                    <button
                      type="button"
                      className="nav-dropdown-item nav-dropdown-item--danger"
                      role="menuitem"
                      onClick={() => {
                        setUserMenuOpen(false);
                        void signOut();
                      }}
                    >
                      <span className="nav-dropdown-item-content">
                        <LogOut size={15} />
                        <span>{t('auth.logout')}</span>
                      </span>
                    </button>
                  </div>
                )}
              </div>
            ) : (
              <button
                type="button"
                className={`btn ${isPartnerView ? 'btn-secondary nav-login-btn--ghost' : 'btn-primary'} nav-login-btn`}
                onClick={onOpenAuth}
              >
                {t('auth.login')}
              </button>
            )}

            {/* Bouton Menu Mobile */}
            <button
              type="button"
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="mobile-menu-btn"
              aria-label={t('nav.menu') || 'Menu'}
              aria-expanded={mobileMenuOpen}
            >
              {mobileMenuOpen ? <X size={20} /> : <Menu size={20} />}
            </button>
          </div>
        </div>

        {/* 4. Tiroir Mobile Responsive */}
        <div className={`mobile-drawer ${mobileMenuOpen ? 'open' : ''}`}>
          {/* Carte Profil Mobile si connecté */}
          {user ? (
            <div className="mobile-user-card">
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                {user.avatar ? (
                  <img
                    src={user.avatar}
                    alt={user.name}
                    className="nav-user-avatar"
                    referrerPolicy="no-referrer"
                    style={{ width: '32px', height: '32px' }}
                  />
                ) : (
                  <div className="mobile-user-avatar-placeholder">
                    <UserRound size={18} />
                  </div>
                )}
                <div>
                  <div style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text-primary)' }}>{user.name}</div>
                  {user.email && <div style={{ fontSize: '0.75rem', color: 'var(--text-muted)' }}>{user.email}</div>}
                </div>
              </div>
              {user.role === 'admin' ? (
                <span className="nav-badge nav-badge-admin">{t('admin.users.roles.admin')}</span>
              ) : user.role === 'partner' ? (
                <span className="nav-badge nav-badge-partner">{t('admin.users.roles.partner')}</span>
              ) : null}
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center' }}
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenAuth?.();
              }}
            >
              {t('auth.login')}
            </button>
          )}

          {/* CTA Partenaire dans le tiroir mobile (affiché uniquement pour les prospects non partenaires) */}
          {canShowPartnerRegisterCTA && onOpenProModal && (
            <button
              type="button"
              onClick={() => {
                setMobileMenuOpen(false);
                onOpenProModal();
              }}
              className="btn btn-primary"
              style={{ width: '100%', justifyContent: 'center', gap: '8px' }}
            >
              <Building2 size={16} />
              <span>{t('nav.registerSteps')}</span>
            </button>
          )}

          <div className="mobile-drawer-links">
            {!isPartnerView ? (
              <>
                {user && (
                  <NavLink
                    to="/"
                    end
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Home size={16} />
                    <span>{language === 'ar' ? 'الرئيسية' : language === 'en' ? 'Home' : 'Accueil'}</span>
                  </NavLink>
                )}
                {user ? (
                  <NavLink
                    to="/explorer"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    {t('nav.explore')}
                  </NavLink>
                ) : (
                  <a
                    href="/#explorer"
                    className="navbar-link"
                    onClick={(e) => {
                      setMobileMenuOpen(false);
                      handleNavAnchor(e, 'explorer', '/');
                    }}
                  >
                    {t('nav.explore')}
                  </a>
                )}
                {user && (
                  <>
                    <NavLink
                      to="/recommandations"
                      className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Sparkles size={16} />
                      <span>{t('nav.recommendations')}</span>
                    </NavLink>
                    <NavLink
                      to="/favoris"
                      className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Heart size={16} />
                      <span>{t('nav.favorites')}</span>
                    </NavLink>
                    <NavLink
                      to="/profil"
                      className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <UserRound size={16} />
                      <span>{t('nav.profile')}</span>
                    </NavLink>
                  </>
                )}
                {user?.role === 'partner' && (
                  <NavLink
                    to="/partenaire/espace"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <Building2 size={16} />
                    <span>{t('partnerDashboard.navLink')}</span>
                  </NavLink>
                )}
                {user?.role === 'admin' && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <ShieldCheck size={16} />
                    <span>{t('admin.navLink')}</span>
                  </NavLink>
                )}
                {!user && (
                  <a
                    href="/#piliers"
                    className="navbar-link"
                    onClick={(e) => {
                      setMobileMenuOpen(false);
                      handleNavAnchor(e, 'piliers', '/');
                    }}
                  >
                    {t('nav.advantages')}
                  </a>
                )}
                {canShowPartnerSwitch && (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      onToggleView('partner');
                    }}
                    className="navbar-link navbar-link-partner"
                    style={{
                      textAlign: isRTL ? 'right' : 'left',
                      color: 'var(--color-primary)',
                      fontWeight: 700,
                      marginTop: '6px',
                    }}
                  >
                    <Building2 size={16} color="var(--color-primary)" />
                    <span>{t('partnerPortal.switchPartner')}</span>
                  </button>
                )}
              </>
            ) : (
              <>
                {user?.role === 'partner' ? (
                  !location.pathname.startsWith('/partenaire/espace') && (
                    <NavLink
                      to="/partenaire/espace"
                      className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                      onClick={() => setMobileMenuOpen(false)}
                    >
                      <Building2 size={16} />
                      <span>{t('partnerDashboard.navLink')}</span>
                    </NavLink>
                  )
                ) : (
                  <a
                    href="/partenaire#tarifs"
                    className="navbar-link"
                    onClick={(e) => {
                      setMobileMenuOpen(false);
                      handleNavAnchor(e, 'tarifs', '/partenaire');
                    }}
                  >
                    {t('nav.pricing')}
                  </a>
                )}

                {user?.role === 'admin' && (
                  <NavLink
                    to="/admin"
                    className={({ isActive }) => `navbar-link ${isActive ? 'active' : ''}`}
                    onClick={() => setMobileMenuOpen(false)}
                  >
                    <ShieldCheck size={16} />
                    <span>{t('admin.navLink')}</span>
                  </NavLink>
                )}
                <button
                  type="button"
                  onClick={() => {
                    setMobileMenuOpen(false);
                    onToggleView('client');
                  }}
                  className="navbar-link navbar-link-partner"
                  style={{
                    textAlign: isRTL ? 'right' : 'left',
                    marginTop: '6px',
                  }}
                >
                  {isRTL ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
                  <span>{t('partnerPortal.switchClient')}</span>
                </button>
              </>
            )}
          </div>

          {/* Déconnexion en bas du tiroir mobile si connecté */}
          {user && (
            <button
              type="button"
              className="navbar-link"
              style={{
                color: 'var(--color-tunisian-red)',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                marginTop: '10px',
                paddingTop: '12px',
                borderTop: '1px solid var(--border-subtle)',
              }}
              onClick={() => {
                setMobileMenuOpen(false);
                void signOut();
              }}
            >
              <LogOut size={16} />
              <span>{t('auth.logout')}</span>
            </button>
          )}
        </div>
      </header>

      {/* Backdrop sombre pour le tiroir mobile */}
      <div
        className={`mobile-drawer-backdrop ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
        aria-hidden="true"
      />
    </>
  );
};
