import React, { useState, useEffect, useRef, useMemo, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Sparkles,
  AlertTriangle,
  Zap,
  Tag,
  CalendarDays,
  Building2,
  ShieldCheck,
  ArrowRight,
  X,
  Inbox,
} from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  notificationService,
  type AppNotification,
  type NotificationCategory,
} from '../../services/notificationService';

type FilterType = 'all' | 'unread' | NotificationCategory;

function getRelativeTime(createdAt?: string, fallbackTime?: string): string {
  if (fallbackTime) return fallbackTime;
  if (!createdAt) return 'Récemment';
  const createdTime = new Date(createdAt).getTime();
  if (Number.isNaN(createdTime)) return 'Récemment';

  const diffMs = Date.now() - createdTime;
  const diffMins = Math.floor(diffMs / 60000);
  const diffHours = Math.floor(diffMs / 3600000);
  const diffDays = Math.floor(diffMs / 86400000);

  if (diffMins < 2) return "À l'instant";
  if (diffMins < 60) return `Il y a ${diffMins} min`;
  if (diffHours < 24) return `Il y a ${diffHours}h`;
  if (diffDays === 1) return 'Hier';
  if (diffDays < 7) return `Il y a ${diffDays}j`;
  return new Date(createdAt).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' });
}

function renderNotifIcon(iconName?: string, color?: string) {
  const props = { size: 18, color: color || '#0284C7' };
  const name = (iconName || '').toLowerCase();
  if (name.includes('checkmark') || name.includes('check')) return <CheckCircle2 {...props} />;
  if (name.includes('flash') || name.includes('zap')) return <Zap {...props} />;
  if (name.includes('pricetag') || name.includes('tag')) return <Tag {...props} />;
  if (name.includes('calendar') || name.includes('event')) return <CalendarDays {...props} />;
  if (name.includes('warning') || name.includes('alert')) return <AlertTriangle {...props} />;
  if (name.includes('business') || name.includes('building')) return <Building2 {...props} />;
  if (name.includes('shield')) return <ShieldCheck {...props} />;
  if (name.includes('sparkles')) return <Sparkles {...props} />;
  return <Bell {...props} />;
}

export const NotificationBell: React.FC = () => {
  const { user } = useAuth();
  const { language, t } = useLanguage();
  const navigate = useNavigate();

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>('all');
  const [isMobileViewport, setIsMobileViewport] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth <= 640 : false
  );
  const wrapperRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 640px)');
    const sync = () => setIsMobileViewport(mq.matches);
    sync();
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  const loadNotifications = useCallback(async () => {
    try {
      setLoading((prev) => (notifications.length === 0 ? true : prev));
      const data = await notificationService.list(language || 'fr');
      setNotifications(data.notifications);
      setUnreadCount(data.unreadCount);
    } catch {
      // Silencieux si hors ligne ou non joignable
    } finally {
      setLoading(false);
    }
  }, [language, notifications.length]);

  useEffect(() => {
    void loadNotifications();
    const handleFocus = () => void loadNotifications();
    window.addEventListener('focus', handleFocus);
    const interval = window.setInterval(() => void loadNotifications(), 60000);
    return () => {
      window.removeEventListener('focus', handleFocus);
      window.clearInterval(interval);
    };
  }, [user?._id, user?.role, language]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!open) return;
    const originalOverflow = isMobileViewport ? document.body.style.overflow : '';
    if (isMobileViewport) {
      document.body.style.overflow = 'hidden';
    }
    const handleClickOutside = (e: MouseEvent) => {
      if (isMobileViewport) return;
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      if (isMobileViewport) {
        document.body.style.overflow = originalOverflow;
      }
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, isMobileViewport]);

  const handleToggleOpen = () => {
    const next = !open;
    setOpen(next);
    if (next) {
      void loadNotifications();
    }
  };

  const handleMarkAsRead = async (id: string, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setNotifications((prev) =>
      prev.map((n) => (n.id === id ? { ...n, read: true } : n))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    await notificationService.markAsRead(id).catch(() => {});
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
    setUnreadCount(0);
    await notificationService.markAllAsRead().catch(() => {});
  };

  const handleDelete = async (id: string, wasUnread: boolean, e: React.MouseEvent) => {
    e.stopPropagation();
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (wasUnread) setUnreadCount((prev) => Math.max(0, prev - 1));
    await notificationService.remove(id).catch(() => {});
  };

  const handleCardClick = async (notif: AppNotification) => {
    if (!notif.read) {
      void handleMarkAsRead(notif.id);
    }
    setOpen(false);
    if (notif.actionType === 'activity' && notif.activityId) {
      navigate(`/activites/${encodeURIComponent(notif.activityId)}`);
    } else if (notif.actionType === 'partner_dashboard') {
      navigate('/partenaire/espace');
    } else if (notif.actionType === 'admin_dashboard') {
      navigate('/admin');
    }
  };

  const role = user?.role || 'user';
  const showManagementTab = role === 'partner' || role === 'admin';

  const filtered = useMemo(() => {
    return notifications.filter((n) => {
      if (activeFilter === 'unread') return !n.read;
      if (activeFilter === 'alerts') return n.category === 'alerts';
      if (activeFilter === 'offers_reviews') return n.category === 'offers_reviews';
      if (activeFilter === 'management') return n.category === 'management';
      return true;
    });
  }, [notifications, activeFilter]);

  const groupedSections = useMemo(() => {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const oneWeekAgo = startOfToday - 7 * 86400000;

    const today: AppNotification[] = [];
    const week: AppNotification[] = [];
    const earlier: AppNotification[] = [];

    for (const item of filtered) {
      const ts = item.createdAt ? new Date(item.createdAt).getTime() : 0;
      if (ts >= startOfToday) today.push(item);
      else if (ts >= oneWeekAgo) week.push(item);
      else earlier.push(item);
    }

    const result: { key: string; label: string; items: AppNotification[] }[] = [];
    if (today.length) result.push({ key: 'today', label: "Aujourd'hui", items: today });
    if (week.length) result.push({ key: 'week', label: 'Cette semaine', items: week });
    if (earlier.length) result.push({ key: 'earlier', label: 'Plus tôt', items: earlier });
    return result;
  }, [filtered]);

  const popoverNode = open ? (
    <div
      className={`nav-notif-popover ${isMobileViewport ? 'is-mobile-sheet' : ''} modal-no-scrollbar`}
      role="dialog"
      aria-label="Centre de notifications"
      onClick={(e) => e.stopPropagation()}
    >
      <div className="modal-sheet-handle" aria-hidden="true" />

          {/* En-tête mobile-parity */}
          <div className="nav-notif-header">
            <div className="nav-notif-header-title">
              <h3>Notifications</h3>
              {unreadCount > 0 && <span className="nav-notif-pill">{unreadCount}</span>}
            </div>
            <div className="nav-notif-header-actions">
              {unreadCount > 0 && (
                <button
                  type="button"
                  className="nav-notif-mark-all-btn"
                  onClick={() => void handleMarkAllRead()}
                >
                  <CheckCheck size={14} />
                  <span>Tout lire</span>
                </button>
              )}
              <button
                type="button"
                className="nav-notif-close-mobile"
                aria-label="Fermer"
                onClick={() => setOpen(false)}
              >
                <X size={16} />
              </button>
            </div>
          </div>

          {/* Puces de filtres */}
          <div className="nav-notif-chips modal-no-scrollbar">
            {[
              { key: 'all' as FilterType, label: 'Toutes' },
              { key: 'unread' as FilterType, label: 'Non lues', badge: unreadCount },
              { key: 'alerts' as FilterType, label: 'Alertes' },
              { key: 'offers_reviews' as FilterType, label: 'Offres' },
              ...(showManagementTab ? [{ key: 'management' as FilterType, label: 'Gestion' }] : []),
            ].map((chip) => (
              <button
                key={chip.key}
                type="button"
                className={`nav-notif-chip ${activeFilter === chip.key ? 'is-active' : ''}`}
                onClick={() => setActiveFilter(chip.key)}
              >
                <span>{chip.label}</span>
                {Boolean(chip.badge && chip.badge > 0) && (
                  <span className="nav-notif-chip-badge">{chip.badge}</span>
                )}
              </button>
            ))}
          </div>

          {/* Liste groupée */}
          <div className="nav-notif-list modal-no-scrollbar">
            {loading && notifications.length === 0 ? (
              <div className="nav-notif-empty">
                <span className="partner-spinner" />
                <p>Chargement des notifications...</p>
              </div>
            ) : groupedSections.length === 0 ? (
              <div className="nav-notif-empty">
                <div className="nav-notif-empty-icon">
                  <Inbox size={26} />
                </div>
                <h4>Aucune notification</h4>
                <p>
                  {activeFilter === 'unread'
                    ? 'Vous êtes à jour sur toutes vos notifications.'
                    : 'Vos alertes, validations et bons plans apparaîtront ici.'}
                </p>
              </div>
            ) : (
              groupedSections.map((section) => (
                <div key={section.key} className="nav-notif-section">
                  <div className="nav-notif-section-label">{section.label}</div>
                  {section.items.map((notif) => {
                    const accent = notif.color || '#0284C7';
                    return (
                      <article
                        key={notif.id}
                        className={`nav-notif-card ${notif.read ? 'is-read' : 'is-unread'}`}
                        onClick={() => void handleCardClick(notif)}
                      >
                        <div className="nav-notif-card-top">
                          <div
                            className="nav-notif-icon-circle"
                            style={{
                              backgroundColor: `${accent}18`,
                              borderColor: `${accent}35`,
                            }}
                          >
                            {renderNotifIcon(notif.icon, accent)}
                          </div>

                          <div className="nav-notif-card-meta">
                            <div className="nav-notif-meta-row">
                              {notif.badgeLabel && (
                                <span
                                  className="nav-notif-cat-pill"
                                  style={{ backgroundColor: `${accent}18`, color: accent }}
                                >
                                  {notif.badgeLabel}
                                </span>
                              )}
                              <span className="nav-notif-time">
                                {getRelativeTime(notif.createdAt, notif.time)}
                              </span>
                              {!notif.read && <span className="nav-notif-live-dot" title="Non lue" />}
                            </div>
                            <h5 className="nav-notif-card-title">{notif.title}</h5>
                          </div>

                          <div className="nav-notif-card-actions">
                            {!notif.read && (
                              <button
                                type="button"
                                className="nav-notif-icon-action"
                                title="Marquer comme lu"
                                aria-label="Marquer comme lu"
                                onClick={(e) => void handleMarkAsRead(notif.id, e)}
                              >
                                <CheckCheck size={14} />
                              </button>
                            )}
                            <button
                              type="button"
                              className="nav-notif-icon-action"
                              title="Supprimer"
                              aria-label="Supprimer la notification"
                              onClick={(e) => void handleDelete(notif.id, !notif.read, e)}
                            >
                              <X size={14} />
                            </button>
                          </div>
                        </div>

                        <p className="nav-notif-card-desc">{notif.description}</p>

                        {notif.ctaText && (
                          <div className="nav-notif-card-footer">
                            <span className="nav-notif-cta-pill">
                              <span>{notif.ctaText}</span>
                              <ArrowRight size={12} />
                            </span>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              ))
            )}
          </div>
        </div>
  ) : null;

  return (
    <div ref={wrapperRef} className="nav-notif-wrapper">
      <button
        type="button"
        onClick={handleToggleOpen}
        className={`theme-toggle-btn nav-notif-btn ${open ? 'active' : ''}`}
        aria-label={t('nav.notifications') || 'Notifications'}
        aria-expanded={open}
        aria-haspopup="dialog"
        title={t('nav.notifications') || 'Notifications'}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="nav-notif-badge" aria-label={`${unreadCount} non lues`}>
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open &&
        (isMobileViewport
          ? createPortal(
              <div className="app-modal-overlay" onClick={() => setOpen(false)}>
                {popoverNode}
              </div>,
              document.body
            )
          : popoverNode)}
    </div>
  );
};
