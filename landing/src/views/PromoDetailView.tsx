import { useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  Check,
  CheckCircle2,
  Copy,
  Flame,
  Loader2,
  MapPin,
  MessageCircle,
  Navigation,
  Phone,
  Share2,
  Sparkles,
  Star,
  Store,
  Tag,
} from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import { mapBackendToActivity, type BackendActivity } from '../services/activityApi';
import type { DemoActivity } from '../data/demoActivities';
import { useLanguage } from '../context/LanguageContext';
import '../styles/offer-detail.css';

export function PromoDetailView() {
  const { activityId = '' } = useParams();
  const navigate = useNavigate();
  const { language, isRTL } = useLanguage();

  const [activity, setActivity] = useState<DemoActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);

  useEffect(() => {
    let alive = true;
    setLoading(true);
    apiRequest<{ activity: BackendActivity }>(`/activities/${encodeURIComponent(activityId)}`)
      .then(({ activity: raw }) => {
        if (!alive) return;
        setActivity(mapBackendToActivity(raw, language));
        setError(false);
      })
      .catch(() => {
        if (alive) setError(true);
      })
      .finally(() => {
        if (alive) setLoading(false);
      });
    return () => {
      alive = false;
    };
  }, [activityId, language]);

  if (loading) {
    return (
      <main className="offer-detail-page" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="container">
          <div className="offer-state-box">
            <Loader2 size={30} className="discovery-spin" style={{ margin: '0 auto 10px' }} />
            <p style={{ margin: 0, color: 'var(--text-secondary)' }}>
              {language === 'ar' ? 'جاري التحميل...' : 'Chargement de la promotion...'}
            </p>
          </div>
        </div>
      </main>
    );
  }

  if (error || !activity) {
    return (
      <main className="offer-detail-page" dir={isRTL ? 'rtl' : 'ltr'}>
        <div className="container">
          <div className="offer-state-box">
            <h1 style={{ margin: '0 0 10px', fontSize: '1.3rem' }}>
              {language === 'ar' ? 'العرض غير متاح' : 'Promotion introuvable'}
            </h1>
            <button type="button" className="offer-back-btn" onClick={() => navigate(-1)}>
              {isRTL ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
              <span>{language === 'ar' ? 'رجوع' : 'Retour'}</span>
            </button>
          </div>
        </div>
      </main>
    );
  }

  const establishmentName = isRTL && activity.nameAr ? activity.nameAr : activity.name;
  const establishmentCity = activity.city || 'Sfax';
  const promo = activity.promotion;
  const discountVal = promo?.discountPercent || 20;
  const promoTitle = promo?.promoLabel || `-${discountVal}% ${establishmentName}`;
  const cleanPrefix = (activity.name || 'TFH').replace(/[^a-zA-Z0-9]/g, '').slice(0, 3).toUpperCase();
  const promoCode = `PROMO-${cleanPrefix}${discountVal}`;
  const imageSrc =
    activity.imageUrl ||
    'https://images.unsplash.com/photo-1555396273-367ea4eb4db5?auto=format&fit=crop&w=1200&q=80';

  const cleanPhone = (activity.whatsapp || activity.phone || '').replace(/[^0-9]/g, '');
  const whatsappMsg = encodeURIComponent(
    `Bonjour, je souhaite profiter de votre offre "${promoTitle}" (-${discountVal}%) à ${establishmentName}.`
  );
  const mapsQuery = encodeURIComponent(`${establishmentName}, ${establishmentCity}, Tunisie`);
  const mapsUrl = activity.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  const handleCopyCode = async () => {
    try {
      await navigator.clipboard.writeText(promoCode);
    } catch {
      // Fallback silencieux
    }
    setCopiedCode(true);
    window.setTimeout(() => setCopiedCode(false), 2500);
  };

  const handleShare = async () => {
    const shareText = `-${discountVal}% chez ${establishmentName} (${establishmentCity}) sur Tfarhida`;
    if (navigator.share) {
      try {
        await navigator.share({ title: promoTitle, text: shareText, url: window.location.href });
      } catch {
        // Annulé
      }
    } else {
      await handleCopyCode();
    }
  };

  return (
    <main className="offer-detail-page" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="container">
        <div className="offer-detail-topbar">
          <button type="button" className="offer-back-btn" onClick={() => navigate(-1)}>
            {isRTL ? <ArrowRight size={16} /> : <ArrowLeft size={16} />}
            <span>{language === 'ar' ? 'رجوع' : language === 'en' ? 'Back' : 'Retour'}</span>
          </button>

          <button type="button" className="offer-share-btn" onClick={handleShare}>
            <Share2 size={16} />
            <span>{language === 'ar' ? 'مشاركة' : language === 'en' ? 'Share' : 'Partager'}</span>
          </button>
        </div>

        <div className="offer-detail-grid">
          <div className="offer-main-col">
            <div className="offer-hero-card">
              <img src={imageSrc} alt={promoTitle} className="offer-hero-img" />
              <div className="offer-hero-gradient" aria-hidden="true" />
              <div className="offer-hero-badges">
                <span className="offer-type-pill">
                  <Sparkles size={14} color="#F59E0B" />
                  <span>
                    {language === 'ar'
                      ? 'عرض حصري'
                      : language === 'en'
                        ? 'Exclusive Deal'
                        : 'Bon Plan Exclusif'}
                  </span>
                </span>
                <span className="offer-discount-pill">
                  <Flame size={18} />
                  <span>-{discountVal}%</span>
                </span>
              </div>

              <div className="offer-hero-overlay">
                <h1 className="offer-hero-title">{promoTitle}</h1>
                <div className="offer-hero-meta">
                  <span className="offer-hero-meta-item">
                    <Store size={15} />
                    <span>{establishmentName}</span>
                  </span>
                  <span className="offer-hero-meta-item">
                    <MapPin size={15} />
                    <span>{establishmentCity}</span>
                  </span>
                  {promo?.validUntil && (
                    <span className="offer-hero-meta-item">
                      <Calendar size={15} />
                      <span>
                        {language === 'ar'
                          ? `صالح حتى ${promo.validUntil}`
                          : `Valable jusqu'au ${promo.validUntil}`}
                      </span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="offer-card-box">
              <h2 className="offer-section-title">
                <Tag size={18} color="#ea580c" />
                <span>
                  {language === 'ar'
                    ? 'كود الخصم للاستخدام في المكان'
                    : language === 'en'
                      ? 'Promo code to show on site'
                      : 'Code promo à présenter sur place'}
                </span>
              </h2>
              <div className="offer-code-box">
                <span className="offer-code-value">{promoCode}</span>
                <button type="button" className="offer-copy-btn" onClick={handleCopyCode}>
                  {copiedCode ? <Check size={16} /> : <Copy size={16} />}
                  <span>
                    {copiedCode
                      ? language === 'ar'
                        ? 'تم النسخ'
                        : 'Copié !'
                      : language === 'ar'
                        ? 'نسخ الكود'
                        : 'Copier le code'}
                  </span>
                </button>
              </div>
            </div>

            {activity.description && (
              <div className="offer-card-box">
                <h2 className="offer-section-title">
                  <Store size={18} color="var(--color-primary)" />
                  <span>
                    {language === 'ar'
                      ? 'عن المكان'
                      : language === 'en'
                        ? 'About the venue'
                        : "À propos de l'établissement"}
                  </span>
                </h2>
                <p style={{ margin: 0, lineHeight: 1.65, color: 'var(--text-secondary)' }}>
                  {activity.description}
                </p>
              </div>
            )}
          </div>

          <aside className="offer-sidebar">
            <div className="offer-card-box">
              <div className="offer-venue-card">
                <img src={imageSrc} alt={establishmentName} className="offer-venue-thumb" />
                <div>
                  <h2 className="offer-venue-name">
                    <span>{establishmentName}</span>
                    <CheckCircle2 size={15} color="#0284C7" />
                  </h2>
                  <p className="offer-venue-sub">
                    {activity.categoryLabel || activity.category} · {establishmentCity}
                  </p>
                  {activity.rating > 0 && (
                    <p
                      className="offer-venue-sub"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, color: '#d97706', fontWeight: 700 }}
                    >
                      <Star size={12} fill="currentColor" />
                      <span>{activity.rating.toFixed(1)}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="offer-actions-stack">
                <button
                  type="button"
                  className="offer-action-btn is-primary"
                  onClick={() => navigate(`/activites/${encodeURIComponent(activity.id)}`)}
                >
                  <Store size={16} />
                  <span>
                    {language === 'ar'
                      ? 'عرض صفحة المكان الكاملة'
                      : language === 'en'
                        ? 'View full establishment'
                        : "Voir l'établissement"}
                  </span>
                </button>

                {cleanPhone && (
                  <a
                    href={`https://wa.me/${cleanPhone}?text=${whatsappMsg}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="offer-action-btn is-whatsapp"
                  >
                    <MessageCircle size={16} />
                    <span>WhatsApp</span>
                  </a>
                )}

                {activity.phone && (
                  <a href={`tel:${activity.phone}`} className="offer-action-btn">
                    <Phone size={16} />
                    <span>{activity.phone}</span>
                  </a>
                )}

                <a
                  href={mapsUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="offer-action-btn"
                >
                  <Navigation size={16} />
                  <span>{language === 'ar' ? 'الاتجاهات' : 'Itinéraire'}</span>
                </a>
              </div>
            </div>
          </aside>
        </div>
      </div>
    </main>
  );
}
