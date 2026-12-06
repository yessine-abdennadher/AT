import { useEffect, useState } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Calendar,
  CheckCircle2,
  Clock,
  Loader2,
  MapPin,
  MessageCircle,
  Music,
  Navigation,
  Phone,
  Share2,
  Star,
  Store,
  Tag,
} from 'lucide-react';
import { apiRequest } from '../services/apiClient';
import { mapBackendToActivity, type BackendActivity } from '../services/activityApi';
import type { DemoActivity } from '../data/demoActivities';
import { useLanguage } from '../context/LanguageContext';
import '../styles/offer-detail.css';

export function EventDetailView() {
  const { activityId = '' } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { language, isRTL } = useLanguage();

  const [activity, setActivity] = useState<DemoActivity | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);

  const eventTitleParam = searchParams.get('title');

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
              {language === 'ar' ? 'جاري التحميل...' : "Chargement de l'événement..."}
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
              {language === 'ar' ? 'الفعالية غير متاحة' : 'Événement introuvable'}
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

  const events = activity.events || [];
  const selectedEvent =
    (eventTitleParam ? events.find((e) => e.title === eventTitleParam) : undefined) || events[0];

  const establishmentName = isRTL && activity.nameAr ? activity.nameAr : activity.name;
  const establishmentCity = activity.city || 'Sfax';
  const eventTitle = selectedEvent?.title || establishmentName;
  const eventImage =
    selectedEvent?.image ||
    activity.imageUrl ||
    'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=1200&q=80';
  const eventDate = selectedEvent?.date || (isRTL ? 'هذا المساء' : 'Ce soir');
  const eventTime = selectedEvent?.time || '21:00';
  const eventPrice = selectedEvent?.price ?? 0;
  const priceLabel =
    eventPrice > 0 ? `${eventPrice} DT` : isRTL ? 'دخول حر' : 'Entrée libre';

  const cleanPhone = (activity.whatsapp || activity.phone || '').replace(/[^0-9]/g, '');
  const whatsappMsg = encodeURIComponent(
    `Bonjour, je souhaite réserver pour la soirée "${eventTitle}" à ${establishmentName}.`
  );
  const mapsQuery = encodeURIComponent(`${establishmentName}, ${establishmentCity}, Tunisie`);
  const mapsUrl = activity.mapsUrl || `https://www.google.com/maps/search/?api=1&query=${mapsQuery}`;

  const handleShare = async () => {
    const shareText = `Soirée : ${eventTitle} à ${establishmentName} (${establishmentCity}) sur Tfarhida`;
    if (navigator.share) {
      try {
        await navigator.share({ title: eventTitle, text: shareText, url: window.location.href });
      } catch {
        // Annulé
      }
    } else {
      try {
        await navigator.clipboard.writeText(`${shareText} ${window.location.href}`);
      } catch {
        // Silencieux
      }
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
              <img src={eventImage} alt={eventTitle} className="offer-hero-img" />
              <div className="offer-hero-gradient" aria-hidden="true" />
              <div className="offer-hero-badges">
                <span className="offer-type-pill">
                  <Music size={14} color="#C084FC" />
                  <span>
                    {language === 'ar'
                      ? 'سهرة وفعالية'
                      : language === 'en'
                        ? 'Night & Event'
                        : 'Soirée & Événement'}
                  </span>
                </span>
                <span
                  className="offer-discount-pill"
                  style={{ background: 'linear-gradient(135deg, #7C3AED, #6D28D9)' }}
                >
                  <Tag size={15} />
                  <span>{priceLabel}</span>
                </span>
              </div>

              <div className="offer-hero-overlay">
                <h1 className="offer-hero-title">{eventTitle}</h1>
                <div className="offer-hero-meta">
                  <span className="offer-hero-meta-item">
                    <Store size={15} />
                    <span>{establishmentName}</span>
                  </span>
                  <span className="offer-hero-meta-item">
                    <Calendar size={15} color="#FDE047" />
                    <span>{eventDate}</span>
                  </span>
                  <span className="offer-hero-meta-item">
                    <Clock size={15} color="#FDE047" />
                    <span>{eventTime}</span>
                  </span>
                </div>
              </div>
            </div>

            <div className="offer-info-grid">
              <div className="offer-info-tile">
                <Calendar size={20} color="#7C3AED" />
                <div>
                  <span className="offer-info-tile-label">
                    {language === 'ar' ? 'التاريخ' : 'Date'}
                  </span>
                  <span className="offer-info-tile-value">{eventDate}</span>
                </div>
              </div>
              <div className="offer-info-tile">
                <Clock size={20} color="#7C3AED" />
                <div>
                  <span className="offer-info-tile-label">
                    {language === 'ar' ? 'التوقيت' : 'Horaire'}
                  </span>
                  <span className="offer-info-tile-value">{eventTime}</span>
                </div>
              </div>
              <div className="offer-info-tile">
                <Tag size={20} color="#10B981" />
                <div>
                  <span className="offer-info-tile-label">
                    {language === 'ar' ? 'التسعيرة' : 'Tarif'}
                  </span>
                  <span className="offer-info-tile-value">{priceLabel}</span>
                </div>
              </div>
            </div>

            {(selectedEvent?.description || activity.description) && (
              <div className="offer-card-box">
                <h2 className="offer-section-title">
                  <Music size={18} color="#7C3AED" />
                  <span>
                    {language === 'ar'
                      ? 'تفاصيل السهرة'
                      : language === 'en'
                        ? 'Event details'
                        : 'Programme & détails'}
                  </span>
                </h2>
                <p style={{ margin: 0, lineHeight: 1.65, color: 'var(--text-secondary)' }}>
                  {selectedEvent?.description || activity.description}
                </p>
              </div>
            )}
          </div>

          <aside className="offer-sidebar">
            <div className="offer-card-box">
              <div className="offer-venue-card">
                <img
                  src={activity.imageUrl || eventImage}
                  alt={establishmentName}
                  className="offer-venue-thumb"
                />
                <div>
                  <h2 className="offer-venue-name">
                    <span>{establishmentName}</span>
                    <CheckCircle2 size={15} color="#0284C7" />
                  </h2>
                  <p className="offer-venue-sub">
                    <MapPin size={12} style={{ display: 'inline', verticalAlign: 'middle' }} />{' '}
                    {establishmentCity}
                  </p>
                  {activity.rating > 0 && (
                    <p
                      className="offer-venue-sub"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: 4,
                        color: '#d97706',
                        fontWeight: 700,
                      }}
                    >
                      <Star size={12} fill="currentColor" />
                      <span>{activity.rating.toFixed(1)}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="offer-actions-stack">
                {cleanPhone && (
                  <a
                    href={`https://wa.me/${cleanPhone}?text=${whatsappMsg}`}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="offer-action-btn is-whatsapp"
                  >
                    <MessageCircle size={16} />
                    <span>
                      {language === 'ar' ? 'حجز عبر واتساب' : 'Réserver via WhatsApp'}
                    </span>
                  </a>
                )}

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
