import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CheckCircle2,
  Building2,
  Tag,
  Music,
  X,
  Sparkles,
  Gift,
  Layers,
  Calendar,
  Clock,
  Trash2,
} from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import {
  partnerService,
  type PartnerActivity,
  type PartnerActivityInput,
  type PartnerTier,
} from '../../services/partnerService';
import { MAX_PHOTOS_BY_TIER, strip216 } from './activity-editor/constants';
import {
  PartnerActivityEditorTabs,
  type ActivityEditorTab,
} from './activity-editor/PartnerActivityEditorTabs';

export type EditorMode = 'activity' | 'promotion' | 'event';
export type EditorValue =
  | PartnerActivityInput
  | NonNullable<PartnerActivity['promotion']>
  | NonNullable<PartnerActivity['events']>[number];

interface Props {
  mode: EditorMode;
  activity: PartnerActivity | null;
  event?: NonNullable<PartnerActivity['events']>[number] | null;
  partnerTier?: PartnerTier;
  onClose: () => void;
  onSave: (value: EditorValue) => Promise<void>;
}

export function PartnerEditorDialog({
  mode,
  activity,
  event,
  partnerTier = 'standard',
  onClose,
  onSave,
}: Props) {
  const { t } = useLanguage();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState<ActivityEditorTab>('identity');
  const [form, setForm] = useState<Record<string, string | boolean>>({});
  const [photos, setPhotos] = useState<string[]>([]);
  const [amenities, setAmenities] = useState<string[]>(['wifi', 'terrace']);
  const [coordinates, setCoordinates] = useState<{ latitude: number; longitude: number } | null>(null);

  const set = (key: string, value: string | boolean) =>
    setForm((current) => ({ ...current, [key]: value }));

  const maxPhotosAllowed = MAX_PHOTOS_BY_TIER[partnerTier] || 1;

  useEffect(() => {
    setActiveTab('identity');
    if (mode === 'activity') {
      const initialPhotos = Array.isArray(activity?.photos) && activity.photos.length > 0
        ? activity.photos.filter(Boolean)
        : activity?.imageUrl
        ? [activity.imageUrl]
        : [];
      setPhotos(initialPhotos);
      setAmenities(
        Array.isArray(activity?.amenities) && activity.amenities.length > 0
          ? activity.amenities
          : activity
          ? []
          : ['wifi', 'terrace']
      );
      setCoordinates(
        activity?.coordinates &&
          typeof activity.coordinates.latitude === 'number' &&
          typeof activity.coordinates.longitude === 'number'
          ? {
              latitude: activity.coordinates.latitude,
              longitude: activity.coordinates.longitude,
            }
          : null
      );

      setForm({
        name: activity?.name || '',
        category: activity?.category || 'food',
        type: activity?.type || 'restaurant',
        city: activity?.city || 'Sfax',
        address: activity?.address || '',
        mapsUrl: activity?.mapsUrl || '',
        price: activity ? String(activity.price ?? 0) : '25',
        description:
          activity?.description ||
          'Découvrez nos spécialités, cadre convivial et accueil chaleureux.',
        imageUrl: initialPhotos[0] || '',
        district: activity?.district || '',
        priceMin: activity?.priceMin == null ? '' : String(activity.priceMin),
        priceMax: activity?.priceMax == null ? '' : String(activity.priceMax),
        priceUnit: activity?.priceUnit || '',
        parkingAccess: activity?.parkingAccess || '',
        wifiQuality: activity?.wifiQuality || '',
        powerOutlets: activity?.powerOutlets ?? '',
        noiseLevel: activity?.noiseLevel || '',
        familyFriendly: activity?.familyFriendly ?? '',
        kidsArea: activity?.kidsArea ?? '',
        smokeFree: activity?.smokeFree ?? '',
        sportsBroadcast: activity?.sportsBroadcast ?? '',
        liveMusic: activity?.liveMusic ?? '',
        sportTypes: activity?.sportTypes?.join(', ') || '',
        tiktok: activity?.tiktok || '',
        menuImageUrl: activity?.menuImageUrl || '',
        menuUrl: activity?.menuUrl || '',
        phone: strip216(activity?.phone),
        whatsapp: strip216(activity?.whatsapp),
        instagram: activity?.instagram || '',
        openingTime: activity?.openingTime || '09:00',
        closingTime: activity?.closingTime || '23:00',
        openDays:
          activity?.openDays && activity.openDays.length > 0
            ? activity.openDays[0]
            : 'Tous les jours',
        hasAirConditioning: activity ? Boolean(activity.hasAirConditioning) : true,
        hasPowerBackup: Boolean(activity?.hasPowerBackup),
      });
    } else if (mode === 'promotion') {
      setForm({
        isPromo: activity?.promotion?.isPromo ?? true,
        promoType: activity?.promotion?.promoType || 'all',
        discountPercent: String(activity?.promotion?.discountPercent || 20),
        targetItem: activity?.promotion?.targetItem || '',
        promoLabel: activity?.promotion?.promoLabel || '',
        validUntil: activity?.promotion?.validUntil || '',
      });
    } else {
      setForm({
        title: event?.title || '',
        image: event?.image || activity?.imageUrl || '',
        date: event?.date || '',
        time: event?.time || '',
        price: String(event?.price ?? 0),
        description: event?.description || '',
        category: event?.category || 'music',
      });
    }
    setError('');
  }, [mode, activity, event]);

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

  const handleSubmit = async (submitEvent: React.FormEvent<HTMLFormElement>) => {
    submitEvent.preventDefault();
    setBusy(true);
    setError('');
    try {
      let payload: EditorValue;
      if (mode === 'activity') {
        const coverUrl = photos[0] || String(form.imageUrl || '').trim();
        const trimmedName = String(form.name || '').trim();
        const trimmedCity = String(form.city || '').trim();
        const trimmedDesc = String(form.description || '').trim();

        if (!trimmedName || !coverUrl || !trimmedDesc) {
          setActiveTab('identity');
          throw new Error(t('partnerDashboard.requiredFields'));
        }
        if (!trimmedCity) {
          setActiveTab('location');
          throw new Error(t('partnerDashboard.requiredFields'));
        }

        const priceMin = String(form.priceMin).trim() === '' ? null : Number(form.priceMin);
        const priceMax = String(form.priceMax).trim() === '' ? null : Number(form.priceMax);
        if (priceMin != null && priceMax != null && priceMin > priceMax) {
          setActiveTab('identity');
          throw new Error(t('hamlaDiscovery.priceRangeError'));
        }

        payload = {
          name: trimmedName,
          category: String(form.category || 'food'),
          type: String(form.type || 'restaurant') as PartnerActivityInput['type'],
          city: trimmedCity,
          address: String(form.address || '').trim(),
          locationName: String(form.address || trimmedCity).trim(),
          mapsUrl: String(form.mapsUrl || '').trim(),
          coordinates: coordinates || undefined,
          price: Number(form.price) || 0,
          description: trimmedDesc,
          imageUrl: coverUrl,
          photos: photos.length > 0 ? photos : [coverUrl],
          district: String(form.district || '') || null,
          priceMin,
          priceMax,
          priceUnit: (String(form.priceUnit || '') || null) as PartnerActivityInput['priceUnit'],
          parkingAccess: (String(form.parkingAccess || '') || null) as PartnerActivityInput['parkingAccess'],
          wifiQuality: (String(form.wifiQuality || '') || null) as PartnerActivityInput['wifiQuality'],
          powerOutlets: form.powerOutlets === '' ? null : form.powerOutlets === 'true',
          noiseLevel: (String(form.noiseLevel || '') || null) as PartnerActivityInput['noiseLevel'],
          familyFriendly: form.familyFriendly === '' ? null : form.familyFriendly === 'true',
          kidsArea: form.kidsArea === '' ? null : form.kidsArea === 'true',
          smokeFree: form.smokeFree === '' ? null : form.smokeFree === 'true',
          sportsBroadcast: form.sportsBroadcast === '' ? null : form.sportsBroadcast === 'true',
          liveMusic: form.liveMusic === '' ? null : form.liveMusic === 'true',
          sportTypes: String(form.sportTypes || '').split(',').map((v) => v.trim()).filter(Boolean),
          menuImageUrl: String(form.menuImageUrl || '').trim(),
          menuUrl: String(form.menuUrl || '').trim(),
          amenities,
          phone: strip216(String(form.phone || '')),
          whatsapp: strip216(String(form.whatsapp || '')),
          instagram: String(form.instagram || '').trim().replace(/^@/, ''),
          tiktok: String(form.tiktok || '').trim().replace(/^@/, ''),
          openingTime: String(form.openingTime || '09:00'),
          closingTime: String(form.closingTime || '23:00'),
          openDays: [String(form.openDays || 'Tous les jours')],
          hasAirConditioning: Boolean(form.hasAirConditioning),
          hasPowerBackup: Boolean(form.hasPowerBackup),
        } as PartnerActivityInput;
      } else if (mode === 'promotion') {
        payload = {
          isPromo: Boolean(form.isPromo),
          promoType: String(form.promoType) as 'all' | 'item',
          discountPercent: Math.min(100, Math.max(0, Number(form.discountPercent) || 0)),
          targetItem: String(form.targetItem || '').trim(),
          promoLabel: String(form.promoLabel || '').trim(),
          validUntil: String(form.validUntil || '').trim(),
        };
      } else {
        payload = {
          title: String(form.title || '').trim(),
          image: String(form.image || '').trim(),
          date: String(form.date || '').trim(),
          time: String(form.time || '').trim(),
          price: Number(form.price) || 0,
          description: String(form.description || '').trim(),
          category: String(form.category || 'music'),
        };
        if (!payload.title) throw new Error(t('partnerDashboard.eventTitleRequired'));
      }
      await onSave(payload);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError'));
    } finally {
      setBusy(false);
    }
  };

  const uploadSingleImage = async (file?: File): Promise<string | null> => {
    if (!file) return null;
    setBusy(true);
    setError('');
    try {
      return await partnerService.uploadImage(file, {
        invalidType: t('partnerDashboard.invalidImageType'),
        tooLarge: t('partnerDashboard.imageTooLarge'),
        readFailed: t('partnerDashboard.imageReadFailed'),
        invalidImage: t('partnerDashboard.invalidImage'),
      });
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : t('partnerDashboard.uploadError'));
      return null;
    } finally {
      setBusy(false);
    }
  };

  const handleUploadGalleryPhoto = async (file?: File) => {
    if (photos.length >= maxPhotosAllowed) return;
    const url = await uploadSingleImage(file);
    if (!url) return;
    setPhotos((prev) => {
      const next = [...prev, url].slice(0, maxPhotosAllowed);
      set('imageUrl', next[0] || '');
      return next;
    });
  };

  const handleUploadMenuPhoto = async (file?: File) => {
    const url = await uploadSingleImage(file);
    if (url) set('menuImageUrl', url);
  };

  const handleImage = async (key: string, file?: File) => {
    const url = await uploadSingleImage(file);
    if (url) set(key, url);
  };

  const input = (key: string, label: string, type = 'text', required = false) => (
    <label className="partner-field" key={key}>
      <span>{label}</span>
      {key === 'description' ? (
        <textarea
          rows={4}
          value={String(form[key] ?? '')}
          required={required}
          onChange={(e) => set(key, e.target.value)}
        />
      ) : (
        <input
          type={type}
          value={String(form[key] ?? '')}
          required={required}
          onChange={(e) => set(key, e.target.value)}
        />
      )}
    </label>
  );

  const select = (key: string, label: string, options: Array<[string, string]>) => (
    <label className="partner-field" key={key}>
      <span>{label}</span>
      <select value={String(form[key] ?? '')} onChange={(e) => set(key, e.target.value)}>
        {options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  );

  const dialogTitle =
    mode === 'activity'
      ? activity
        ? "Modifier l'établissement"
        : 'Ajouter un établissement'
      : mode === 'event' && event
      ? t('partnerDashboard.eventEditTitle')
      : t(`partnerDashboard.${mode}Title`);

  const dialogSubtitle =
    mode === 'activity'
      ? activity
        ? `${activity.name} · Pack ${partnerTier.toUpperCase()}`
        : 'Complétez les 3 étapes simples pour publier votre lieu'
      : t('partnerDashboard.dialogEyebrow');

  return createPortal(
    <div className="app-modal-overlay" onClick={onClose}>
      <div
        className="partner-editor-dialog modal-no-scrollbar"
        data-partner-tier={partnerTier}
        role="dialog"
        aria-modal="true"
        aria-labelledby="partner-editor-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="modal-sheet-handle" aria-hidden="true" />
        <form onSubmit={handleSubmit} noValidate>
          <header className="partner-modal-header-standard">
            <div className="partner-modal-header-left">
              <div className="partner-modal-header-icon-box">
                {mode === 'activity' ? (
                  <Building2 size={22} color="#4F46E5" />
                ) : mode === 'promotion' ? (
                  <Tag size={22} color="#4F46E5" />
                ) : (
                  <Music size={22} color="#4F46E5" />
                )}
              </div>
              <div className="partner-modal-header-text">
                <h2 id="partner-editor-title">{dialogTitle}</h2>
                <p>{dialogSubtitle}</p>
              </div>
            </div>
            <button
              type="button"
              className="partner-modal-close-btn"
              aria-label={t('partnerDashboard.close')}
              onClick={onClose}
            >
              <X size={18} />
            </button>
          </header>

          {mode === 'activity' && (
            <PartnerActivityEditorTabs
              activeTab={activeTab}
              onTabChange={setActiveTab}
              form={form}
              photos={photos}
              amenities={amenities}
              coordinates={coordinates}
              partnerTier={partnerTier}
              busy={busy}
              onSetField={set}
              onSetCategory={(catKey, defaultType) => {
                set('category', catKey);
                set('type', defaultType);
              }}
              onUploadPhoto={handleUploadGalleryPhoto}
              onUploadMenuPhoto={handleUploadMenuPhoto}
              onRemovePhoto={(idx) =>
                setPhotos((prev) => {
                  const next = prev.filter((_, i) => i !== idx);
                  set('imageUrl', next[0] || '');
                  return next;
                })
              }
              onSetMainPhoto={(idx) =>
                setPhotos((prev) => {
                  if (idx === 0) return prev;
                  const next = [prev[idx], ...prev.filter((_, i) => i !== idx)];
                  set('imageUrl', next[0] || '');
                  return next;
                })
              }
              onToggleAmenity={(key) =>
                setAmenities((prev) =>
                  prev.includes(key) ? prev.filter((item) => item !== key) : [...prev, key]
                )
              }
              onSetCoordinates={setCoordinates}
              t={t}
            />
          )}

          {mode === 'promotion' && (
            <div className="partner-promo-editor-content">
              {/* Scope & Discount */}
              <div className="partner-push-field-group">
                <label className="partner-push-field-label">Portée de la réduction :</label>
                <div className="partner-push-type-chips-row">
                  <button
                    type="button"
                    className={`partner-push-type-chip ${String(form.promoType) !== 'item' ? 'is-selected' : ''}`}
                    onClick={() => set('promoType', 'all')}
                  >
                    <span>{t('partnerDashboard.allBill')}</span>
                  </button>
                  <button
                    type="button"
                    className={`partner-push-type-chip ${String(form.promoType) === 'item' ? 'is-selected' : ''}`}
                    onClick={() => set('promoType', 'item')}
                  >
                    <span>{t('partnerDashboard.oneItem')}</span>
                  </button>
                </div>
              </div>

              {String(form.promoType) === 'item' && (
                <div className="partner-push-field-group">
                  <label className="partner-push-field-label">{t('partnerDashboard.targetItem')} :</label>
                  <input
                    type="text"
                    className="partner-modal-text-input"
                    value={String(form.targetItem || '')}
                    placeholder="Ex: Pizza Fruits de Mer, Burger Signature..."
                    onChange={(e) => set('targetItem', e.target.value)}
                  />
                </div>
              )}

              {/* Raccourcis de remise % */}
              <div className="partner-push-field-group">
                <label className="partner-push-field-label">Pourcentage de réduction (%) :</label>
                <div className="partner-loyalty-discount-presets-grid">
                  {['10', '15', '20', '25', '30', '50'].map((pct) => (
                    <button
                      key={pct}
                      type="button"
                      className={`partner-loyalty-pct-chip ${String(form.discountPercent) === pct ? 'is-selected' : ''}`}
                      onClick={() => {
                        set('discountPercent', pct);
                        if (!form.promoLabel || String(form.promoLabel).includes('%')) {
                          set(
                            'promoLabel',
                            String(form.promoType) === 'item' && form.targetItem
                              ? `-${pct}% sur ${form.targetItem}`
                              : `-${pct}% sur l'addition`
                          );
                        }
                      }}
                    >
                      -{pct}%
                    </button>
                  ))}
                </div>
              </div>

              {/* Libellé & Validité */}
              <div className="partner-push-field-group">
                <label className="partner-push-field-label">{t('partnerDashboard.promoLabel')} :</label>
                <input
                  type="text"
                  className="partner-modal-text-input"
                  value={String(form.promoLabel || '')}
                  placeholder="Ex: Happy Hour Soirée : -20% sur les boissons"
                  onChange={(e) => set('promoLabel', e.target.value)}
                  required
                />
              </div>

              <div className="partner-push-field-group">
                <label className="partner-push-field-label">{t('partnerDashboard.validUntil')} :</label>
                <div className="partner-promo-validity-chips modal-no-scrollbar">
                  {[
                    'Ce week-end uniquement',
                    'Cette semaine',
                    'Jusqu’à la fin du mois',
                    'Offre permanente',
                  ].map((v) => (
                    <button
                      key={v}
                      type="button"
                      className={`partner-promo-mini-chip ${String(form.validUntil) === v ? 'is-selected' : ''}`}
                      onClick={() => set('validUntil', v)}
                    >
                      {v}
                    </button>
                  ))}
                </div>
                <input
                  type="text"
                  className="partner-modal-text-input"
                  style={{ marginTop: 8 }}
                  value={String(form.validUntil || '')}
                  placeholder="Ou date/période libre (ex: 2026-12-31)"
                  onChange={(e) => set('validUntil', e.target.value)}
                />
              </div>

              {/* Aperçu Bannière Promo Flash */}
              <div className="partner-push-preview-section">
                <span className="preview-heading">Aperçu Réel du Bon Plan :</span>
                <div className="partner-venue-promo-row is-preview-box">
                  <div className="partner-venue-promo-main">
                    <span className="partner-venue-promo-pill">
                      <Tag size={13} />
                      <span>{String(form.promoLabel) || `-${form.discountPercent || 20}%`}</span>
                    </span>
                    <span className="partner-venue-promo-sub">
                      {String(form.validUntil) || 'Offre active'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Switch Activation */}
              <div className="partner-loyalty-switch-card">
                <div>
                  <h4>{t('partnerDashboard.promoActive')}</h4>
                  <p>Affiche immédiatement le bandeau promotionnel doré sur votre fiche</p>
                </div>
                <label className="partner-modal-toggle-switch">
                  <input
                    type="checkbox"
                    checked={Boolean(form.isPromo)}
                    onChange={(e) => set('isPromo', e.target.checked)}
                  />
                  <span className="slider" />
                </label>
              </div>
            </div>
          )}

          {mode === 'event' && (
            <div className="partner-event-editor-content">
              {/* Catégories de soirée */}
              <div className="partner-push-field-group">
                <label className="partner-push-field-label">Ambiance de la soirée :</label>
                <div className="partner-promo-validity-chips modal-no-scrollbar">
                  {[
                    { key: 'music', label: 'Musique Live' },
                    { key: 'dj', label: 'DJ Set' },
                    { key: 'karaoke', label: 'Karaoké' },
                    { key: 'theme', label: 'Soirée à Thème' },
                    { key: 'match', label: 'Diffusion Match' },
                    { key: 'afterwork', label: 'Afterwork' },
                  ].map((cat) => (
                    <button
                      key={cat.key}
                      type="button"
                      className={`partner-promo-mini-chip ${String(form.category || 'music') === cat.key ? 'is-selected' : ''}`}
                      onClick={() => set('category', cat.key)}
                    >
                      {cat.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="partner-form-grid">
                {input('title', t('partnerDashboard.eventName'), 'text', true)}
                {input('date', t('partnerDashboard.eventDate'))}
                {input('time', t('partnerDashboard.eventTime'), 'time')}
                {input('price', t('partnerDashboard.eventPrice'), 'number')}
              </div>

              {/* Raccourcis Date et Heure */}
              <div className="partner-push-field-group">
                <label className="partner-push-field-label">Date rapide :</label>
                <div className="partner-promo-validity-chips modal-no-scrollbar">
                  {['Ce soir', 'Demain soir', 'Ce vendredi', 'Ce samedi', 'Dimanche'].map((d) => (
                    <button
                      key={d}
                      type="button"
                      className={`partner-promo-mini-chip ${String(form.date) === d ? 'is-selected' : ''}`}
                      onClick={() => set('date', d)}
                    >
                      {d}
                    </button>
                  ))}
                </div>
              </div>

              <div className="partner-push-field-group">
                <label className="partner-push-field-label">Description & Artistes :</label>
                <textarea
                  className="partner-modal-textarea"
                  rows={2}
                  value={String(form.description || '')}
                  placeholder="Ex: Soirée Acoustique avec le groupe XYZ, tapas & ambiance feutrée."
                  onChange={(e) => set('description', e.target.value)}
                />
              </div>

              <label className="partner-field">
                <span>{t('partnerDashboard.eventPhoto')}</span>
                <input
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={(e) => void handleImage('image', e.target.files?.[0])}
                />
                {Boolean(form.image) && (
                  <img
                    className="partner-image-preview"
                    src={String(form.image)}
                    alt={t('partnerDashboard.photoPreview')}
                  />
                )}
              </label>

              {/* Aperçu Réel Carte Événement */}
              <div className="partner-push-preview-section">
                <span className="preview-heading">Aperçu Réel de l&apos;Événement :</span>
                <div className="partner-card-event is-preview-box">
                  <Calendar size={15} color="#7C3AED" />
                  <span className="partner-event-title">
                    {String(form.title) || 'Titre de la soirée'}
                    {form.date ? ` · ${form.date}` : ''}
                    {form.time ? ` à ${form.time}` : ''}
                  </span>
                  <span className="partner-event-badge-price">
                    {Number(form.price) > 0 ? `${form.price} DT` : 'Entrée Libre'}
                  </span>
                </div>
              </div>
            </div>
          )}

          {mode === 'event' && event?._id && (
            <button
              type="button"
              className="partner-danger-button partner-event-delete"
              disabled={busy}
              onClick={async () => {
                if (!window.confirm(t('partnerDashboard.confirmDeleteEvent'))) return;
                setBusy(true);
                setError('');
                try {
                  await onSave({ ...event, _delete: true } as EditorValue);
                } catch (reason) {
                  setError(reason instanceof Error ? reason.message : t('partnerDashboard.saveError'));
                } finally {
                  setBusy(false);
                }
              }}
            >
              <Trash2 size={15} />
              <span>{t('partnerDashboard.deleteEvent')}</span>
            </button>
          )}

          {error && (
            <p className="partner-form-error" role="alert">
              {error}
            </p>
          )}

          <footer className="partner-dialog-actions">
            <button type="button" className="partner-secondary-button" onClick={onClose}>
              {t('partnerDashboard.cancel')}
            </button>
            <button type="submit" className="partner-primary-button partner-save-cta" disabled={busy}>
              <CheckCircle2 size={16} />
              <span>
                {busy
                  ? t('partnerDashboard.saving')
                  : mode === 'activity'
                  ? activity
                    ? 'Enregistrer'
                    : "Créer l'établissement"
                  : t('partnerDashboard.save')}
              </span>
            </button>
          </footer>
        </form>
      </div>
    </div>,
    document.body
  );
}
