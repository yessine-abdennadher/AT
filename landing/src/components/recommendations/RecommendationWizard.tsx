import React from 'react';
import {
  Clock,
  Moon,
  Calendar,
  User,
  Heart,
  Users,
  Home,
  Gift,
  DollarSign,
  CreditCard,
  Gem,
  MapPin,
  Utensils,
  Gamepad2,
  Compass,
  Flame,
  Sparkles,
  ArrowLeft,
  ArrowRight,
  Check,
  Search,
} from 'lucide-react';
import type { RecommendationFilters } from '../../services/recommendationService';
import { useLanguage } from '../../context/LanguageContext';
import { TUNISIAN_CITIES } from '../../data/cities';

interface RecommendationWizardProps {
  filters: RecommendationFilters;
  onFilterChange: (key: keyof RecommendationFilters, value: any) => void;
  onComplete: () => void;
  onSkipAll: () => void;
}

interface WizardOption {
  value: any;
  label: string;
  sublabel: string;
  icon: React.ReactNode;
}

interface WizardStep {
  id: string;
  title: string;
  subtitle: string;
  options: WizardOption[];
  currentVal: any;
  onSelect: (val: any) => void;
}

export const RecommendationWizard: React.FC<RecommendationWizardProps> = ({
  filters,
  onFilterChange,
  onComplete,
  onSkipAll,
}) => {
  const { language, isRTL } = useLanguage();
  const [currentStep, setCurrentStep] = React.useState(0);

  const STEPS: WizardStep[] = [
    {
      id: 'when',
      title: language === 'ar' ? 'وقتاش ناوي تخرج؟' : 'C’est pour quand ?',
      subtitle:
        language === 'ar'
          ? 'حدد وقت الخرجة باش نقترحوا عليك أماكن متلائمة تماماً'
          : 'Dites-nous quand vous comptez sortir pour adapter les horaires et l’ambiance.',
      options: [
        {
          value: 'now',
          label: language === 'ar' ? 'توّا حالا · Maintenant' : 'Tout de suite / Maintenant',
          sublabel:
            language === 'ar'
              ? 'أماكن مفتوحة حالياً، تكييف وشغال بالكهرباء'
              : 'Ouvert en direct, climatisation et groupe secours vérifiés',
          icon: <Clock size={26} aria-hidden="true" />,
        },
        {
          value: 'tonight',
          label: language === 'ar' ? 'الليلة · Ce soir' : 'Ce soir (après 19h)',
          sublabel:
            language === 'ar'
              ? 'سهرات لايف، عشاء، قعدات ليلية و أجواء هادئة'
              : 'Dîners, musique live, terrasses nocturnes et lounges',
          icon: <Moon size={26} aria-hidden="true" />,
        },
        {
          value: 'weekend',
          label: language === 'ar' ? 'الويكاند · Ce week-end' : 'Ce week-end / Plus tard',
          sublabel:
            language === 'ar'
              ? 'برامج كاملة، ترفيه، بحر وخرجات مع العائلة والأصحاب'
              : 'Grands loisirs, parcs, plein air, brunchs et détente',
          icon: <Calendar size={26} aria-hidden="true" />,
        },
      ],
      currentVal: filters.when || 'now',
      onSelect: (val: string) => onFilterChange('when', val),
    },
    {
      id: 'group',
      title: language === 'ar' ? 'مع شكون خارج؟' : 'Avec qui sortez-vous ?',
      subtitle:
        language === 'ar'
          ? 'اختر الرفقة باش نقترحوا عليك الأماكن المناسبة'
          : 'Sélectionnez votre compagnie pour adapter l’ambiance et l’espace.',
      options: [
        {
          value: 'Solo',
          label: language === 'ar' ? 'وحدك · Solo' : 'Solo / En solo',
          sublabel:
            language === 'ar'
              ? 'قعدة رايقة للراحة أو الخدمة'
              : 'Moment pour soi, lecture ou travail au calme',
          icon: <User size={26} aria-hidden="true" />,
        },
        {
          value: 'Couple',
          label: language === 'ar' ? 'ثنائي · Couple' : 'En couple',
          sublabel:
            language === 'ar'
              ? 'جو رومانسي وهادئ لشخصين'
              : 'Ambiance intime, romantique et chaleureuse',
          icon: <Heart size={26} aria-hidden="true" />,
        },
        {
          value: 'Amis',
          label: language === 'ar' ? 'صحاب · Amis' : 'Entre potes / Amis',
          sublabel:
            language === 'ar'
              ? 'حماس وضحك وأجواء احتفالية'
              : 'Jeux, rires, chicha et discussions animées',
          icon: <Users size={26} aria-hidden="true" />,
        },
        {
          value: 'Famille',
          label: language === 'ar' ? 'عائلة · Famille' : 'En famille',
          sublabel:
            language === 'ar'
              ? 'فضاء مناسب للصغار والكبار'
              : 'Espaces sécurisés, spacieux et menus enfants',
          icon: <Home size={26} aria-hidden="true" />,
        },
      ],
      currentVal: filters.group,
      onSelect: (val: string) => onFilterChange('group', val),
    },
    {
      id: 'budget',
      title: language === 'ar' ? 'شنوّة الميزانية للشخص؟' : 'Quel est votre budget par personne ?',
      subtitle:
        language === 'ar'
          ? 'معدل الصرف التقريبي للشخص الواحد'
          : 'Estimation du ticket moyen souhaité par personne.',
      options: [
        {
          value: 10,
          label: '< 10 DT · Éco',
          sublabel:
            language === 'ar'
              ? 'قهوة أو عصير أو خرجة خفيفة'
              : 'Café, citronnade fraîche ou sortie douce',
          icon: <Gift size={26} aria-hidden="true" />,
        },
        {
          value: 30,
          label: '10 – 30 DT · Sortie Standard',
          sublabel:
            language === 'ar'
              ? 'وجبة خفيفة، بيتزا أو نشاط'
              : 'Déjeuner, formule goûter ou séance de jeu',
          icon: <DollarSign size={26} aria-hidden="true" />,
        },
        {
          value: 50,
          label: '30 – 50 DT · Confort & Resto',
          sublabel:
            language === 'ar'
              ? 'مطعم مريح أو نشاط ترفيهي كامل'
              : 'Bon restaurant, soirée ou pack loisirs',
          icon: <CreditCard size={26} aria-hidden="true" />,
        },
        {
          value: 999,
          label: '+ 50 DT · Premium / VIP',
          sublabel:
            language === 'ar'
              ? 'تجربة فاخرة وأرقى الأماكن'
              : 'Gastronomie raffinée, spa ou cadre d’exception',
          icon: <Gem size={26} aria-hidden="true" />,
        },
      ],
      currentVal: filters.budgetMax,
      onSelect: (val: number) => onFilterChange('budgetMax', val === 999 ? undefined : val),
    },
    {
      id: 'city',
      title: language === 'ar' ? 'في أي ولاية أو مدينة؟' : 'Dans quelle ville êtes-vous ?',
      subtitle:
        language === 'ar'
          ? 'حدد المدينة للتركيز على الأماكن الأقرب ليك'
          : 'Sélectionnez votre destination ou découvrez toute la Tunisie.',
      options: [
        {
          value: '',
          label: language === 'ar' ? 'كامل تراب تونس' : 'Toute la Tunisie',
          sublabel: language === 'ar' ? 'اكتشف أفضل الأماكن في كل المدن' : 'Toutes destinations confondues',
          icon: <Compass size={26} aria-hidden="true" />,
        },
        ...TUNISIAN_CITIES.slice(0, 7).map((c) => ({
          value: c,
          label: c,
          sublabel: language === 'ar' ? `أماكن مميزة في ${c}` : `Les meilleures adresses à ${c}`,
          icon: <MapPin size={26} aria-hidden="true" />,
        })),
      ],
      currentVal: filters.city || '',
      onSelect: (val: string) => onFilterChange('city', val || undefined),
    },
    {
      id: 'category',
      title: language === 'ar' ? 'شنوّة نوع النشاط اللي تحبو؟' : 'Quelle est votre envie d’activité ?',
      subtitle:
        language === 'ar'
          ? 'المود والجو العام اللي تحب تعيشو'
          : 'Choisissez la thématique de votre sortie.',
      options: [
        {
          value: 'food',
          label: language === 'ar' ? 'ماكلة وقعدة · Food' : 'Cafés, Restos & Salons de thé',
          sublabel:
            language === 'ar'
              ? 'فطور صباح، قعدة رايقة ومطاعم مميزة'
              : 'Brunchs, pauses café, burgers et gastronomie',
          icon: <Utensils size={26} aria-hidden="true" />,
        },
        {
          value: 'fun',
          label: language === 'ar' ? 'ألعاب وترفيه · Fun' : 'Loisirs, Cinéma & Jeux',
          sublabel:
            language === 'ar'
              ? 'بولينغ، سينما، أركيد و إسكيب غيم'
              : 'Bowling, billard, cinéma, escape game',
          icon: <Gamepad2 size={26} aria-hidden="true" />,
        },
        {
          value: 'outdoor',
          label: language === 'ar' ? 'طبيعة وبحر · Outdoor' : 'Plein Air, Mer & Nature',
          sublabel:
            language === 'ar'
              ? 'هواء نقي، بحر و مساحات مفتوحة'
              : 'Terrasses au soleil, promenades et bord de mer',
          icon: <Compass size={26} aria-hidden="true" />,
        },
        {
          value: 'sport',
          label: language === 'ar' ? 'حركة ونشاط · Sport' : 'Sport, Fitness & Adrénaline',
          sublabel:
            language === 'ar'
              ? 'كارتينغ، بادل، مغامرة وحركة'
              : 'Karting, padel, parcs d’aventure et défis',
          icon: <Flame size={26} aria-hidden="true" />,
        },
        {
          value: 'creative',
          label: language === 'ar' ? 'فن وثقافة · Culture' : 'Culture, Patrimoine & Découverte',
          sublabel:
            language === 'ar'
              ? 'متاحف، معالم ومسارح فنية'
              : 'Médinas historiques, galeries et spectacles',
          icon: <Sparkles size={26} aria-hidden="true" />,
        },
      ],
      currentVal: filters.category,
      onSelect: (val: string) => onFilterChange('category', val),
    },
  ];

  const step = STEPS[currentStep];
  const progressPercent = ((currentStep + 1) / STEPS.length) * 100;

  const handleNext = () => {
    if (currentStep < STEPS.length - 1) {
      setCurrentStep((prev) => prev + 1);
    } else {
      onComplete();
    }
  };

  const handlePrev = () => {
    if (currentStep > 0) {
      setCurrentStep((prev) => prev - 1);
    }
  };

  return (
    <div className="rec-wizard-wrapper">
      <div className="rec-wizard-card">
        {/* Barre de progression */}
        <div className="rec-stepper-bar-container">
          <div className="rec-stepper-info">
            <span className="rec-stepper-step-pill">
              {language === 'ar'
                ? `المرحلة ${currentStep + 1} من ${STEPS.length}`
                : `Étape ${currentStep + 1} sur ${STEPS.length}`}
            </span>
            <span>{Math.round(progressPercent)}%</span>
          </div>
          <div className="rec-stepper-track">
            <div className="rec-stepper-fill" style={{ width: `${progressPercent}%` }} />
          </div>
        </div>

        {/* Titre & Question */}
        <div className="rec-step-header">
          <h2 className="rec-step-title">{step.title}</h2>
          <p className="rec-step-subtitle">{step.subtitle}</p>
        </div>

        {/* Grille des cartes de choix */}
        <div className="rec-options-grid">
          {step.options.map((opt) => {
            const isSelected =
              step.currentVal !== undefined &&
              (step.currentVal === opt.value ||
                (opt.value === 999 && step.currentVal === undefined));

            return (
              <div
                key={String(opt.value)}
                role="button"
                tabIndex={0}
                className={`rec-choice-card ${isSelected ? 'is-selected' : ''}`}
                onClick={() => {
                  step.onSelect(opt.value as any);
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    step.onSelect(opt.value as any);
                  }
                }}
                aria-label={opt.label}
              >
                {isSelected && (
                  <div className="rec-choice-check">
                    <Check size={14} aria-hidden="true" />
                  </div>
                )}
                <div className="rec-choice-icon-wrap">{opt.icon}</div>
                <div className="rec-choice-label">{opt.label}</div>
                <div className="rec-choice-sublabel">{opt.sublabel}</div>
              </div>
            );
          })}
        </div>

        {/* Barre de navigation inférieure */}
        <div className="rec-wizard-nav">
          {currentStep > 0 ? (
            <button
              type="button"
              className="rec-nav-btn prev"
              onClick={handlePrev}
            >
              {isRTL ? <ArrowRight size={18} aria-hidden="true" /> : <ArrowLeft size={18} aria-hidden="true" />}
              <span>{language === 'ar' ? 'السابق' : 'Précédent'}</span>
            </button>
          ) : (
            <button
              type="button"
              className="rec-skip-btn"
              onClick={onSkipAll}
            >
              {language === 'ar' ? 'تخطي وعرض كل الأماكن مباشرة' : 'Passer et voir tout directement'}
            </button>
          )}

          <button
            type="button"
            className="rec-nav-btn next"
            onClick={handleNext}
          >
            <span>
              {currentStep === STEPS.length - 1
                ? language === 'ar'
                  ? 'عرض النتائج المخصصة'
                  : 'Voir mes recommandations'
                : language === 'ar'
                ? 'التالي'
                : 'Étape suivante'}
            </span>
            {currentStep === STEPS.length - 1 ? (
              <Search size={18} aria-hidden="true" />
            ) : isRTL ? (
              <ArrowLeft size={18} aria-hidden="true" />
            ) : (
              <ArrowRight size={18} aria-hidden="true" />
            )}
          </button>
        </div>
      </div>
    </div>
  );
};
