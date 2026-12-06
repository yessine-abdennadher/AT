import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Send,
  Sparkles,
  MapPin,
  Music,
  Tag,
  Zap,
  CheckCircle2,
  AlertCircle,
  X,
  Smartphone,
  Flame,
  Wine,
  Coffee,
  Gift,
  Clock,
  Utensils,
  Trophy,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  partnerService,
  type PartnerActivity,
  type PartnerPushQuota,
  type PartnerTier,
} from '../../services/partnerService';

interface Props {
  activities: PartnerActivity[];
  tier: PartnerTier;
  onClose: () => void;
  onSent: () => Promise<void>;
}

interface PushTemplate {
  id: string;
  label: string;
  icon: React.ComponentType<{ size?: number; className?: string }>;
  title: string;
  body: string;
}

const getPushTemplates = (
  type: 'geo_proximity' | 'event' | 'promo',
  venueName: string
): PushTemplate[] => {
  if (type === 'event') {
    return [
      {
        id: 'live_music',
        label: 'Musique Live & DJ',
        icon: Music,
        title: 'Soirée Musique Live ce samedi !',
        body: `Ambiance festive garantie chez ${venueName}. Cocktails, tapas et DJ set. Réservez votre table dès maintenant !`,
      },
      {
        id: 'match_night',
        label: 'Diffusion Match',
        icon: Trophy,
        title: 'Grand Match en direct ce soir !',
        body: `Vivez l'ambiance du match sur écran géant chez ${venueName}. Formules supporters et snacks disponibles.`,
      },
      {
        id: 'afterwork',
        label: 'Afterwork Spécial',
        icon: Wine,
        title: 'Afterwork & Détente dès 18h',
        body: `Décompressez en bonne compagnie chez ${venueName} avec nos planches apéritives et cocktails signatures.`,
      },
    ];
  }

  if (type === 'promo') {
    return [
      {
        id: 'flash_20',
        label: 'Promo Flash -20%',
        icon: Tag,
        title: 'Offre Flash : -20% sur la carte !',
        body: `Profitez de -20% de remise immédiate sur votre commande ce soir chez ${venueName}. Offre limitée !`,
      },
      {
        id: 'duo_offer',
        label: '1 Acheté = 1 Offert',
        icon: Gift,
        title: 'Offre Duo : 1 acheté = 1 offert !',
        body: `Venez à deux chez ${venueName} : pour un plat ou dessert acheté, le 2ème vous est offert ce week-end.`,
      },
      {
        id: 'lunch_deal',
        label: 'Formule Déjeuner',
        icon: Utensils,
        title: 'Formule Express Déjeuner',
        body: `Menu complet entrée + plat du jour à prix doux chez ${venueName}. Idéal pour votre pause midi.`,
      },
    ];
  }

  // Proximité (15 km)
  return [
    {
      id: 'happy_hour',
      label: 'Happy Hour Proximité',
      icon: Zap,
      title: 'Happy Hour ce soir dès 18h !',
      body: `Vous êtes à proximité ? Rejoignez-nous chez ${venueName} et profitez de réductions exclusives sur nos boissons !`,
    },
    {
      id: 'table_ready',
      label: 'Tables Disponibles',
      icon: Coffee,
      title: 'Envie d\'une sortie spontanée ?',
      body: `Des tables sont encore disponibles en terrasse chez ${venueName}. Venez savourer un moment agréable près de chez vous.`,
    },
    {
      id: 'sweet_break',
      label: 'Pause Gourmande',
      icon: Flame,
      title: 'Pause gourmande cet après-midi',
      body: `Cafés d'exception, douceurs artisanales et terrasse accueillante vous attendent chez ${venueName}.`,
    },
  ];
};

export function PartnerPushDialog({ activities, tier, onClose, onSent }: Props) {
  const { t } = useLanguage();
  const [quota, setQuota] = useState<PartnerPushQuota | null>(null);
  const [selectedActivityId, setSelectedActivityId] = useState(activities[0]?._id || '');
  const [campaignType, setCampaignType] = useState<'geo_proximity' | 'event' | 'promo'>(
    tier === 'premium' ? 'event' : 'geo_proximity'
  );
  const [title, setTitle] = useState('');
  const [body, setBody] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  const isPro = tier === 'pro';
  const isPremium = tier === 'premium';
  const isStandard = !isPro && !isPremium;

  useEffect(() => {
    void partnerService
      .pushQuota()
      .then(setQuota)
      .catch((reason: unknown) =>
        setError(reason instanceof Error ? reason.message : 'Erreur de chargement')
      );
  }, []);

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

  const maxAllowed = isPremium ? 10 : isPro ? 2 : 0;
  const usedCount = quota ? quota.usedThisMonth : 0;
  const remaining = quota ? quota.remainingQuota : Math.max(0, maxAllowed - usedCount);
  const canSend = !isStandard && remaining > 0;

  const currentVenue = activities.find((a) => a._id === selectedActivityId) || activities[0];
  const venueName = currentVenue?.name || 'Votre Établissement';
  const templates = getPushTemplates(campaignType, venueName);

  const handleApplyTemplate = (tpl: PushTemplate) => {
    setTitle(tpl.title);
    setBody(tpl.body);
  };

  const handleSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim() || !body.trim()) {
      setError('Veuillez renseigner un titre et un message.');
      return;
    }
    setBusy(true);
    setError('');
    setNotice('');
    try {
      const result = await partnerService.sendPushCampaign({
        title: title.trim(),
        body: body.trim(),
        campaignType,
        activityId: selectedActivityId || null,
      });
      setNotice(
        `Notification diffusée avec succès ! ${result.audienceCount} clients ciblés (${result.deliveredPushCount} pushs mobiles envoyés).`
      );
      setQuota(await partnerService.pushQuota());
      await onSent();
      setTimeout(() => {
        onClose();
      }, 1600);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : 'Échec de l\'envoi');
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="app-modal-overlay" onClick={onClose}>
      <div
        className="partner-editor-dialog partner-push-modal-dialog modal-no-scrollbar"
        role="dialog"
        aria-modal="true"
        aria-labelledby="partner-push-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />

        {/* ── En-tête Mobile ── */}
        <div className="partner-modal-header-standard">
          <div className="partner-modal-header-icon-box">
            <Send size={20} color="#4F46E5" />
          </div>
          <div className="partner-modal-header-text">
            <h2 id="partner-push-title">Diffuser une Notification Push</h2>
            <p>
              {isPremium
                ? 'Campagnes ciblées Soirées & Promos (10 par mois)'
                : isPro
                ? 'Notifications géolocalisées Pro (2 par mois)'
                : 'Fonctionnalité réservée aux formules Pro & Premium'}
            </p>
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

        {/* ── CONTENU DU MODAL ── */}
        <div className="partner-modal-scrollable-body">
          {/* Carte Quota */}
          <div className="partner-push-quota-card">
            <div className="quota-head">
              <div className="quota-tier-badge">
                <Sparkles size={16} />
                <span>{isPremium ? 'Formule Premium' : isPro ? 'Formule Pro' : 'Formule Standard'}</span>
              </div>
              <div className={`quota-pill ${isStandard ? 'is-standard' : remaining > 0 ? 'is-available' : 'is-exhausted'}`}>
                {isStandard ? '0 / 0 push' : `${remaining} / ${maxAllowed} disponibles`}
              </div>
            </div>
            <p className="quota-desc">
              {isPremium
                ? 'Vous disposez de 10 notifications push par mois ciblées sur vos abonnés, clients de la zone (25 km) et centres d\'intérêt.'
                : isPro
                ? 'Vous disposez de 2 notifications push géolocalisées par mois envoyées aux utilisateurs situés dans un rayon de 15 km.'
                : 'Passez au palier Pro (2 pushs/mois) ou Premium (10 pushs/mois) pour alerter les utilisateurs à proximité.'}
            </p>
          </div>

          {error && (
            <div className="partner-modal-alert-error" role="alert">
              <AlertCircle size={16} />
              <span>{error}</span>
            </div>
          )}
          {notice && (
            <div className="partner-modal-alert-success" role="status">
              <CheckCircle2 size={16} />
              <span>{notice}</span>
            </div>
          )}

          {canSend ? (
            <form onSubmit={(e) => void handleSend(e)} className="partner-push-form">
              {/* Sélecteur d'établissement si plusieurs */}
              {activities.length > 1 && (
                <div className="partner-push-field-group">
                  <label className="partner-push-field-label">Établissement lié à la notification :</label>
                  <select
                    className="partner-modal-select"
                    value={selectedActivityId}
                    onChange={(e) => setSelectedActivityId(e.target.value)}
                  >
                    {activities.map((act) => (
                      <option key={act._id} value={act._id}>
                        {act.name} ({act.city})
                      </option>
                    ))}
                  </select>
                </div>
              )}

              {/* Type de campagne */}
              <div className="partner-push-field-group">
                <label className="partner-push-field-label">Type de Campagne :</label>
                <div className="partner-push-type-chips-row">
                  <button
                    type="button"
                    className={`partner-push-type-chip ${campaignType === 'geo_proximity' ? 'is-selected' : ''}`}
                    onClick={() => setCampaignType('geo_proximity')}
                  >
                    <MapPin size={14} />
                    <span>Proximité (15 km)</span>
                  </button>

                  {isPremium && (
                    <>
                      <button
                        type="button"
                        className={`partner-push-type-chip ${campaignType === 'event' ? 'is-selected' : ''}`}
                        onClick={() => setCampaignType('event')}
                      >
                        <Music size={14} />
                        <span>Soirée Spéciale</span>
                      </button>

                      <button
                        type="button"
                        className={`partner-push-type-chip ${campaignType === 'promo' ? 'is-selected' : ''}`}
                        onClick={() => setCampaignType('promo')}
                      >
                        <Tag size={14} />
                        <span>Offre Promo Flash</span>
                      </button>
                    </>
                  )}
                </div>
              </div>

              {/* Inspirations rapides en 1 clic */}
              <div className="partner-push-field-group">
                <div className="partner-push-templates-header">
                  <Sparkles size={13} color="#4F46E5" />
                  <span>Inspirations rapides (1 tap pour pré-remplir)</span>
                </div>
                <div className="partner-push-templates-strip modal-no-scrollbar">
                  {templates.map((tpl) => {
                    const IconComp = tpl.icon;
                    return (
                      <button
                        key={tpl.id}
                        type="button"
                        className="partner-push-template-card"
                        onClick={() => handleApplyTemplate(tpl)}
                      >
                        <IconComp size={14} />
                        <span>{tpl.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Titre */}
              <div className="partner-push-field-group">
                <div className="field-label-with-counter">
                  <label className="partner-push-field-label">Titre de l&apos;alerte :</label>
                  <span className={`counter ${title.length > 40 ? 'is-warning' : ''}`}>
                    {title.length}/50
                  </span>
                </div>
                <input
                  type="text"
                  className="partner-modal-text-input"
                  value={title}
                  maxLength={50}
                  required
                  placeholder="Ex: Soirée Live & Dégustation ce soir dès 19h !"
                  onChange={(e) => setTitle(e.target.value.slice(0, 50))}
                />
              </div>

              {/* Corps */}
              <div className="partner-push-field-group">
                <div className="field-label-with-counter">
                  <label className="partner-push-field-label">Message de l&apos;alerte :</label>
                  <span className={`counter ${body.length > 120 ? 'is-warning' : ''}`}>
                    {body.length}/140
                  </span>
                </div>
                <textarea
                  className="partner-modal-textarea"
                  rows={3}
                  maxLength={140}
                  required
                  value={body}
                  placeholder="Ex: Profitez de 20% de remise sur toute notre carte et vibrez au son de notre groupe en live. Réservation conseillée !"
                  onChange={(e) => setBody(e.target.value.slice(0, 140))}
                />
              </div>

              {/* ── APERÇU RÉEL SMARTPHONE LOCKSCREEN (PARITÉ MOBILE) ── */}
              <div className="partner-push-preview-section">
                <div className="preview-heading">
                  <Smartphone size={14} />
                  <span>Aperçu Réel sur l&apos;Écran Verrouillé</span>
                </div>

                <div className="partner-push-lockscreen-card">
                  <div className="lockscreen-head">
                    <div className="app-brand">
                      <span className="app-icon-box">
                        <Zap size={11} fill="#FFFFFF" color="#FFFFFF" />
                      </span>
                      <span className="app-name">TFARHIDA</span>
                    </div>
                    <span className="push-time">
                      <Clock size={10} />
                      <span>Maintenant</span>
                    </span>
                  </div>

                  <h5 className="push-preview-title">
                    {title.trim() || 'Titre de votre notification push'}
                  </h5>
                  <p className="push-preview-body">
                    {body.trim() || 'Votre message accrocheur s\'affichera instantanément sur l\'écran de verrouillage des utilisateurs ciblés.'}
                  </p>
                </div>
              </div>

              {/* Barre d'action inférieure */}
              <div className="partner-modal-bottom-actions">
                <button
                  type="button"
                  className="partner-modal-cancel-btn"
                  onClick={onClose}
                >
                  {t('partnerDashboard.cancel')}
                </button>
                <button
                  type="submit"
                  className="partner-modal-save-btn is-push"
                  disabled={busy || !title.trim() || !body.trim()}
                >
                  <Send size={16} />
                  <span>{busy ? 'Diffusion en cours...' : 'Diffuser la notification'}</span>
                </button>
              </div>
            </form>
          ) : (
            <div className="partner-push-locked-state">
              <Sparkles size={36} color="#7C3AED" />
              <h4>Débloquez les alertes push instantanées</h4>
              <p>
                Touchez directement des milliers de clients à Sfax et en Tunisie sur leurs téléphones portables pour annoncer vos événements et promotions.
              </p>
            </div>
          )}
        </div>
      </div>
    </div>,
    document.body
  );
}
