import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Ribbon,
  QrCode,
  Settings,
  Gift,
  Tag,
  Sparkles,
  Keyboard,
  CheckCircle2,
  AlertCircle,
  X,
  Scan,
  ShieldCheck,
  Star,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { partnerService, type PartnerActivity } from '../../services/partnerService';
import { PartnerQrScanner } from './PartnerQrScanner';

const STAMPS_OPTIONS = [3, 5, 8, 10];
const LOYALTY_DISCOUNT_PRESETS = ['15', '20', '25', '30', '50', '70'];

interface Props {
  activity: PartnerActivity;
  onClose: () => void;
  onSaved: () => Promise<void>;
}

export function PartnerLoyaltyDialog({ activity, onClose, onSaved }: Props) {
  const { t } = useLanguage();
  const [activeTab, setActiveTab] = useState<'stamp' | 'config'>('config');

  // Configuration state
  const [isActive, setIsActive] = useState(Boolean(activity.loyaltyProgram?.isActive ?? true));
  const [requiredStamps, setRequiredStamps] = useState<number>(
    activity.loyaltyProgram?.requiredStamps || 5
  );
  const [rewardType, setRewardType] = useState<'free' | 'discount' | 'gift'>(
    activity.loyaltyProgram?.rewardType || 'free'
  );
  const [rewardDiscountPercent, setRewardDiscountPercent] = useState<string>(
    String(activity.loyaltyProgram?.rewardDiscountPercent || 50)
  );
  const [rewardLabel, setRewardLabel] = useState<string>(
    activity.loyaltyProgram?.rewardLabel || `${(activity.loyaltyProgram?.requiredStamps || 5) + 1}ème passage offert`
  );
  const [cashierPin, setCashierPin] = useState<string>(
    activity.loyaltyProgram?.cashierPin || '1234'
  );
  const [saving, setSaving] = useState(false);

  // Stamping state
  const [customerQuery, setCustomerQuery] = useState('');
  const [showScanner, setShowScanner] = useState(false);
  const [scanMode, setScanMode] = useState<'stamp' | 'redeem'>('stamp');
  const [showManualInput, setShowManualInput] = useState(false);
  const [stampingClient, setStampingClient] = useState(false);
  const [lastResult, setLastResult] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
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
  }, [onClose]);

  useEffect(() => {
    const lp = activity.loyaltyProgram;
    if (lp?.isActive) {
      setActiveTab('stamp');
    } else {
      setActiveTab('config');
    }
  }, [activity]);

  const handleSelectStampsCount = (count: number) => {
    setRequiredStamps(count);
    if (rewardType === 'free') {
      setRewardLabel(`${count + 1}ème passage offert`);
    } else if (rewardType === 'discount') {
      setRewardLabel(`-${rewardDiscountPercent}% sur le ${count + 1}ème passage`);
    } else {
      setRewardLabel(`Cadeau offert dès ${count} visites`);
    }
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanPin = cashierPin.replace(/\D/g, '');
    if (cleanPin.length < 4) {
      setError('Veuillez définir un code comptoir de secours d’au moins 4 chiffres.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await partnerService.saveLoyaltyProgram(activity._id, {
        isActive,
        requiredStamps,
        rewardType,
        rewardDiscountPercent:
          rewardType === 'free' ? 100 : parseInt(rewardDiscountPercent, 10) || 50,
        rewardLabel: rewardLabel.trim() || `${requiredStamps + 1}ème passage offert`,
        cashierPin: cleanPin,
      });
      await onSaved();
      onClose();
    } catch (err: any) {
      setError(err.message || 'Impossible d’enregistrer le programme de fidélité.');
    } finally {
      setSaving(false);
    }
  };

  const handleStampOrRedeem = async (action: 'stamp' | 'redeem', codeOverride?: string) => {
    const query = (codeOverride ?? customerQuery).trim();
    if (!query) {
      setError('Scannez le QR Code du client ou saisissez son Code Pass (#XXXXXX).');
      return;
    }

    setStampingClient(true);
    setError(null);
    setLastResult(null);
    try {
      const res = await partnerService.stampCustomer(activity._id, query, action);
      const msg = action === 'stamp'
        ? `Passage validé pour ${res.customerName} ! (${res.card.stampsCount}/${res.requiredStamps} tampons)`
        : `Récompense débloquée avec succès pour ${res.customerName} !`;
      setLastResult(msg);
      setCustomerQuery('');
      setShowScanner(false);
    } catch (err: any) {
      setShowScanner(false);
      setError(err.message || 'Code Pass invalide ou introuvable.');
    } finally {
      setStampingClient(false);
    }
  };

  return createPortal(
    <div className="app-modal-overlay" onClick={onClose}>
      <div
        className="partner-editor-dialog partner-loyalty-modal-dialog modal-no-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="partner-loyalty-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />

        {/* ── En-tête Mobile ── */}
        <div className="partner-modal-header-standard">
          <div className="partner-modal-header-icon-box">
            <Ribbon size={22} color="#4F46E5" />
          </div>
          <div className="partner-modal-header-text">
            <h2 id="partner-loyalty-title">Carte Privilège & Fidélité</h2>
            <p>{activity.name} · Fidélisez vos clients et validez leurs passages</p>
          </div>
          <button
            type="button"
            className="partner-modal-close-btn"
            aria-label={t('partnerDashboard.close')}
            onClick={onClose}
          >
            <X size={18} />
          </button>
        </div>

        {/* ── Sélecteur d'onglets ── */}
        <div className="partner-modal-tabs-row">
          <button
            type="button"
            className={`partner-modal-tab-btn ${activeTab === 'stamp' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('stamp')}
          >
            <QrCode size={15} />
            <span>Tamponner un client</span>
          </button>

          <button
            type="button"
            className={`partner-modal-tab-btn ${activeTab === 'config' ? 'is-active' : ''}`}
            onClick={() => setActiveTab('config')}
          >
            <Settings size={15} />
            <span>Configurer la carte</span>
          </button>
        </div>

        {/* ── Messages d'alerte / succès ── */}
        {error && (
          <div className="partner-modal-alert-error" role="alert">
            <AlertCircle size={16} />
            <span>{error}</span>
          </div>
        )}
        {lastResult && (
          <div className="partner-modal-alert-success" role="status">
            <CheckCircle2 size={16} />
            <span>{lastResult}</span>
          </div>
        )}

        {/* ── CONTENU DU MODAL ── */}
        <div className="partner-modal-scrollable-body">
          {activeTab === 'stamp' ? (
            <div className="partner-loyalty-stamp-container">
              {!activity.loyaltyProgram?.isActive && !isActive ? (
                <div className="partner-loyalty-inactive-box">
                  <AlertCircle size={22} color="#D97706" />
                  <p>
                    Activez et enregistrez d&apos;abord votre carte de fidélité dans l&apos;onglet « Configurer la carte ».
                  </p>
                </div>
              ) : (
                <>
                  <div className="partner-loyalty-guide-card">
                    <h4>Scanner le Digital Pass du client</h4>
                    <p>Le client retourne son Pass sur son téléphone. Scannez le QR Code en un instant.</p>
                  </div>

                  {showScanner ? (
                    <div className="partner-loyalty-scanner-embed">
                      <PartnerQrScanner
                        onScan={(val) => {
                          void handleStampOrRedeem(scanMode, val);
                        }}
                        onClose={() => setShowScanner(false)}
                      />
                    </div>
                  ) : (
                    <div className="partner-loyalty-scan-actions">
                      <button
                        type="button"
                        className="partner-loyalty-scan-btn is-stamp"
                        disabled={stampingClient}
                        onClick={() => {
                          setScanMode('stamp');
                          setShowScanner(true);
                        }}
                      >
                        <Scan size={20} />
                        <span>Scanner le QR Code (+1 Tampon)</span>
                      </button>

                      <button
                        type="button"
                        className="partner-loyalty-scan-btn is-redeem"
                        disabled={stampingClient}
                        onClick={() => {
                          setScanMode('redeem');
                          setShowScanner(true);
                        }}
                      >
                        <Gift size={20} />
                        <span>Scanner pour Offrir la Récompense</span>
                      </button>
                    </div>
                  )}

                  {/* Saisie Manuelle de secours */}
                  <button
                    type="button"
                    className="partner-loyalty-manual-toggle"
                    onClick={() => setShowManualInput((prev) => !prev)}
                  >
                    <span>
                      {showManualInput
                        ? 'Masquer la saisie manuelle'
                        : 'Ou saisir le Code Pass (#A8F3C1) manuellement'}
                    </span>
                  </button>

                  {showManualInput && (
                    <div className="partner-loyalty-manual-box">
                      <div className="partner-loyalty-input-wrapper">
                        <Keyboard size={16} />
                        <input
                          type="text"
                          value={customerQuery}
                          onChange={(e) => setCustomerQuery(e.target.value.toUpperCase())}
                          placeholder="Ex: A8F3C1 ou email du client"
                          autoCapitalize="characters"
                        />
                      </div>

                      <div className="partner-loyalty-manual-btns">
                        <button
                          type="button"
                          className="partner-loyalty-btn-primary"
                          disabled={stampingClient}
                          onClick={() => void handleStampOrRedeem('stamp')}
                        >
                          +1 Tampon
                        </button>
                        <button
                          type="button"
                          className="partner-loyalty-btn-success"
                          disabled={stampingClient}
                          onClick={() => void handleStampOrRedeem('redeem')}
                        >
                          Offrir récompense
                        </button>
                      </div>
                    </div>
                  )}
                </>
              )}
            </div>
          ) : (
            <form onSubmit={(e) => void handleSaveConfig(e)} className="partner-loyalty-config-form">
              {/* Carte Switch Activer */}
              <div className="partner-loyalty-switch-card">
                <div>
                  <h4>Activer la Carte de Fidélité</h4>
                  <p>Affiche votre carte VIP Privilège aux visiteurs sur Tfarhida</p>
                </div>
                <label className="partner-modal-toggle-switch">
                  <input
                    type="checkbox"
                    checked={isActive}
                    onChange={(e) => setIsActive(e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>

              {/* Nombre de tampons requis */}
              <div className="partner-loyalty-field-group">
                <label className="partner-loyalty-field-label">Nombre d&apos;achats avant la récompense :</label>
                <div className="partner-loyalty-presets-grid">
                  {STAMPS_OPTIONS.map((count) => {
                    const isSelected = requiredStamps === count;
                    return (
                      <button
                        key={count}
                        type="button"
                        className={`partner-loyalty-stamp-chip ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => handleSelectStampsCount(count)}
                      >
                        <span className="stamp-title">{count} visites</span>
                        <span className="stamp-sub">{count + 1}ème offert</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Type de récompense */}
              <div className="partner-loyalty-field-group">
                <label className="partner-loyalty-field-label">
                  Récompense débloquée au {requiredStamps + 1}ème passage :
                </label>
                <div className="partner-loyalty-reward-types-grid">
                  {[
                    { key: 'free' as const, label: '100% Gratuit', icon: Gift },
                    { key: 'discount' as const, label: 'Réduction %', icon: Tag },
                    { key: 'gift' as const, label: 'Cadeau', icon: Sparkles },
                  ].map((rt) => {
                    const isSelected = rewardType === rt.key;
                    const IconComp = rt.icon;
                    return (
                      <button
                        key={rt.key}
                        type="button"
                        className={`partner-loyalty-reward-chip ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => {
                          setRewardType(rt.key);
                          if (rt.key === 'free') {
                            setRewardLabel(`${requiredStamps + 1}ème passage offert`);
                          } else if (rt.key === 'discount') {
                            setRewardLabel(
                              `-${rewardDiscountPercent}% sur le ${requiredStamps + 1}ème passage`
                            );
                          } else {
                            setRewardLabel(`Cadeau offert dès ${requiredStamps} visites`);
                          }
                        }}
                      >
                        <IconComp size={16} />
                        <span>{rt.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Pourcentage de réduction si applicable */}
              {rewardType === 'discount' && (
                <div className="partner-loyalty-field-group">
                  <label className="partner-loyalty-field-label">Pourcentage de réduction :</label>
                  <div className="partner-loyalty-discount-presets-grid">
                    {LOYALTY_DISCOUNT_PRESETS.map((pct) => (
                      <button
                        key={pct}
                        type="button"
                        className={`partner-loyalty-pct-chip ${rewardDiscountPercent === pct ? 'is-selected' : ''}`}
                        onClick={() => {
                          setRewardDiscountPercent(pct);
                          setRewardLabel(`-${pct}% sur le ${requiredStamps + 1}ème passage`);
                        }}
                      >
                        -{pct}%
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Libellé de la récompense */}
              <div className="partner-loyalty-field-group">
                <label className="partner-loyalty-field-label">Texte affiché au client :</label>
                <input
                  type="text"
                  className="partner-modal-text-input"
                  value={rewardLabel}
                  onChange={(e) => setRewardLabel(e.target.value)}
                  placeholder="Ex: 6ème passage offert"
                  required={isActive}
                />
              </div>

              {/* Code PIN Caisse */}
              <div className="partner-loyalty-field-group">
                <label className="partner-loyalty-field-label">
                  Code PIN Caisse (Secours sans QR code) :
                </label>
                <input
                  type="password"
                  inputMode="numeric"
                  maxLength={6}
                  className="partner-modal-text-input partner-loyalty-pin-input"
                  value={cashierPin}
                  onChange={(e) => setCashierPin(e.target.value.replace(/\D/g, ''))}
                  placeholder="1234"
                  required
                />
                <span className="partner-loyalty-hint">
                  Code confidentiel à 4 chiffres permettant à vos serveurs de valider un passage.
                </span>
              </div>

              {/* ── APERÇU CARTE VIP PRIVILÈGE LIVE (PARITÉ MOBILE) ── */}
              <div className="partner-loyalty-vip-preview-wrapper">
                <span className="preview-label">Aperçu Réel de votre Carte VIP :</span>
                <div className="partner-loyalty-vip-card">
                  <div className="vip-card-head">
                    <span className="vip-badge">
                      <ShieldCheck size={12} />
                      <span>CARTE PRIVILÈGE VIP</span>
                    </span>
                    <span className="vip-app">Tfarhida</span>
                  </div>

                  <h3 className="vip-venue-name">{activity.name}</h3>

                  <div className="vip-stamps-row">
                    {Array.from({ length: requiredStamps }).map((_, i) => (
                      <div key={i} className={`vip-stamp-circle ${i === 0 ? 'is-stamped' : ''}`}>
                        {i === 0 ? <CheckCircle2 size={16} /> : <span>{i + 1}</span>}
                      </div>
                    ))}
                    <div className="vip-stamp-circle is-reward">
                      <Star size={16} />
                    </div>
                  </div>

                  <div className="vip-card-foot">
                    <span>{rewardLabel || `${requiredStamps + 1}ème passage offert`}</span>
                  </div>
                </div>
              </div>

              {/* Bouton Enregistrer Fixe */}
              <div className="partner-modal-bottom-actions">
                <button
                  type="submit"
                  className="partner-modal-save-btn"
                  disabled={saving}
                >
                  <CheckCircle2 size={18} />
                  <span>{saving ? 'Enregistrement...' : 'Enregistrer la Carte de Fidélité'}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
