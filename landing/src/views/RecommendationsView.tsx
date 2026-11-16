import { useEffect, useState, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Sparkles } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import {
  getRecommendations,
  type RecommendationFilters,
} from '../services/recommendationService';
import { mapBackendToActivity } from '../services/activityApi';
import type { DemoActivity } from '../data/demoActivities';
import {
  RecommendationWizard,
  RecommendationResults,
} from '../components/recommendations';
import '../styles/recommendations-flow.css';

export function RecommendationsView() {
  const { language, isRTL } = useLanguage();
  const [searchParams] = useSearchParams();

  // Initialisation des filtres à partir des paramètres URL ou par défaut
  const [filters, setFilters] = useState<RecommendationFilters>(() => {
    const whenParam = (searchParams.get('when') as any) || undefined;
    const cityParam = searchParams.get('city') || undefined;
    const catParam = searchParams.get('category') || undefined;
    const situationParam = (searchParams.get('situation') as any) || undefined;
    return {
      when: whenParam,
      city: cityParam,
      category: catParam,
      situation: situationParam,
    };
  });

  const [sortBy, setSortBy] = useState<'rating' | 'price' | 'distance'>('rating');
  const [showResults, setShowResults] = useState<boolean>(() => {
    // Si des filtres sont passés dans l'URL, aller directement aux résultats
    return Boolean(
      searchParams.get('city') ||
        searchParams.get('category') ||
        searchParams.get('when') ||
        searchParams.get('situation')
    );
  });

  const [results, setResults] = useState<DemoActivity[]>([]);
  const [page, setPage] = useState(1);
  const [hasMore, setHasMore] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState('');

  // Chargement des recommandations auprès du backend
  const fetchRecs = useCallback(
    async (currentFilters: RecommendationFilters, sort: typeof sortBy, pageNum = 1) => {
      setIsLoading(true);
      setError('');
      try {
        const payload = await getRecommendations(currentFilters, sort, pageNum);
        const mapped = (payload.activities || []).map((activity) =>
          mapBackendToActivity(activity)
        );

        if (pageNum === 1) {
          setResults(mapped);
        } else {
          setResults((prev) => [...prev, ...mapped]);
        }

        setPage(payload.page);
        setHasMore(payload.hasMore);
      } catch (err) {
        setError(err instanceof Error ? err.message : 'Erreur de chargement');
        if (pageNum === 1) setResults([]);
      } finally {
        setIsLoading(false);
      }
    },
    []
  );

  // Déclencher le fetch dès que les résultats sont demandés ou que les filtres changent
  useEffect(() => {
    if (showResults) {
      void fetchRecs(filters, sortBy, 1);
    }
  }, [showResults, filters, sortBy, fetchRecs]);

  const handleFilterChange = (key: keyof RecommendationFilters, value: any) => {
    setFilters((prev) => ({
      ...prev,
      [key]: value,
    }));
  };

  const handleRemoveFilter = (key: keyof RecommendationFilters) => {
    setFilters((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleClearAll = () => {
    setFilters({});
  };

  const handleWizardComplete = () => {
    setShowResults(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSkipAll = () => {
    setFilters({});
    setShowResults(true);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRedoWizard = () => {
    setShowResults(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleLoadMore = () => {
    if (!isLoading && hasMore) {
      void fetchRecs(filters, sortBy, page + 1);
    }
  };

  return (
    <main className="rec-flow-page" dir={isRTL ? 'rtl' : 'ltr'}>
      {/* Héro de Présentation */}
      <section className="rec-hero-header">
        <div className="rec-hero-container">
          <div className="rec-hero-badge">
            <Sparkles size={14} aria-hidden="true" />
            <span>
              {language === 'ar'
                ? 'مساعد الخرجات الذكي · الذكاء الاصطناعي'
                : 'Assistant Intelligent · Recommandations IA'}
            </span>
          </div>

          <h1 className="rec-hero-title">
            {language === 'ar' ? (
              <>
                وين تحب تخرج؟ <span>اقتراحات على كيفك</span>
              </>
            ) : (
              <>
                Trouvez votre sortie idéale, <span>en 1 minute chrono</span>
              </>
            )}
          </h1>

          <p className="rec-hero-subtitle">
            {language === 'ar'
              ? 'أجب عن بضعة أسئلة بسيطة وخلي ذكاء Hamla يلقى ليك أحسن قعدة حسب ميزانيتك، صحابك والطقس الآن.'
              : 'Répondez à quelques questions rapides et laissez l’algorithme Hamla dénicher vos meilleures adresses selon votre budget, votre humeur et la météo en direct.'}
          </p>
        </div>
      </section>

      {/* Message d'erreur éventuel */}
      {error && (
        <div style={{ maxWidth: '860px', margin: '20px auto 0', padding: '12px 20px', borderRadius: '12px', background: 'rgba(239, 68, 68, 0.1)', color: '#EF4444', border: '1px solid rgba(239, 68, 68, 0.2)', textAlign: 'center', fontWeight: 600 }}>
          {error}
        </div>
      )}

      {/* Contenu : Mode Assistant Wizard OU Mode Résultats */}
      {!showResults ? (
        <RecommendationWizard
          filters={filters}
          onFilterChange={handleFilterChange}
          onComplete={handleWizardComplete}
          onSkipAll={handleSkipAll}
        />
      ) : (
        <RecommendationResults
          results={results}
          filters={filters}
          sortBy={sortBy}
          onSortChange={setSortBy}
          onRemoveFilter={handleRemoveFilter}
          onClearAll={handleClearAll}
          onRedoWizard={handleRedoWizard}
          onLoadMore={handleLoadMore}
          hasMore={hasMore}
          isLoading={isLoading}
        />
      )}
    </main>
  );
}

