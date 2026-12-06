import React, { useState, useEffect, useCallback } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Crown,
  Sparkles,
  CheckCircle2,
  QrCode,
  RotateCcw,
  KeyRound,
  TicketCheck,
  Gift,
  ArrowRight,
  ArrowLeft,
} from 'lucide-react';
import type { DemoActivity } from '../../data/demoActivities';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import { fetchUserLoyaltyCard, validateLoyaltyCard, type UserLoyaltyCard } from '../../services/activityApi';

export interface LoyaltyPassModalProps {
  isOpen: boolean;
  activityId: string;
  activityName: string;
  loyaltyProgram: NonNullable<DemoActivity['loyaltyProgram']>;
  onClose: () => void;
  onViewEstablishment?: () => void;
}

export const LoyaltyPassModal: React.FC<LoyaltyPassModalProps> = ({
  isOpen,
  activityId,
  activityName,
  loyaltyProgram,
  onClose,
  onViewEstablishment,
}) => {
  const { user, openAuth } = useAuth();
  const { t, isRTL, language } = useLanguage();

  const [card, setCard] = useState<UserLoyaltyCard | null>(null);
  const [isFlipped, setIsFlipped] = useState(false);
  const [showPin, setShowPin] = useState(false);
  const [pin, setPin] = useState('');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  const required = loyaltyProgram.requiredStamps || 6;
  const rewardLabel = loyaltyProgram.rewardLabel || `${required}ème passage offert`;
  const initialCode = user?.id ? String(user.id).slice(-6).toUpperCase() : 'A8F3C1';
  const customerCode = card?.customerCode || initialCode;
  const stampsCount = card?.stampsCount ?? (user ? 0 : 3);
  const rewardReady = Boolean(card?.rewardReady || stampsCount >= required);

  const qrPayload = `https://hamla.tn/pass/${customerCode}?venue=${activityId}`;
  const qrUrl = `https://api.qrserver.com/v1/create-qr-code/?size=260x260&data=${encodeURIComponent(
    qrPayload
  )}`;

  const loadCard = useCallback(async () => {
    if (!user || !activityId || !loyaltyProgram.isActive) return;
    try {
      const data = await fetchUserLoyaltyCard(activityId);
      setCard(data);
      setError('');
    } catch {
      // Ignorer si hors-ligne
    }
  }, [activityId, loyaltyProgram.isActive, user]);

  useEffect(() => {
    if (isOpen && user) {
      void loadCard();
    }
  }, [isOpen, user, loadCard]);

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

  if (!isOpen) return null;

  const handleValidatePin = async () => {
    const cleanPin = pin.replace(/\D/g, '');
    if (cleanPin.length < 4) {
      setError(isRTL ? 'يرجى إدخال رمز الصندوق المتكون من 4 أرقام.' : 'Veuillez saisir le code PIN caisse à 4 chiffres.');
      return;
    }
    setBusy(true);
    setError('');
    setMessage('');
    try {
      const result = await validateLoyaltyCard(activityId, cleanPin, rewardReady);
      setMessage(result.message || (isRTL ? 'تم تسجيل وتأكيد الزيارة بنجاح !' : 'Tampon validé avec succès !'));
      setPin('');
      await loadCard();
    } catch (err) {
      setError(err instanceof Error ? err.message : (isRTL ? 'تعذر التحقق من الرمز.' : 'Impossible de valider ce code PIN.'));
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div
      className="app-modal-overlay"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-labelledby="loyalty-modal-title"
    >
      <div
        className="app-modal-card loyalty-modal-card modal-no-scrollbar"
        dir={isRTL ? 'rtl' : 'ltr'}
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />
        {/* En-tête avec bouton Fermer */}
        <div className="loyalty-modal-header">
          <div className="loyalty-modal-badge">
            <Crown size={15} color="#F59E0B" />
            <span>TFARHIDA VIP PASS</span>
          </div>
          <button
            type="button"
            className="loyalty-modal-close-btn"
            onClick={onClose}
            aria-label={t('common.close') || 'Fermer'}
          >
            <X size={18} />
          </button>
        </div>

        {/* ── CARTE DIGITAL PASS 3D HOLOGRAPHIQUE FLIPPABLE ── */}
        <div className={`loyalty-pass-container ${isFlipped ? 'is-flipped' : ''}`}>
          {/* ── FACE 1 : RECTO (PASS PRIVILÈGE & TAMPONS) ── */}
          <div className="loyalty-pass-face loyalty-pass-front">
            <div className="loyalty-pass-holo-shine" />

            {/* En-tête de la carte */}
            <div className="loyalty-pass-card-top">
              <div>
                <p className="loyalty-pass-eyebrow">DIGITAL PRIVILEGE PASS</p>
                <h3 id="loyalty-modal-title" className="loyalty-pass-venue-name">
                  {activityName}
                </h3>
              </div>
              <div className="loyalty-pass-vip-tag">
                <Sparkles size={13} color="#38BDF8" />
                <span>VIP</span>
              </div>
            </div>

            {/* Avantage fidélité */}
            <div className="loyalty-pass-reward-box">
              <Gift size={16} color="#F59E0B" />
              <span>{rewardLabel}</span>
            </div>

            {/* ── GRILLE DE TAMPONS COLLECTÉS ── */}
            <div className="loyalty-pass-stamps-grid">
              {Array.from({ length: required }).map((_, idx) => {
                const isStamped = idx < stampsCount;
                const isNext = idx === stampsCount;

                return (
                  <div
                    key={`stamp-${idx}`}
                    className={`loyalty-stamp-circle ${
                      isStamped ? 'is-stamped' : isNext ? 'is-next' : 'is-empty'
                    }`}
                  >
                    {isStamped ? (
                      <CheckCircle2 size={18} color="#10B981" />
                    ) : (
                      <span className="loyalty-stamp-num">{idx + 1}</span>
                    )}
                  </div>
                );
              })}
            </div>

            {/* Résumé de progression & Statut */}
            <div className="loyalty-pass-progress-row">
              <div className="loyalty-pass-code-pill">
                <span>PASS ID :</span>
                <strong>#{customerCode}</strong>
              </div>
              <div className={`loyalty-pass-status-pill ${rewardReady ? 'is-ready' : ''}`}>
                {rewardReady
                  ? (isRTL ? '🎉 مكافأتك جاهزة !' : '🎉 Cadeau débloqué !')
                  : `${stampsCount}/${required} ${isRTL ? 'زيارات' : 'tampons'}`}
              </div>
            </div>

            {/* Bouton pour retourner au verso */}
            <button
              type="button"
              className="loyalty-pass-flip-btn"
              onClick={() => setIsFlipped(true)}
            >
              <QrCode size={16} />
              <span>{isRTL ? 'عرض رمز QR للدفع / الصندوق' : 'Afficher le QR Code caisse'}</span>
              <RotateCcw size={14} />
            </button>
          </div>

          {/* ── FACE 2 : VERSO (QR CODE CAISSE & VALIDATION PIN) ── */}
          <div className="loyalty-pass-face loyalty-pass-back">
            <div className="loyalty-pass-card-top">
              <div>
                <p className="loyalty-pass-eyebrow">{activityName}</p>
                <h3 className="loyalty-pass-venue-name">
                  {isRTL ? 'رمز QR الخاص بك في الصندوق' : 'QR Code Privilège Caisse'}
                </h3>
              </div>
              <div className="loyalty-pass-vip-tag">
                <span>#{customerCode}</span>
              </div>
            </div>

            {/* Affichage du QR Code */}
            <div className="loyalty-pass-qr-frame">
              <img src={qrUrl} alt="QR Code Fidélité" className="loyalty-pass-qr-img" />
              <p className="loyalty-pass-qr-hint">
                {isRTL
                  ? 'أظهر هذا الرمز لموظف الصندوق لتسجيل زيارتك أو استلام مكافأتك.'
                  : 'Présentez ce QR Code en caisse pour faire tamponner votre carte.'}
              </p>
            </div>

            {/* Messages d'état */}
            {error && <p className="loyalty-modal-error">{error}</p>}
            {message && (
              <p className="loyalty-modal-success">
                <TicketCheck size={16} />
                <span>{message}</span>
              </p>
            )}

            {/* Validation manuelle par Code PIN */}
            <div className="loyalty-pass-pin-section">
              <button
                type="button"
                className="loyalty-pass-pin-toggle"
                onClick={() => setShowPin(!showPin)}
              >
                <KeyRound size={14} />
                <span>
                  {showPin
                    ? (isRTL ? 'إخفاء الإدخال اليدوي' : 'Masquer le code PIN')
                    : (isRTL ? 'أو أدخل رمز الصندوق يدوياً' : 'Validation manuelle par code caisse')}
                </span>
              </button>

              {showPin && (
                <div className="loyalty-pass-pin-form">
                  <input
                    type="password"
                    inputMode="numeric"
                    maxLength={6}
                    value={pin}
                    placeholder="PIN 4 chiffres"
                    onChange={(e) => setPin(e.target.value.replace(/\D/g, '').slice(0, 6))}
                    className="loyalty-pass-pin-input"
                  />
                  <button
                    type="button"
                    disabled={busy || pin.length < 4}
                    onClick={handleValidatePin}
                    className="loyalty-pass-pin-submit-btn"
                  >
                    {busy
                      ? (isRTL ? 'جاري التحقق…' : 'Validation…')
                      : rewardReady
                      ? (isRTL ? 'استلام المكافأة' : 'Réclamer cadeau')
                      : (isRTL ? 'تأكيد الزيارة' : 'Valider tampon')}
                  </button>
                </div>
              )}
            </div>

            {/* Bouton pour revenir au recto */}
            <button
              type="button"
              className="loyalty-pass-flip-btn"
              onClick={() => setIsFlipped(false)}
            >
              <RotateCcw size={15} />
              <span>{isRTL ? 'الرجوع إلى بطاقة التامبونات' : 'Retourner à mes tampons'}</span>
            </button>
          </div>
        </div>

        {/* Bouton Consulter l'établissement si fourni */}
        {onViewEstablishment && (
          <button
            type="button"
            className="loyalty-modal-venue-link"
            onClick={() => {
              onClose();
              onViewEstablishment();
            }}
          >
            <span>{isRTL ? 'عرض تفاصيل المكان' : "Consulter la fiche de l'établissement"}</span>
            {isRTL ? <ArrowLeft size={16} /> : <ArrowRight size={16} />}
          </button>
        )}
      </div>
    </div>,
    document.body
  );
};
