import React, { useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Share2,
  Calendar,
  Clock,
  Tag,
  Music,
  Store,
  CheckCircle2,
  Star,
  ArrowRight,
  ArrowLeft,
  Phone,
  MessageCircle,
  Navigation,
} from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { useLanguage } from '../../context/LanguageContext';

export interface EventDetailModalProps {
  isOpen: boolean;
  activity: DemoActivity | null;
  event: {
    title: string;
    image?: string;
    date: string;
    time: string;
    price: number;
    description?: string;
    category?: string;
  } | null;
  onClose: () => void;
  onViewEstablishment?: (activity: DemoActivity) => void;
}

export const EventDetailModal: React.FC<EventDetailModalProps> = ({
  isOpen,
  activity,
  event,
  onClose,
  onViewEstablishment,
}) => {
  const { t, isRTL, language } = useLanguage();

  // Verrouillage du scroll arrière-plan et touche Échap
  useEffect(() => {
    if (!isOpen) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen || !activity || !event) return null;

  const establishmentName = isRTL && activity.nameAr ? activity.nameAr : activity.name;
  const establishmentCity = activity.city || 'Sfax';
  const establishmentCategory = activity.categoryLabel || activity.category || 'Restaurant & Lounge';

  const eventImage =
    event.image ||
    activity.imageUrl ||
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1000&q=80';

  const priceLabel =
    event.price && event.price > 0
      ? `${event.price} DT`
      : isRTL
      ? 'دخول حر'
      : 'Entrée libre';

  const dateLabel = event.date || (isRTL ? 'هذا المساء' : 'Ce soir');
  const timeLabel = event.time || '21:00';

  const handleShare = async () => {
    const text = `🎶 Soirée : ${event.title} à ${establishmentName} (${establishmentCity}) ! Retrouvez les détails sur Tfarhida.`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: event.title,
          text,
          url: window.location.href,
        });
      } catch {
        // Ignorer l'annulation
      }
    } else {
      try {
        await navigator.clipboard.writeText(`${text} ${window.location.href}`);
      } catch {
        // Silencieux
      }
    }
  };

  const phoneTarget = activity.phone;
  const cleanPhone = (activity.whatsapp || activity.phone || '').replace(/[^0-9]/g, '');
  const whatsappMsg = encodeURIComponent(
    `Bonjour, je souhaite réserver pour la soirée "${event.title}" à ${establishmentName}.`
  );
  const mapsQuery = encodeURIComponent(`${establishmentName}, ${establishmentCity}, Tunisie`);
  const mapsUrl = activity.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  return createPortal(
    <div
      className="app-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="event-modal-title"
    >
      <div
        className="app-modal-card modal-no-scrollbar"
        dir={isRTL ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />
        {/* ── BANNIÈRE IMMERSIVE DE L'ÉVÉNEMENT ── */}
        <div className="event-modal-hero">
          <img
            src={eventImage}
            alt={event.title}
            className="event-modal-hero-img"
          />
          <div className="event-modal-hero-gradient" />

          {/* Bouton Fermer */}
          <button
            type="button"
            className="event-modal-close-btn"
            onClick={onClose}
            aria-label={t('common.close') || 'Fermer'}
          >
            <X size={18} />
          </button>

          {/* Bouton Partager */}
          <button
            type="button"
            className="event-modal-share-btn"
            onClick={handleShare}
            aria-label="Partager la soirée"
          >
            <Share2 size={17} />
          </button>

          {/* Badge Ticket Flottant sur l'Image (Date & Heure) */}
          <div className="event-modal-ticket-banner">
            <div className="event-modal-ticket-date">
              <Calendar size={13} color="#FDE047" />
              <span>{dateLabel}</span>
            </div>
            <div className="event-modal-ticket-time">
              <Clock size={13} color="#FFFFFF" />
              <span>{timeLabel}</span>
            </div>
          </div>
        </div>

        {/* ── LIGNE PRIX & CATÉGORIE ── */}
        <div className="event-modal-meta-top-row">
          <div className="event-modal-price-pill">
            <Tag size={13} color="#10B981" />
            <span>{priceLabel}</span>
          </div>

          <div className="event-modal-category-pill">
            <Music size={13} color="#A855F7" />
            <span>{event.category ? event.category.toUpperCase() : (isRTL ? 'سهرة وحفل مباشر' : 'SOIRÉE & LIVE')}</span>
          </div>
        </div>

        {/* ── TITRE PRINCIPAL DE LA SOIRÉE ── */}
        <h2 id="event-modal-title" className="event-modal-main-title">
          {event.title}
        </h2>

        {/* ── DESCRIPTION DE L'ÉVÉNEMENT ── */}
        <div className="event-modal-desc-section">
          <h3 className="event-modal-desc-heading">
            {isRTL ? 'عن هذه السهرة' : 'À propos de cette soirée'}
          </h3>
          <p className="event-modal-desc-text">
            {event.description ||
              (isRTL
                ? 'أجواء احتفالية مضمونة وموسيقى حية. يُنصح بالحجز المسبق لضمان طاولتك.'
                : 'Ambiance festive garantie, musique en live et carte au choix. Réservation vivement conseillée pour garantir votre table.')}
          </p>
        </div>

        {/* ── SECTION ÉTABLISSEMENT / RESTAURANT HÔTE ── */}
        <div className="event-modal-host-card">
          <div className="event-modal-host-header">
            <div className="event-modal-host-icon">
              <Store size={15} color="#7C3AED" />
            </div>
            <span className="event-modal-host-title">
              {isRTL ? 'مكان السهرة' : 'Lieu de la soirée'}
            </span>
          </div>

          <div className="event-modal-host-body">
            <img
              src={activity.imageUrl}
              alt={establishmentName}
              className="event-modal-host-avatar"
            />
            <div className="event-modal-host-info">
              <div className="event-modal-host-name-row">
                <span className="event-modal-host-name">{establishmentName}</span>
                <CheckCircle2 size={16} color="#10B981" />
              </div>
              <p className="event-modal-host-meta">
                {establishmentCategory} · {establishmentCity}
              </p>
              <div className="event-modal-host-rating">
                <Star size={13} color="#F59E0B" fill="#F59E0B" />
                <span className="event-modal-rating-val">{activity.rating.toFixed(1)}</span>
                <span className="event-modal-rating-count">({activity.reviewCount || 120} avis)</span>
              </div>
            </div>
          </div>

          {onViewEstablishment && (
            <button
              type="button"
              className="event-modal-view-venue-btn"
              onClick={() => {
                onClose();
                onViewEstablishment(activity);
              }}
            >
              <span>{isRTL ? 'عرض تفاصيل المكان الكاملة' : 'Consulter la fiche du lieu'}</span>
              {isRTL ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
            </button>
          )}
        </div>

        {/* ── BOUTONS D'ACTION (RÉSERVATION & ITINÉRAIRE) ── */}
        <div className="event-modal-actions-row">
          {phoneTarget && (
            <a
              href={`tel:${phoneTarget}`}
              className="event-modal-action-btn event-modal-call-btn"
            >
              <Phone size={16} />
              <span>{isRTL ? 'اتصال وحجز' : 'Appeler'}</span>
            </a>
          )}

          {cleanPhone && (
            <a
              href={`https://wa.me/${cleanPhone}?text=${whatsappMsg}`}
              target="_blank"
              rel="noopener noreferrer"
              className="event-modal-action-btn event-modal-whatsapp-btn"
            >
              <MessageCircle size={18} />
              <span>{isRTL ? 'حجز عبر واتساب' : 'Réserver (WhatsApp)'}</span>
            </a>
          )}

          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="event-modal-action-btn event-modal-maps-btn"
          >
            <Navigation size={16} />
            <span>{isRTL ? 'الموقع' : 'Itinéraire'}</span>
          </a>
        </div>
      </div>
    </div>,
    document.body
  );
};
