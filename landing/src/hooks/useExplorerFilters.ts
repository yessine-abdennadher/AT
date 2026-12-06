import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import type { DemoActivity } from '../data/demoActivities';
import type { MapCity } from '../components/map/mapUtils';
import {
  fetchActivityExplorerData,
  type ActivityExplorerFilters,
  type ExplorerOption,
} from '../services/activityApi';

export interface ExplorerFilterValues {
  search: string;
  category: string;
  city: string;
  intent: string;
  maxPrice: number | undefined;
  parking: boolean;
  wifi: boolean;
  viewMode: 'list' | 'map';
}

export function useExplorerFilters(language: string) {
  const [searchParams, setSearchParams] = useSearchParams();

  const [activities, setActivities] = useState<DemoActivity[]>([]);
  const [availableCategories, setAvailableCategories] = useState<ExplorerOption[]>([]);
  const [cities, setCities] = useState<ExplorerOption[]>([]);
  const [mapCities, setMapCities] = useState<MapCity[]>([]);
  const [totalActivities, setTotalActivities] = useState(0);
  const [loading, setLoading] = useState(true);
  const [loadingMore, setLoadingMore] = useState(false);
  const [loadedPage, setLoadedPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);

  const [search, setSearch] = useState(searchParams.get('search') || '');
  const [category, setCategory] = useState(searchParams.get('category') || 'all');
  const [city, setCity] = useState(searchParams.get('city') || 'all');
  const [intent, setIntent] = useState(searchParams.get('intent') || '');
  const [maxPrice, setMaxPrice] = useState<number | undefined>(
    searchParams.get('maxPrice') ? Number(searchParams.get('maxPrice')) : undefined
  );
  const [parking, setParking] = useState(searchParams.get('parking') === 'true');
  const [wifi, setWifi] = useState(searchParams.get('wifi') === 'true');
  const [viewMode, setViewMode] = useState<'list' | 'map'>(
    (searchParams.get('view') as 'list' | 'map') || 'list'
  );

  const requestVersion = useRef(0);

  const buildApiFilters = useCallback(
    (page: number): ActivityExplorerFilters => ({
      page,
      limit: 18,
      ...(city !== 'all' ? { city } : {}),
      ...(category !== 'all' ? { category } : {}),
      ...(search.trim() ? { search: search.trim() } : {}),
      ...(intent ? { intent } : {}),
      ...(parking ? { parking: true } : {}),
      ...(wifi ? { wifi: true } : {}),
      ...(maxPrice !== undefined ? { maxPrice } : {}),
    }),
    [city, category, search, intent, parking, wifi, maxPrice]
  );

  // Sync URL query params
  useEffect(() => {
    const next = new URLSearchParams();
    if (search.trim()) next.set('search', search.trim());
    if (category !== 'all') next.set('category', category);
    if (city !== 'all') next.set('city', city);
    if (intent) next.set('intent', intent);
    if (maxPrice !== undefined) next.set('maxPrice', String(maxPrice));
    if (parking) next.set('parking', 'true');
    if (wifi) next.set('wifi', 'true');
    if (viewMode !== 'list') next.set('view', viewMode);
    setSearchParams(next, { replace: true });
  }, [search, category, city, intent, maxPrice, parking, wifi, viewMode, setSearchParams]);

  // Fetch filtered activities
  useEffect(() => {
    let active = true;
    const ver = ++requestVersion.current;
    setLoading(true);

    const timer = window.setTimeout(() => {
      fetchActivityExplorerData(language, buildApiFilters(1))
        .then((res) => {
          if (!active || ver !== requestVersion.current) return;
          setActivities(res.activities);
          setTotalActivities(res.total);
          setLoadedPage(res.page);
          setHasMore(res.hasMore);
          if (res.categories.length) setAvailableCategories(res.categories);
          if (res.cities.length) setCities(res.cities);
          if (res.mapCities.length) setMapCities(res.mapCities);
        })
        .catch(() => {
          if (!active || ver !== requestVersion.current) return;
          setActivities([]);
        })
        .finally(() => {
          if (active && ver === requestVersion.current) setLoading(false);
        });
    }, 180);

    return () => {
      active = false;
      window.clearTimeout(timer);
    };
  }, [language, buildApiFilters]);

  const loadMore = useCallback(async () => {
    if (loadingMore || !hasMore) return;
    setLoadingMore(true);
    try {
      const res = await fetchActivityExplorerData(language, buildApiFilters(loadedPage + 1));
      setActivities((prev) => {
        const seen = new Set(prev.map((a) => a.id));
        return [...prev, ...res.activities.filter((a) => !seen.has(a.id))];
      });
      setLoadedPage(res.page);
      setHasMore(res.hasMore);
    } finally {
      setLoadingMore(false);
    }
  }, [loadingMore, hasMore, language, buildApiFilters, loadedPage]);

  const resetFilters = useCallback(() => {
    setSearch('');
    setCategory('all');
    setCity('all');
    setIntent('');
    setMaxPrice(undefined);
    setParking(false);
    setWifi(false);
  }, []);

  const activeFiltersCount = useMemo(
    () =>
      [
        Boolean(search.trim()),
        category !== 'all',
        city !== 'all',
        Boolean(intent),
        maxPrice !== undefined,
        parking,
        wifi,
      ].filter(Boolean).length,
    [search, category, city, intent, maxPrice, parking, wifi]
  );

  return {
    activities,
    availableCategories,
    cities,
    mapCities,
    totalActivities,
    loading,
    loadingMore,
    hasMore,
    activeFiltersCount,
    filters: {
      search,
      category,
      city,
      intent,
      maxPrice,
      parking,
      wifi,
      viewMode,
    } satisfies ExplorerFilterValues,
    setSearch,
    setCategory,
    setCity,
    setIntent,
    setMaxPrice,
    setParking,
    setWifi,
    setViewMode,
    loadMore,
    resetFilters,
  };
}
