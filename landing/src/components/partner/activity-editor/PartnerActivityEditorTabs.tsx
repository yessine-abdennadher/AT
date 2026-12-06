import { useMemo, useState } from 'react';
import {
  Accessibility,
  Camera,
  Car,
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Coffee,
  CreditCard,
  Dumbbell,
  Flame,
  Gamepad2,
  Images,
  Laptop,
  Leaf,
  Link2,
  LocateFixed,
  Lock,
  MapPin,
  MessageCircle,
  Music,
  Navigation,
  Palette,
  PawPrint,
  Phone,
  Search,
  Share2,
  ShieldCheck,
  SlidersHorizontal,
  Snowflake,
  Sparkles,
  Star,
  Sun,
  Tv,
  Users,
  Utensils,
  Wifi,
  X,
  Zap,
} from 'lucide-react';
import type { PartnerTier } from '../../../services/partnerService';
import {
  MAX_PHOTOS_BY_TIER,
  OPEN_DAYS_OPTIONS,
  PARTNER_AMENITIES,
  PARTNER_CATEGORIES,
  TUNISIAN_CITIES,
  sanitizeLocalPhone,
} from './constants';

export type ActivityEditorTab = 'identity' | 'location' | 'hours';

interface Props {
  activeTab: ActivityEditorTab;
  onTabChange: (tab: ActivityEditorTab) => void;
  form: Record<string, string | boolean>;
  photos: string[];
  amenities: string[];
  coordinates: { latitude: number; longitude: number } | null;
  partnerTier: PartnerTier;
  busy: boolean;
  onSetField: (key: string, value: string | boolean) => void;
  onSetCategory: (categoryKey: string, defaultType: string) => void;
  onUploadPhoto: (file?: File) => Promise<void>;
  onUploadMenuPhoto: (file?: File) => Promise<void>;
  onRemovePhoto: (index: number) => void;
  onSetMainPhoto: (index: number) => void;
  onToggleAmenity: (key: string) => void;
  onSetCoordinates: (coords: { latitude: number; longitude: number } | null) => void;
  t: (key: string) => string;
}

const CATEGORY_ICONS: Record<string, typeof Utensils> = {
  food: Utensils,
  relax: Coffee,
  fun: Gamepad2,
  sport: Dumbbell,
  outdoor: Leaf,
  creative: Palette,
  music: Music,
};

const AMENITY_ICONS: Record<string, typeof Wifi> = {
  wifi: Wifi,
  terrace: Sun,
  parking: Car,
  card_payment: CreditCard,
  sports_broadcast: Tv,
  coworking: Laptop,
  kids_friendly: Users,
  chicha: Flame,
  accessible: Accessibility,
  pets_friendly: PawPrint,
};

export function PartnerActivityEditorTabs({
  activeTab,
  onTabChange,
  form,
  photos,
  amenities,
  coordinates,
  partnerTier,
  busy,
  onSetField,
  onSetCategory,
  onUploadPhoto,
  onUploadMenuPhoto,
  onRemovePhoto,
  onSetMainPhoto,
  onToggleAmenity,
  onSetCoordinates,
  t,
}: Props) {
  const [cityPickerOpen, setCityPickerOpen] = useState(false);
  const [citySearch, setCitySearch] = useState('');
  const [showManualMaps, setShowManualMaps] = useState(Boolean(form.mapsUrl && !coordinates));
  const [showAdvancedComfort, setShowAdvancedComfort] = useState(false);
  const [detectingGps, setDetectingGps] = useState(false);
  const [gpsError, setGpsError] = useState('');

  const maxPhotosAllowed = MAX_PHOTOS_BY_TIER[partnerTier] || 1;
  const isAtQuota = photos.length >= maxPhotosAllowed;

  const filteredCities = useMemo(() => {
    const q = citySearch.trim().toLowerCase();
    if (!q) return TUNISIAN_CITIES;
    return TUNISIAN_CITIES.filter((c) => c.toLowerCase().includes(q));
  }, [citySearch]);

  const handleDetectGps = () => {
    if (!navigator.geolocation) {
      setGpsError('La géolocalisation n’est pas supportée par votre navigateur.');
      return;
    }
    setGpsError('');
    setDetectingGps(true);
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        onSetCoordinates({ latitude, longitude });
        if (!String(form.mapsUrl || '').trim()) {
          onSetField('mapsUrl', `https://www.google.com/maps?q=${latitude},${longitude}`);
        }
        setDetectingGps(false);
      },
      () => {
        setGpsError('Impossible de récupérer votre position GPS. Vérifiez les permissions.');
        setDetectingGps(false);
      },
      { enableHighAccuracy: true, timeout: 10000 }
    );
  };

  const phoneVal = String(form.phone || '');
  const whatsappVal = String(form.whatsapp || '');
  const openDaysVal = String(form.openDays || 'Tous les jours');

  const tabs: Array<{ key: ActivityEditorTab; label: string; shortLabel: string; Icon: typeof Images }> = [
    { key: 'identity', label: '1. Identité', shortLabel: '1. Identité', Icon: Images },
    { key: 'location', label: '2. GPS & Contact', shortLabel: '2. Contact', Icon: MapPin },
    { key: 'hours', label: '3. Horaires & Confort', shortLabel: '3. Confort', Icon: SlidersHorizontal },
  ];

  return (
    <div className="partner-modal-tabs-shell">
      {/* Barre de navigation en 3 étapes (parité mobile) */}
      <div className="partner-section-tabs" role="tablist" aria-label="Étapes du formulaire">
        {tabs.map(({ key, label, shortLabel, Icon }) => {
          const isActive = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              role="tab"
              aria-selected={isActive}
              className={`partner-section-tab ${isActive ? 'is-active' : ''}`}
              onClick={() => onTabChange(key)}
            >
              <Icon size={17} />
              <span className="partner-tab-label-full">{label}</span>
              <span className="partner-tab-label-short">{shortLabel}</span>
            </button>
          );
        })}
      </div>

      {/* ── ONGLET 1 : IDENTITÉ & GALERIE PHOTOS ── */}
      {activeTab === 'identity' && (
        <div className="partner-tab-panel">
          <label className="partner-mobile-field">
            <span className="partner-mobile-label">
              Nom de l&apos;établissement : <strong className="partner-req">*</strong>
            </span>
            <input
              type="text"
              required
              placeholder="Ex: Restaurant Le Phare, Salon de thé El Hana..."
              value={String(form.name ?? '')}
              onChange={(e) => onSetField('name', e.target.value)}
            />
          </label>

          <div className="partner-mobile-field">
            <span className="partner-mobile-label">Type &amp; Catégorie :</span>
            <div className="partner-chips-scroll no-scrollbar">
              {PARTNER_CATEGORIES.map((c) => {
                const isSelected = String(form.category || 'food') === c.key;
                const CatIcon = CATEGORY_ICONS[c.key] || Utensils;
                return (
                  <button
                    key={c.key}
                    type="button"
                    className={`partner-category-chip ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => onSetCategory(c.key, c.defaultType)}
                  >
                    <CatIcon size={15} />
                    <span>{c.label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="partner-mobile-row-3">
            <label className="partner-mobile-field">
              <span className="partner-mobile-label">Ticket moyen (DT) :</span>
              <input
                type="number"
                min="0"
                placeholder="Ex: 25"
                value={String(form.price ?? '')}
                onChange={(e) => onSetField('price', e.target.value)}
              />
            </label>
            <label className="partner-mobile-field">
              <span className="partner-mobile-label">{t('hamlaDiscovery.priceMin')} :</span>
              <input
                type="number"
                min="0"
                placeholder="Min"
                value={String(form.priceMin ?? '')}
                onChange={(e) => onSetField('priceMin', e.target.value)}
              />
            </label>
            <label className="partner-mobile-field">
              <span className="partner-mobile-label">{t('hamlaDiscovery.priceMax')} :</span>
              <input
                type="number"
                min="0"
                placeholder="Max"
                value={String(form.priceMax ?? '')}
                onChange={(e) => onSetField('priceMax', e.target.value)}
              />
            </label>
          </div>

          {/* Galerie Multi-Photos */}
          <div className="partner-gallery-block">
            <div className="partner-gallery-header">
              <div>
                <span className="partner-mobile-label" style={{ marginBottom: 2 }}>
                  Photos de l&apos;établissement ({photos.length}/{maxPhotosAllowed}) : <strong className="partner-req">*</strong>
                </span>
                <p className="partner-gallery-hint">
                  {partnerTier === 'standard'
                    ? 'Pack Standard : 1 photo de couverture incluse'
                    : partnerTier === 'pro'
                    ? 'Pack PRO : jusqu’à 5 photos d’ambiance'
                    : 'Pack PREMIUM : jusqu’à 10 photos haute qualité'}
                </p>
              </div>
              <span className={`partner-tier-pill is-${partnerTier}`}>
                {partnerTier.toUpperCase()}
              </span>
            </div>

            {photos.length > 0 && (
              <div className="partner-photos-strip no-scrollbar">
                {photos.map((uri, idx) => (
                  <div key={`${uri}-${idx}`} className={`partner-photo-thumb ${idx === 0 ? 'is-main' : ''}`}>
                    <img src={uri} alt={`Photo ${idx + 1}`} />
                    {idx === 0 ? (
                      <span className="partner-main-photo-badge">Principale</span>
                    ) : (
                      <button
                        type="button"
                        className="partner-promote-photo-btn"
                        title="Définir comme principale"
                        onClick={() => onSetMainPhoto(idx)}
                      >
                        <Star size={12} />
                      </button>
                    )}
                    <button
                      type="button"
                      className="partner-remove-photo-btn"
                      aria-label="Supprimer la photo"
                      onClick={() => onRemovePhoto(idx)}
                    >
                      <X size={13} />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <label className={`partner-upload-dropbtn ${isAtQuota ? 'is-quota' : ''}`}>
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy || isAtQuota}
                onChange={(e) => {
                  void onUploadPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              {isAtQuota ? <Lock size={17} /> : <Camera size={17} />}
              <span>
                {photos.length === 0
                  ? 'Choisir la photo de couverture'
                  : !isAtQuota
                  ? `Ajouter une autre photo (${photos.length}/${maxPhotosAllowed})`
                  : partnerTier === 'standard'
                  ? 'Limite atteinte (Pack Standard : 1 photo)'
                  : partnerTier === 'pro'
                  ? 'Limite atteinte (Pack PRO : 5 photos)'
                  : 'Maximum de 10 photos atteint'}
              </span>
            </label>
          </div>

          <label className="partner-mobile-field">
            <span className="partner-mobile-label">
              Description &amp; Ambiance : <strong className="partner-req">*</strong>
            </span>
            <textarea
              rows={3}
              required
              placeholder="Décrivez l'ambiance, les spécialités, l'accueil, les terrasses..."
              value={String(form.description ?? '')}
              onChange={(e) => onSetField('description', e.target.value)}
            />
          </label>

          {/* Menu Photo optionnel */}
          <div className="partner-menu-upload-row">
            <label className="partner-menu-upload-btn">
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                disabled={busy}
                onChange={(e) => {
                  void onUploadMenuPhoto(e.target.files?.[0]);
                  e.target.value = '';
                }}
              />
              <Camera size={15} />
              <span>{form.menuImageUrl ? 'Changer la photo du menu' : 'Ajouter une photo du menu (optionnel)'}</span>
            </label>
            {Boolean(form.menuImageUrl) && (
              <img className="partner-menu-mini-preview" src={String(form.menuImageUrl)} alt="Aperçu menu" />
            )}
          </div>
        </div>
      )}

      {/* ── ONGLET 2 : LOCALISATION GPS & CONTACT ── */}
      {activeTab === 'location' && (
        <div className="partner-tab-panel">
          {/* Carte GPS 1-Clic */}
          <div className={`partner-gps-card ${coordinates ? 'has-coords' : ''}`}>
            <div className="partner-gps-header">
              <div className={`partner-gps-icon ${coordinates ? 'has-coords' : ''}`}>
                {coordinates ? <Check size={17} /> : <Navigation size={17} />}
              </div>
              <div>
                <h4>{coordinates ? 'Position GPS enregistrée' : 'Localisation GPS précise'}</h4>
                <p>
                  {coordinates
                    ? `Lat: ${coordinates.latitude.toFixed(4)}, Long: ${coordinates.longitude.toFixed(4)}`
                    : 'Vous êtes sur place ? Remplissez votre position en 1 seconde.'}
                </p>
              </div>
            </div>

            <button
              type="button"
              className={`partner-gps-btn ${coordinates ? 'has-coords' : ''}`}
              disabled={detectingGps}
              onClick={handleDetectGps}
            >
              <LocateFixed size={16} />
              <span>
                {detectingGps
                  ? 'Détection GPS en cours...'
                  : coordinates
                  ? 'Actualiser ma position sur place'
                  : 'Capturer ma position GPS sur place'}
              </span>
            </button>

            {gpsError && <p className="partner-gps-error">{gpsError}</p>}

            <button
              type="button"
              className="partner-manual-maps-toggle"
              onClick={() => setShowManualMaps((prev) => !prev)}
            >
              <span>
                {showManualMaps
                  ? 'Masquer le lien Google Maps'
                  : 'Vous n’êtes pas sur place ? Saisir un lien Google Maps'}
              </span>
              {showManualMaps ? <ChevronUp size={14} /> : <ChevronDown size={14} />}
            </button>

            {showManualMaps && (
              <div className="partner-icon-input">
                <Link2 size={15} />
                <input
                  type="url"
                  placeholder="https://maps.app.goo.gl/..."
                  value={String(form.mapsUrl ?? '')}
                  onChange={(e) => onSetField('mapsUrl', e.target.value)}
                />
              </div>
            )}
          </div>

          {/* Gouvernorat / Ville */}
          <div className="partner-mobile-field">
            <span className="partner-mobile-label">
              Gouvernorat / Ville : <strong className="partner-req">*</strong>
            </span>
            <button
              type="button"
              className={`partner-city-selector-btn ${cityPickerOpen ? 'is-open' : ''}`}
              onClick={() => setCityPickerOpen((prev) => !prev)}
            >
              <span className="partner-city-selector-left">
                <MapPin size={16} />
                <span>{String(form.city || 'Sfax')}</span>
              </span>
              {cityPickerOpen ? <ChevronUp size={16} /> : <ChevronDown size={16} />}
            </button>

            {cityPickerOpen && (
              <div className="partner-city-dropdown">
                <div className="partner-city-search">
                  <Search size={14} />
                  <input
                    type="text"
                    placeholder="Rechercher parmi les 24 gouvernorats..."
                    value={citySearch}
                    onChange={(e) => setCitySearch(e.target.value)}
                  />
                  {citySearch && (
                    <button type="button" onClick={() => setCitySearch('')} aria-label="Effacer">
                      <X size={14} />
                    </button>
                  )}
                </div>
                <div className="partner-cities-grid no-scrollbar">
                  {filteredCities.map((city) => {
                    const isSelected = String(form.city || 'Sfax') === city;
                    return (
                      <button
                        key={city}
                        type="button"
                        className={`partner-city-chip ${isSelected ? 'is-selected' : ''}`}
                        onClick={() => {
                          onSetField('city', city);
                          setCityPickerOpen(false);
                          setCitySearch('');
                        }}
                      >
                        <span>{city}</span>
                        {isSelected && <Check size={13} />}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          {/* Adresse précise & Quartier */}
          <div className="partner-mobile-row-2">
            <label className="partner-mobile-field">
              <span className="partner-mobile-label">Adresse précise &amp; Quartier :</span>
              <input
                type="text"
                placeholder="Ex: Route de Gremda km 2.5, Ennasr 2..."
                value={String(form.address ?? '')}
                onChange={(e) => onSetField('address', e.target.value)}
              />
            </label>
            <label className="partner-mobile-field">
              <span className="partner-mobile-label">{t('hamlaDiscovery.district')} :</span>
              <select
                value={String(form.district ?? '')}
                onChange={(e) => onSetField('district', e.target.value)}
              >
                <option value="">{t('hamlaDiscovery.unknown')}</option>
                {[
                  'route-aeroport',
                  'route-tunis',
                  'route-gremda',
                  'route-ain',
                  'centre-bab-bhar',
                  'sakiet-ezzit',
                  'sakiet-eddaier',
                  'chott-thyna',
                  'kerkennah',
                ].map((slug) => (
                  <option key={slug} value={slug}>
                    {t(`hamlaDiscovery.districts.${slug}`)}
                  </option>
                ))}
              </select>
            </label>
          </div>

          {/* Téléphone & WhatsApp (+216) */}
          <div className="partner-mobile-row-2">
            <div className="partner-mobile-field">
              <span className="partner-mobile-label">Téléphone direct :</span>
              <div className="partner-phone-box">
                <span className="partner-phone-prefix">
                  <Phone size={12} />
                  <span>+216</span>
                </span>
                <input
                  type="tel"
                  maxLength={12}
                  placeholder="74 123 456"
                  value={phoneVal}
                  onChange={(e) => onSetField('phone', sanitizeLocalPhone(e.target.value))}
                />
              </div>
            </div>

            <div className="partner-mobile-field">
              <div className="partner-whatsapp-label-row">
                <span className="partner-mobile-label" style={{ marginBottom: 0 }}>WhatsApp :</span>
                {phoneVal.length >= 8 && whatsappVal !== phoneVal && (
                  <button
                    type="button"
                    className="partner-copy-phone-btn"
                    onClick={() => onSetField('whatsapp', phoneVal)}
                  >
                    Identique
                  </button>
                )}
              </div>
              <div className="partner-phone-box">
                <span className="partner-phone-prefix is-whatsapp">
                  <MessageCircle size={12} />
                  <span>+216</span>
                </span>
                <input
                  type="tel"
                  maxLength={12}
                  placeholder="98 123 456"
                  value={whatsappVal}
                  onChange={(e) => onSetField('whatsapp', sanitizeLocalPhone(e.target.value))}
                />
              </div>
            </div>
          </div>

          {/* Réseaux Sociaux & Lien Menu */}
          <div className="partner-social-heading">
            <Share2 size={14} />
            <span>Réseaux Sociaux &amp; Menu (Cliquables sur votre fiche) :</span>
          </div>
          <div className="partner-mobile-row-2">
            <label className="partner-mobile-field">
              <div className="partner-icon-input">
                <span className="partner-social-prefix">@</span>
                <input
                  type="text"
                  placeholder="instagram_compte"
                  value={String(form.instagram ?? '')}
                  onChange={(e) => onSetField('instagram', e.target.value)}
                />
              </div>
            </label>
            <label className="partner-mobile-field">
              <div className="partner-icon-input">
                <span className="partner-social-prefix">tiktok</span>
                <input
                  type="text"
                  placeholder="@tiktok_compte"
                  value={String(form.tiktok ?? '')}
                  onChange={(e) => onSetField('tiktok', e.target.value)}
                />
              </div>
            </label>
          </div>
        </div>
      )}

      {/* ── ONGLET 3 : HORAIRES & CONFORT ── */}
      {activeTab === 'hours' && (
        <div className="partner-tab-panel">
          {/* Bloc 1 : Horaires & Jours d'ouverture */}
          <section className="partner-comfort-card">
            <header className="partner-comfort-card-header">
              <div className="partner-comfort-icon is-indigo">
                <Clock size={18} />
              </div>
              <div>
                <h4>Horaires &amp; Jours d&apos;ouverture</h4>
                <p>Indiquez quand les visiteurs peuvent venir</p>
              </div>
            </header>

            <div className="partner-mobile-row-2">
              <label className="partner-mobile-field">
                <span className="partner-mobile-label">Ouverture :</span>
                <input
                  type="time"
                  value={String(form.openingTime || '09:00')}
                  onChange={(e) => onSetField('openingTime', e.target.value)}
                />
              </label>
              <label className="partner-mobile-field">
                <span className="partner-mobile-label">Fermeture :</span>
                <input
                  type="time"
                  value={String(form.closingTime || '23:00')}
                  onChange={(e) => onSetField('closingTime', e.target.value)}
                />
              </label>
            </div>

            <div className="partner-mobile-field" style={{ marginTop: 10 }}>
              <span className="partner-mobile-label">Jours d&apos;ouverture :</span>
              <div className="partner-days-chips">
                {OPEN_DAYS_OPTIONS.map((days) => {
                  const isSelected = openDaysVal === days;
                  return (
                    <button
                      key={days}
                      type="button"
                      className={`partner-day-chip ${isSelected ? 'is-selected' : ''}`}
                      onClick={() => onSetField('openDays', days)}
                    >
                      {isSelected && <Check size={13} />}
                      <span>{days}</span>
                    </button>
                  );
                })}
              </div>
            </div>
          </section>

          {/* Bloc 2 : Services & Équipements */}
          <section className="partner-comfort-card">
            <header className="partner-comfort-card-header">
              <div className="partner-comfort-icon is-purple">
                <Sparkles size={18} />
              </div>
              <div className="partner-comfort-title-col">
                <div className="partner-comfort-title-row">
                  <h4>Services &amp; Équipements</h4>
                  {amenities.length > 0 && (
                    <span className="partner-count-badge">{amenities.length}</span>
                  )}
                </div>
                <p>Sélectionnez les commodités qui valorisent votre lieu</p>
              </div>
            </header>

            <div className="partner-amenities-grid">
              {PARTNER_AMENITIES.map((a) => {
                const isSelected = amenities.includes(a.key);
                const AmenIcon = AMENITY_ICONS[a.key] || Wifi;
                return (
                  <button
                    key={a.key}
                    type="button"
                    className={`partner-amenity-chip ${isSelected ? 'is-selected' : ''}`}
                    onClick={() => onToggleAmenity(a.key)}
                  >
                    <AmenIcon size={15} />
                    <span>{a.label}</span>
                  </button>
                );
              })}
            </div>
          </section>

          {/* Bloc 3 : Confort & Continuité de Service */}
          <section className="partner-comfort-card">
            <header className="partner-comfort-card-header">
              <div className="partner-comfort-icon is-emerald">
                <ShieldCheck size={18} />
              </div>
              <div>
                <h4>Confort &amp; Continuité de Service</h4>
                <p>Rassurez vos clients sur les conditions d&apos;accueil</p>
              </div>
            </header>

            <label className="partner-switch-row">
              <span className="partner-switch-left">
                <span className="partner-switch-icon is-sky">
                  <Snowflake size={17} />
                </span>
                <span>
                  <strong>Climatisation garantie</strong>
                  <small>Espace tempéré apprécié lors des fortes chaleurs</small>
                </span>
              </span>
              <input
                type="checkbox"
                className="partner-toggle-switch"
                checked={Boolean(form.hasAirConditioning)}
                onChange={(e) => onSetField('hasAirConditioning', e.target.checked)}
              />
            </label>

            <label className="partner-switch-row is-last">
              <span className="partner-switch-left">
                <span className="partner-switch-icon is-amber">
                  <Zap size={17} />
                </span>
                <span>
                  <strong>Groupe Électrogène</strong>
                  <small>Établissement autonome en cas de coupure de courant</small>
                </span>
              </span>
              <input
                type="checkbox"
                className="partner-toggle-switch"
                checked={Boolean(form.hasPowerBackup)}
                onChange={(e) => onSetField('hasPowerBackup', e.target.checked)}
              />
            </label>
          </section>

          {/* Critères avancés Hamla (optionnel & repliable) */}
          <button
            type="button"
            className="partner-advanced-toggle"
            onClick={() => setShowAdvancedComfort((prev) => !prev)}
          >
            <span>Critères détaillés (Wi-Fi, Sonore, Famille, Parking...)</span>
            {showAdvancedComfort ? <ChevronUp size={15} /> : <ChevronDown size={15} />}
          </button>

          {showAdvancedComfort && (
            <div className="partner-comfort-card partner-mobile-row-2">
              <label className="partner-mobile-field">
                <span className="partner-mobile-label">{t('hamlaDiscovery.parking')}</span>
                <select value={String(form.parkingAccess ?? '')} onChange={(e) => onSetField('parkingAccess', e.target.value)}>
                  <option value="">{t('hamlaDiscovery.unknown')}</option>
                  <option value="easy">{t('hamlaDiscovery.easy')}</option>
                  <option value="limited">{t('hamlaDiscovery.limited')}</option>
                  <option value="none">{t('hamlaDiscovery.none')}</option>
                </select>
              </label>
              <label className="partner-mobile-field">
                <span className="partner-mobile-label">{t('hamlaDiscovery.wifi')}</span>
                <select value={String(form.wifiQuality ?? '')} onChange={(e) => onSetField('wifiQuality', e.target.value)}>
                  <option value="">{t('hamlaDiscovery.unknown')}</option>
                  <option value="poor">{t('hamlaDiscovery.poor')}</option>
                  <option value="fair">{t('hamlaDiscovery.fair')}</option>
                  <option value="good">{t('hamlaDiscovery.good')}</option>
                  <option value="excellent">{t('hamlaDiscovery.excellent')}</option>
                </select>
              </label>
              <label className="partner-mobile-field">
                <span className="partner-mobile-label">{t('hamlaDiscovery.noise')}</span>
                <select value={String(form.noiseLevel ?? '')} onChange={(e) => onSetField('noiseLevel', e.target.value)}>
                  <option value="">{t('hamlaDiscovery.unknown')}</option>
                  <option value="low">{t('hamlaDiscovery.low')}</option>
                  <option value="moderate">{t('hamlaDiscovery.moderate')}</option>
                  <option value="high">{t('hamlaDiscovery.high')}</option>
                </select>
              </label>
              <label className="partner-mobile-field">
                <span className="partner-mobile-label">{t('hamlaDiscovery.smokeFree')}</span>
                <select value={String(form.smokeFree ?? '')} onChange={(e) => onSetField('smokeFree', e.target.value)}>
                  <option value="">{t('hamlaDiscovery.unknown')}</option>
                  <option value="true">{t('hamlaDiscovery.yes')}</option>
                  <option value="false">{t('hamlaDiscovery.no')}</option>
                </select>
              </label>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
