import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../../context/AuthContext';
import { useLanguage } from '../../context/LanguageContext';
import {
  Search,
  X,
  MapPinned,
  Sparkles,
  Star,
  MapPin,
  Loader2,
  ArrowRight,
  ArrowLeft,
  SlidersHorizontal,
} from 'lucide-react';
import { fetchSearchSuggestions, type SearchSuggestion } from '../../services/activityApi';
import { AnimatedGlowRecommendationButton } from '../ui/AnimatedGlowRecommendationButton';
import '../../styles/user-discovery.css';

interface UserDiscoveryHeroProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
}

export const UserDiscoveryHero: React.FC<UserDiscoveryHeroProps> = ({
  searchQuery,
  onSearchChange,
}) => {
  const { user } = useAuth();
  const { t, isRTL } = useLanguage();
  const navigate = useNavigate();

  const [isOpen, setIsOpen] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [suggestions, setSuggestions] = useState<SearchSuggestion[]>([]);
  const [activeIndex, setActiveIndex] = useState(-1);
  const searchWrapperRef = useRef<HTMLDivElement>(null);

  // Détermination de la salutation selon l'heure locale
  const greeting = useMemo(() => {
    const currentHour = new Date().getHours();
    if (currentHour < 12) return t('discovery.greetingMorning');
    if (currentHour < 18) return t('discovery.greetingAfternoon');
    return t('discovery.greetingEvening');
  }, [t]);

  const isEvening = useMemo(() => new Date().getHours() >= 18, []);
  const firstName = user?.name ? user.name.split(' ')[0] : '';
  const city = user?.city?.trim() || t('nav.cityActive');

  const subtitle = isEvening
    ? t('discovery.subheadingEvening').replace('{city}', city)
    : t('discovery.subheading').replace('{city}', city);

  // Suggestions en direct (comme les grandes apps : dropdown sous la barre sans changer l'écran)
  useEffect(() => {
    if (!isOpen) return;
    let cancelled = false;
    setIsLoading(true);
    const timer = window.setTimeout(() => {
      fetchSearchSuggestions(searchQuery)
        .then((res) => {
          if (!cancelled) {
            setSuggestions(res.suggestions || []);
            setActiveIndex(-1);
          }
        })
        .catch(() => {
          if (!cancelled) setSuggestions([]);
        })
        .finally(() => {
          if (!cancelled) setIsLoading(false);
        });
    }, 180);

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [searchQuery, isOpen]);

  // Fermeture au clic extérieur
  useEffect(() => {
    if (!isOpen) return;
    const handleClickOutside = (e: MouseEvent) => {
      if (searchWrapperRef.current && !searchWrapperRef.current.contains(e.target as Node)) {
        setIsOpen(false);
        setActiveIndex(-1);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, [isOpen]);

  const handleSelectSuggestion = (item: SearchSuggestion) => {
    setIsOpen(false);
    setActiveIndex(-1);
    navigate(`/activites/${encodeURIComponent(item.id)}`);
  };

  const scrollToExplorer = () => {
    setIsOpen(false);
    const trimmed = searchQuery.trim();
    navigate(trimmed ? `/explorer?search=${encodeURIComponent(trimmed)}` : '/explorer');
  };

  return (
    <section className="discovery-hero">
      <div className="discovery-hero-content">
        {/* 1. Salutation Personnalisée */}
        <div className="discovery-greeting-box">
          <div>
            <div className="discovery-badge">
              <Sparkles size={14} />
              <span>{t('brand.name')} · {city}</span>
            </div>
            <h1 className="discovery-title">
              {greeting} <span className="discovery-title-user">{firstName}</span>
            </h1>
            <p className="discovery-subtitle">{subtitle}</p>
          </div>

          {/* Raccourcis Rapides vers Carte & Recommandation 360° (Desktop) */}
          <div className="discovery-quick-actions">
            <Link
              to="/recommandations"
              className="discovery-action-pill assistant-pill discovery-desktop-rec-pill"
              title={t('discovery.glowBtnTitle')}
            >
              <Sparkles size={15} />
              <span>{t('discovery.glowBtnTitle')} 360°</span>
            </Link>
            <Link to="/explorer?view=map" className="discovery-action-pill" title={t('discovery.viewMap')}>
              <MapPinned size={16} />
              <span>{t('discovery.viewMap')}</span>
            </Link>
          </div>
        </div>

        {/* 2. Barre de Recherche Directe + Dropdown Flottant (Type Airbnb / Google Maps) */}
        <div ref={searchWrapperRef} className="discovery-search-wrapper">
          <div className={`discovery-search-box ${isOpen ? 'is-open' : ''}`}>
            <Search size={18} className="discovery-search-icon" />
            <input
              type="text"
              className="discovery-search-input"
              placeholder={t('discovery.searchPlaceholder')}
              value={searchQuery}
              onFocus={() => setIsOpen(true)}
              onChange={(e) => {
                onSearchChange(e.target.value);
                if (!isOpen) setIsOpen(true);
              }}
              onKeyDown={(e) => {
                if (e.key === 'ArrowDown') {
                  e.preventDefault();
                  if (!isOpen) setIsOpen(true);
                  else setActiveIndex((prev) => (prev < suggestions.length - 1 ? prev + 1 : 0));
                } else if (e.key === 'ArrowUp') {
                  e.preventDefault();
                  if (isOpen) setActiveIndex((prev) => (prev > 0 ? prev - 1 : suggestions.length - 1));
                } else if (e.key === 'Enter') {
                  if (isOpen && activeIndex >= 0 && suggestions[activeIndex]) {
                    e.preventDefault();
                    handleSelectSuggestion(suggestions[activeIndex]);
                  } else {
                    scrollToExplorer();
                  }
                } else if (e.key === 'Escape') {
                  setIsOpen(false);
                  setActiveIndex(-1);
                }
              }}
              aria-label={t('discovery.searchPlaceholder')}
              aria-expanded={isOpen}
              aria-haspopup="listbox"
            />
            {searchQuery && (
              <button
                type="button"
                className="discovery-search-clear"
                onClick={() => {
                  onSearchChange('');
                  setIsOpen(true);
                }}
                aria-label="Effacer"
              >
                <X size={16} />
              </button>
            )}
            <button
              type="button"
              className="discovery-search-filter-btn"
              onClick={scrollToExplorer}
              title={t('hamlaDiscovery.advancedFilters')}
              aria-label={t('hamlaDiscovery.advancedFilters')}
            >
              <SlidersHorizontal size={15} aria-hidden="true" />
              <span>{t('hamlaDiscovery.advancedFilters')}</span>
            </button>
          </div>

          {isOpen && (
            <div className="discovery-search-dropdown modal-no-scrollbar" role="listbox">
              {isLoading ? (
                <div className="discovery-search-state">
                  <Loader2 size={18} className="discovery-spin" />
                  <span>{t('hero.suggestionsLoading')}</span>
                </div>
              ) : suggestions.length === 0 ? (
                <div className="discovery-search-state">
                  <span>{t('hero.suggestionsEmpty')}</span>
                </div>
              ) : (
                <>
                  <div className="discovery-search-dropdown-list">
                    {suggestions.map((item, idx) => (
                      <button
                        key={item.id}
                        type="button"
                        role="option"
                        aria-selected={activeIndex === idx}
                        className={`discovery-search-item ${activeIndex === idx ? 'is-active' : ''}`}
                        onMouseEnter={() => setActiveIndex(idx)}
                        onClick={() => handleSelectSuggestion(item)}
                      >
                        <div className="discovery-search-item-thumb">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt="" loading="lazy" />
                          ) : (
                            <MapPin size={16} />
                          )}
                        </div>
                        <div className="discovery-search-item-info">
                          <strong>{item.name}</strong>
                          <span>
                            {item.city}
                            {item.category ? ` · ${item.category}` : ''}
                          </span>
                        </div>
                        <div className="discovery-search-item-meta">
                          {item.rating > 0 && (
                            <span className="discovery-search-rating">
                              <Star size={12} fill="currentColor" />
                              <span>{item.rating.toFixed(1)}</span>
                            </span>
                          )}
                          {isRTL ? <ArrowLeft size={15} /> : <ArrowRight size={15} />}
                        </div>
                      </button>
                    ))}
                  </div>
                  <button
                    type="button"
                    className="discovery-search-footer-btn"
                    onClick={scrollToExplorer}
                  >
                    <span>Voir tous les résultats dans l&apos;explorateur</span>
                    {isRTL ? <ArrowLeft size={14} /> : <ArrowRight size={14} />}
                  </button>
                </>
              )}
            </div>
          )}
        </div>

        {/* 3. Bouton Signature Recommandation IA 360° (Mode Téléphone / Mobile uniquement) */}
        <div className="discovery-mobile-glow-only">
          <AnimatedGlowRecommendationButton />
        </div>
      </div>
    </section>
  );
};
