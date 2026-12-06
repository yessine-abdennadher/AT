import React, { useMemo } from 'react';
import {
  BookOpen,
  Music,
  ParkingCircle,
  Search,
  Trophy,
  Users,
  Wifi,
  X,
} from 'lucide-react';
import type { ExplorerOption } from '../../services/activityApi';
import { useLanguage } from '../../context/LanguageContext';

export interface ExplorerFiltersPanelProps {
  idPrefix?: string;
  search: string;
  category: string;
  city: string;
  intent: string;
  maxPrice: number | undefined;
  parking: boolean;
  wifi: boolean;
  availableCategories: ExplorerOption[];
  cities: ExplorerOption[];
  onSearchChange: (val: string) => void;
  onCategoryChange: (val: string) => void;
  onCityChange: (val: string) => void;
  onIntentChange: (val: string) => void;
  onMaxPriceChange: (val: number | undefined) => void;
  onParkingChange: (val: boolean) => void;
  onWifiChange: (val: boolean) => void;
}

const BUDGET_OPTIONS = [
  { value: 10, label: '<= 10 DT' },
  { value: 30, label: '<= 30 DT' },
  { value: 50, label: '<= 50 DT' },
];

export const ExplorerFiltersPanel: React.FC<ExplorerFiltersPanelProps> = ({
  idPrefix = 'sidebar',
  search,
  category,
  city,
  intent,
  maxPrice,
  parking,
  wifi,
  availableCategories,
  cities,
  onSearchChange,
  onCategoryChange,
  onCityChange,
  onIntentChange,
  onMaxPriceChange,
  onParkingChange,
  onWifiChange,
}) => {
  const { t, language } = useLanguage();

  const intentOptions = useMemo(
    () => [
      {
        key: 'study_work',
        icon: BookOpen,
        label:
          language === 'ar'
            ? 'دراسة وعمل'
            : language === 'en'
              ? 'Study / Work'
              : 'Étudier / Travailler',
      },
      {
        key: 'match_tonight',
        icon: Trophy,
        label:
          language === 'ar'
            ? 'مباريات اليوم'
            : language === 'en'
              ? 'Match tonight'
              : 'Match ce soir',
      },
      {
        key: 'family',
        icon: Users,
        label: language === 'ar' ? 'عائلة' : language === 'en' ? 'Family' : 'En famille',
      },
      {
        key: 'nightlife',
        icon: Music,
        label:
          language === 'ar' ? 'سهرة وأجواء' : language === 'en' ? 'Nightlife' : 'Soirée',
      },
    ],
    [language]
  );

  return (
    <>
      <div className="explorer-filter-group">
        <label className="explorer-filter-label" htmlFor={`${idPrefix}-search-input`}>
          {language === 'ar' ? 'بحث' : language === 'en' ? 'Search' : 'Recherche'}
        </label>
        <div className="explorer-search-input-wrap">
          <Search size={15} className="explorer-input-icon" aria-hidden="true" />
          <input
            id={`${idPrefix}-search-input`}
            type="text"
            className="explorer-search-input"
            placeholder={t('discovery.searchPlaceholder')}
            value={search}
            onChange={(e) => onSearchChange(e.target.value)}
          />
          {search && (
            <button
              type="button"
              className="explorer-input-clear"
              onClick={() => onSearchChange('')}
              aria-label="Effacer"
            >
              <X size={14} />
            </button>
          )}
        </div>
      </div>

      <div className="explorer-filter-group">
        <label className="explorer-filter-label" htmlFor={`${idPrefix}-city-select`}>
          {language === 'ar' ? 'المدينة' : language === 'en' ? 'City' : 'Ville'}
        </label>
        <select
          id={`${idPrefix}-city-select`}
          className="explorer-select"
          value={city}
          onChange={(e) => onCityChange(e.target.value)}
        >
          <option value="all">
            {language === 'ar'
              ? 'كل المدن'
              : language === 'en'
                ? 'All cities'
                : 'Toutes les villes'}
          </option>
          {cities.map((c) => (
            <option key={c.value} value={c.value}>
              {c.label}
            </option>
          ))}
        </select>
      </div>

      <div className="explorer-filter-group">
        <span className="explorer-filter-label">
          {language === 'ar' ? 'الأجواء' : language === 'en' ? 'Vibe / Intent' : 'Ambiance'}
        </span>
        <div className="explorer-chips-wrap">
          {intentOptions.map((item) => {
            const Icon = item.icon;
            const active = intent === item.key;
            return (
              <button
                key={item.key}
                type="button"
                className={`explorer-chip-btn ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onIntentChange(active ? '' : item.key)}
              >
                <Icon size={13} aria-hidden="true" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      <div className="explorer-filter-group">
        <span className="explorer-filter-label">
          {language === 'ar' ? 'الفئات' : language === 'en' ? 'Categories' : 'Catégories'}
        </span>
        <div className="explorer-chips-wrap">
          <button
            type="button"
            className={`explorer-chip-btn ${category === 'all' ? 'is-active' : ''}`}
            aria-pressed={category === 'all'}
            onClick={() => onCategoryChange('all')}
          >
            {language === 'ar' ? 'الكل' : language === 'en' ? 'All' : 'Tout'}
          </button>
          {availableCategories.map((cat) => {
            const active = category === cat.value;
            return (
              <button
                key={cat.value}
                type="button"
                className={`explorer-chip-btn ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onCategoryChange(active ? 'all' : cat.value)}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="explorer-filter-group">
        <span className="explorer-filter-label">
          {language === 'ar' ? 'الميزانية' : language === 'en' ? 'Max budget' : 'Budget max'}
        </span>
        <div className="explorer-chips-wrap">
          {BUDGET_OPTIONS.map((b) => {
            const active = maxPrice === b.value;
            return (
              <button
                key={b.value}
                type="button"
                className={`explorer-chip-btn ${active ? 'is-active' : ''}`}
                aria-pressed={active}
                onClick={() => onMaxPriceChange(active ? undefined : b.value)}
              >
                {b.label}
              </button>
            );
          })}
        </div>
      </div>

      <div className="explorer-filter-group">
        <span className="explorer-filter-label">
          {language === 'ar' ? 'المرافق' : language === 'en' ? 'Amenities' : 'Équipements'}
        </span>
        <div className="explorer-toggle-list">
          <label className="explorer-toggle-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <ParkingCircle size={15} aria-hidden="true" />
              <span>{t('hamlaDiscovery.parkingFilter')}</span>
            </span>
            <input
              type="checkbox"
              checked={parking}
              onChange={(e) => onParkingChange(e.target.checked)}
            />
          </label>
          <label className="explorer-toggle-row">
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              <Wifi size={15} aria-hidden="true" />
              <span>{t('hamlaDiscovery.wifiFilter')}</span>
            </span>
            <input
              type="checkbox"
              checked={wifi}
              onChange={(e) => onWifiChange(e.target.checked)}
            />
          </label>
        </div>
      </div>
    </>
  );
};
