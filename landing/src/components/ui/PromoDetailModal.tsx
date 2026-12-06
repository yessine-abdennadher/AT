import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Share2,
  Flame,
  Sparkles,
  Copy,
  Check,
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

export interface PromoDetailModalProps {
  isOpen: boolean;
  activity: DemoActivity | null;
  promotion: NonNullable<DemoActivity['promotion']> | null;
  onClose: () => void;
  onViewEstablishment?: (activity: DemoActivity) => void;
}

export const PromoDetailModal: React.FC<PromoDetailModalProps> = ({
  isOpen,
  activity,
  promotion,
  onClose,
  onViewEstablishment,
}) => {
  const { t, isRTL, language } = useLanguage();
  const [copiedCode, setCopiedCode] = useState(false);

  // Verrouillage du scroll arrière-plan et fermeture Échap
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

  if (!isOpen || !activity || !promotion) return null;

  const establishmentName = isRTL && activity.nameAr ? activity.nameAr : activity.name;
  const establishmentCity = activity.city || 'Sfax';
  const establishmentCategory = activity.categoryLabel || activity.category || 'Restaurant & Café';

  const promoImage =
    activity.imageUrl ||
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1000&q=80';

  const discountVal = promotion.discountPercent || 20;
  const cleanPrefix = (activity.name || 'HAM').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase();
  const promoCode = `PROMO-${cleanPrefix}${discountVal}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(promoCode);
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    } catch {
      setCopiedCode(true);
      setTimeout(() => setCopiedCode(false), 2500);
    }
  };

  const handleShare = async () => {
    const text = `🏷️ Bon Plan exclusif: -${discountVal}% chez ${establishmentName} (${establishmentCity}) ! Retrouvez l'offre sur Tfarhida.`;
    if (navigator.share) {
      try {
        await navigator.share({
          title: promotion.promoLabel,
          text,
          url: window.location.href,
        });
      } catch {
        // Ignorer l'annulation
      }
    } else {
      await handleCopyCode();
    }
  };

  const phoneTarget = activity.phone;
  const cleanPhone = (activity.whatsapp || activity.phone || '').replace(/[^0-9]/g, '');
  const whatsappMsg = encodeURIComponent(
    `Bonjour, je souhaite profiter de votre offre "${promotion.promoLabel}" (-${discountVal}%) à ${establishmentName}.`
  );
  const mapsQuery = encodeURIComponent(`${establishmentName}, ${establishmentCity}, Tunisie`);
  const mapsUrl = activity.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  return createPortal(
    <div
      className="app-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="promo-modal-title"
    >
      <div
        className="app-modal-card modal-no-scrollbar"
        dir={isRTL ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />
        {/* ── BANNIÈRE PHOTO DE L'OFFRE ── */}
        <div className="promo-modal-hero">
          <img
            src={promoImage}
            alt={promotion.promoLabel}
            className="promo-modal-hero-img"
          />
          <div className="promo-modal-hero-gradient" />

          {/* Bouton Fermer */}
          <button
            type="button"
            className="promo-modal-close-btn"
            onClick={onClose}
            aria-label={t('common.close') || 'Fermer'}
          >
            <X size={18} />
          </button>

          {/* Bouton Partage */}
          <button
            type="button"
            className="promo-modal-share-btn"
            onClick={handleShare}
            aria-label="Partager l'offre"
          >
            <Share2 size={17} />
          </button>

          {/* Badge Réduction Flottant Géant */}
          <div className="promo-modal-discount-badge">
            <Flame size={18} color="#FFFFFF" />
            <span>-{discountVal}%</span>
          </div>
        </div>

        {/* ── TITRE DE LA PROMOTION & TYPE ── */}
        <div className="promo-modal-header-block">
          <div className="promo-modal-pill">
            <Sparkles size={13} color="#F59E0B" />
            <span>{t('discovery.exclusiveOffer') || 'Offre exclusive partenaire'}</span>
          </div>

          <h2 id="promo-modal-title" className="promo-modal-main-title">
            {promotion.promoLabel}
          </h2>

          {promotion.promoType === 'item' && Boolean(promotion.targetItem) && (
            <div className="promo-modal-target-tag">
              <span>🎯 {isRTL ? `خاص بـ: ${promotion.targetItem}` : `Valable spécifiquement sur : ${promotion.targetItem}`}</span>
            </div>
          )}
        </div>

        {/* ── BON / COUPON DÉTACHABLE AVEC CODE ── */}
        <div className="promo-modal-coupon-box">
          <div className="promo-modal-coupon-content">
            <p className="promo-modal-coupon-label">
              {isRTL ? 'رمز القسيمة للتخفيض :' : 'Code réduction à présenter :'}
            </p>
            <div className="promo-modal-coupon-code">{promoCode}</div>
            <p className="promo-modal-coupon-validity">
              {promotion.validUntil
                ? (isRTL ? `صالح حتى ${promotion.validUntil}` : `Valable jusqu'au ${promotion.validUntil}`)
                : (isRTL ? 'صالح حالياً على عين المكان' : 'Valable dès maintenant sur place')}
            </p>
          </div>

          <button
            type="button"
            className={`promo-modal-copy-btn ${copiedCode ? 'is-copied' : ''}`}
            onClick={handleCopyCode}
          >
            {copiedCode ? <Check size={16} /> : <Copy size={16} />}
            <span>
              {copiedCode
                ? (isRTL ? 'تم النسخ !' : 'Copié !')
                : (isRTL ? 'نسخ' : 'Copier')}
            </span>
          </button>
        </div>

        {/* ── SECTION ÉTABLISSEMENT / RESTAURANT HÔTE ── */}
        <div className="promo-modal-host-card">
          <div className="promo-modal-host-header">
            <div className="promo-modal-host-icon">
              <Store size={15} color="#EA580C" />
            </div>
            <span className="promo-modal-host-title">
              {isRTL ? 'المكان الشريك' : 'Établissement partenaire'}
            </span>
          </div>

          <div className="promo-modal-host-body">
            <img
              src={activity.imageUrl}
              alt={establishmentName}
              className="promo-modal-host-avatar"
            />
            <div className="promo-modal-host-info">
              <div className="promo-modal-host-name-row">
                <span className="promo-modal-host-name">{establishmentName}</span>
                <CheckCircle2 size={16} color="#10B981" />
              </div>
              <p className="promo-modal-host-meta">
                {establishmentCategory} · {establishmentCity}
              </p>
              <div className="promo-modal-host-rating">
                <Star size={13} color="#F59E0B" fill="#F59E0B" />
                <span className="promo-modal-rating-val">{activity.rating.toFixed(1)}</span>
                <span className="promo-modal-rating-count">({activity.reviewCount || 120} avis)</span>
              </div>
            </div>
          </div>

          {onViewEstablishment && (
            <button
              type="button"
              className="promo-modal-view-venue-btn"
              onClick={() => {
                onClose();
                onViewEstablishment(activity);
              }}
            >
              <span>{isRTL ? 'عرض تفاصيل وقائمة المكان' : 'Consulter la fiche complète'}</span>
              {isRTL ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
            </button>
          )}
        </div>

        {/* ── BOUTONS D'ACTION RAPIDE (CONTACT / RÉSERVATION) ── */}
        <div className="promo-modal-actions-row">
          {phoneTarget && (
            <a
              href={`tel:${phoneTarget}`}
              className="promo-modal-action-btn promo-modal-call-btn"
            >
              <Phone size={16} />
              <span>{isRTL ? 'اتصال' : 'Appeler'}</span>
            </a>
          )}

          {cleanPhone && (
            <a
              href={`https://wa.me/${cleanPhone}?text=${whatsappMsg}`}
              target="_blank"
              rel="noopener noreferrer"
              className="promo-modal-action-btn promo-modal-whatsapp-btn"
            >
              <MessageCircle size={18} />
              <span>WhatsApp</span>
            </a>
          )}

          <a
            href={mapsUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="promo-modal-action-btn promo-modal-maps-btn"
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
