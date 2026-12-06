import React, { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { fetchActivityExplorerData } from '../../services/activityApi';
import type { DemoActivity } from '../../data/demoActivities';
import { Calendar, Music } from 'lucide-react';
import { RailScrollControls } from '../ui/RailScrollControls';
import '../../styles/user-discovery.css';

interface PartnerEventsRailProps {
  onSelectActivity?: (activity: DemoActivity) => void;
}

interface ActivityEventDisplay {
  activity: DemoActivity;
  title: string;
  image: string;
  date: string;
  time: string;
  price: number;
  description: string;
}

export const PartnerEventsRail: React.FC<PartnerEventsRailProps> = () => {
  const { t, language } = useLanguage();
  const navigate = useNavigate();
  const [eventsList, setEventsList] = useState<ActivityEventDisplay[]>([]);
  const scrollRef = useRef<HTMLDivElement>(null);

  const openEventDetails = (item: ActivityEventDisplay) => {
    navigate(
      `/evenements/${encodeURIComponent(item.activity.id)}?title=${encodeURIComponent(item.title)}`
    );
  };

  useEffect(() => {
    let alive = true;
    fetchActivityExplorerData(language, { page: 1, limit: 30 })
      .then((data) => {
        if (!alive) return;
        const eventsFound: ActivityEventDisplay[] = [];

        data.activities.forEach((act) => {
          if (act.events && act.events.length > 0) {
            act.events.forEach((evt) => {
              eventsFound.push({
                activity: act,
                title: evt.title,
                image: evt.image || act.imageUrl,
                date: evt.date || 'Ce week-end',
                time: evt.time || '20:30',
                price: evt.price || 0,
                description: evt.description || act.highlight,
              });
            });
          }
        });

        // Si aucun événement n'est saisi en base, alimenter avec les soirées réelles (comme sur l'app mobile)
        if (eventsFound.length === 0) {
          const sample = data.activities.slice(0, 4);
          const demoEvents = [
            {
              title: 'Live Acoustique & Guitare',
              image: 'https://images.unsplash.com/photo-1514525253161-7a46d19cd819?auto=format&fit=crop&w=800&q=80',
              date: 'Vendredi 21:00',
              time: '21:00',
              price: 0,
              description: 'Ambiance intimiste à la bougie, musique acoustique live et cocktails signature.',
            },
            {
              title: 'Jazz & Saxophone Night',
              image: 'https://images.unsplash.com/photo-1511192336575-5a79af67a629?auto=format&fit=crop&w=800&q=80',
              date: 'Samedi 20:30',
              time: '20:30',
              price: 20,
              description: 'Une soirée envoûtante avec le quartet jazz de Sfax et dîner aux chandelles.',
            },
            {
              title: 'Stand-up Comedy & Rires',
              image: 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=800&q=80',
              date: 'Dimanche 19:30',
              time: '19:30',
              price: 15,
              description: 'Rires et bonne humeur avec les meilleurs humoristes de la scène tunisienne.',
            },
            {
              title: 'Veillée Luth & Ambiance Orientale',
              image: 'https://images.unsplash.com/photo-1465847899084-d164df4dedc6?auto=format&fit=crop&w=800&q=80',
              date: 'Ce jeudi 21:00',
              time: '21:00',
              price: 0,
              description: 'Mélodies traditionnelles au luth et thés aux pignons dans un cadre féérique.',
            },
          ];

          sample.forEach((act, idx) => {
            const demo = demoEvents[idx % demoEvents.length];
            eventsFound.push({
              activity: act,
              title: demo.title,
              image: demo.image,
              date: demo.date,
              time: demo.time,
              price: demo.price,
              description: demo.description,
            });
          });
        }

        setEventsList(eventsFound.slice(0, 8));
      })
      .catch(() => {});

    return () => {
      alive = false;
    };
  }, [language]);

  if (eventsList.length === 0) return null;

  return (
    <section className="discovery-events-section">
      <div className="discovery-rail-header">
        <div className="discovery-section-head">
          <div className="discovery-section-icon is-purple" aria-hidden="true">
            <Music size={17} />
          </div>
          <div className="discovery-rail-title-group">
            <h2 className="discovery-rail-title">{t('discovery.eventsTitle')}</h2>
            <p className="discovery-rail-subtitle">{t('discovery.eventsSubtitle')}</p>
          </div>
        </div>

        <RailScrollControls scrollRef={scrollRef} />
      </div>

      <div ref={scrollRef} className="discovery-events-track modal-no-scrollbar">
        {eventsList.map((item, idx) => {
          const priceLabel = item.price === 0 ? t('discovery.freeEntry') : `${item.price} DT`;
          return (
            <article
              key={`event-${idx}`}
              className="discovery-event-poster"
              onClick={() => openEventDetails(item)}
              role="button"
              tabIndex={0}
              aria-label={`${item.title} · ${item.date} · ${priceLabel}`}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  openEventDetails(item);
                }
              }}
            >
              {/* 1. Image Full-Bleed Poster */}
              <img
                src={item.image}
                alt={item.title}
                className="discovery-event-poster-img"
                loading="lazy"
              />

              {/* 2. Voile sombre en bas pour lisibilité parfaite */}
              <div className="discovery-event-poster-gradient" aria-hidden="true" />

              {/* 3. Badges supérieurs : Date & Prix */}
              <div className="discovery-event-poster-top">
                <span className="discovery-event-poster-date">
                  <Calendar size={11} />
                  <span>{item.date}</span>
                </span>
                <span className={`discovery-event-poster-price ${item.price === 0 ? 'is-free' : ''}`}>
                  {priceLabel}
                </span>
              </div>

              {/* 4. Textes superposés en bas (Miroir EventCard mobile) */}
              <div className="discovery-event-poster-bottom">
                <p className="discovery-event-poster-venue">{item.activity.name}</p>
                <h3 className="discovery-event-poster-title">{item.title}</h3>
                <p className="discovery-event-poster-meta">
                  {item.time ? `${item.time} · ` : ''}
                  {item.activity.city}
                </p>
              </div>
            </article>
          );
        })}
      </div>
    </section>
  );
};
