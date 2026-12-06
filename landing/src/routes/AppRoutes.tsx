import { useEffect, useRef, useState } from 'react';
import { BrowserRouter, Link, Navigate, Outlet, Route, Routes, useLocation, useNavigate, useOutletContext } from 'react-router-dom';
import { Building2 } from 'lucide-react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { Navbar } from '../components/layout/Navbar';
import { Footer } from '../components/layout/Footer';
import { ActivityModal } from '../components/ui/ActivityModal';
import { AuthModal } from '../components/ui/AuthModal';
import { IOSInstallPrompt } from '../components/ui/IOSInstallPrompt';
import { PartnerOnboardingModal } from '../components/ui/PartnerOnboardingModal';
import { ClientHomeView } from '../views/ClientHomeView';
import { PartnerPortalView } from '../views/PartnerPortalView';
import { ActivityDetailView } from '../views/ActivityDetailView';
import { FavoritesView } from '../views/FavoritesView';
import { ProfileView } from '../views/ProfileView';
import { RecommendationsView } from '../views/RecommendationsView';
import { PartnerDashboardView } from '../views/PartnerDashboardView';
import { AdminDashboardView } from '../views/AdminDashboardView';
import { ExplorerView } from '../views/ExplorerView';
import { PromoDetailView } from '../views/PromoDetailView';
import { EventDetailView } from '../views/EventDetailView';
import { AboutView } from '../views/AboutView';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import type { DemoActivity } from '../data/demoActivities';

function PartnerDashboardRoute({ tab = 'overview' }: { tab?: 'overview' | 'venues' | 'performances' }) {
  const { user, status, openAuth } = useAuth();
  const { t } = useLanguage();
  if (status === 'loading') return <section className="partner-access"><p>{t('partnerDashboard.loading')}</p></section>;
  if (user?.role !== 'partner') return <section className="partner-access">
    <div className="partner-access-card"><Building2 aria-hidden="true" size={28} /><h1>{t('partnerDashboard.accessTitle')}</h1><p>{t('partnerDashboard.accessDescription')}</p>
      {user ? <Link className="partner-primary-button" to="/partenaire">{t('partnerDashboard.partnerPage')}</Link> : <button className="partner-primary-button" onClick={() => openAuth('login')}>{t('partnerDashboard.login')}</button>}
    </div>
  </section>;
  return <PartnerDashboardView activeTab={tab} />;
}

gsap.registerPlugin(ScrollTrigger);

function SiteLayout() {
  const location = useLocation();
  const navigate = useNavigate();
  const { openAuth, reloadUser } = useAuth();
  const [selectedActivity, setSelectedActivity] = useState<DemoActivity | null>(null);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [selectedPlan, setSelectedPlan] = useState<'standard' | 'pro' | 'premium'>('pro');
  const mainRef = useRef<HTMLDivElement>(null);
  const isPartnerView = location.pathname.startsWith('/partenaire');

  useEffect(() => {
    if (window.location.hash === '#/partenaire') navigate('/partenaire', { replace: true });
  }, [navigate]);

  useEffect(() => {
    const root = mainRef.current;
    if (!root) return;

    const mm = gsap.matchMedia();
    const animated = new WeakSet<HTMLElement>();

    mm.add('(prefers-reduced-motion: no-preference)', () => {
      const animateSection = (section: HTMLElement, isInitialFirst = false) => {
        if (animated.has(section)) return;
        animated.add(section);

        const rect = section.getBoundingClientRect();
        const inViewportNow = rect.top < window.innerHeight * 0.92;

        if (isInitialFirst || inViewportNow) {
          gsap.fromTo(
            section,
            { opacity: 0, y: 24 },
            {
              opacity: 1,
              y: 0,
              duration: 0.6,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
            }
          );
          return;
        }

        gsap.fromTo(
          section,
          { opacity: 0, y: 30 },
          {
            opacity: 1,
            y: 0,
            duration: 0.65,
            ease: 'power3.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: section,
              start: 'top 88%',
              once: true,
            },
          }
        );
      };

      const scanSections = () => {
        const sections = Array.from(root.querySelectorAll<HTMLElement>('main section'));
        sections.forEach((section, index) => animateSection(section, index === 0));
        ScrollTrigger.refresh();
      };

      scanSections();

      const observer = new MutationObserver(() => {
        scanSections();
      });
      observer.observe(root, { childList: true, subtree: true });

      return () => {
        observer.disconnect();
      };
    });

    return () => mm.revert();
  }, [location.pathname]);

  const handleSwitchView = (view: 'client' | 'partner') => navigate(view === 'partner' ? '/partenaire' : '/');
  const handleExplore = () => {
    if (isPartnerView) navigate('/#explorer');
    else document.getElementById('explorer')?.scrollIntoView({ behavior: 'smooth' });
  };
  const handleSelectPlan = (plan: 'standard' | 'pro' | 'premium') => {
    setSelectedPlan(plan);
    setIsOnboardingOpen(true);
  };

  return (
    <div ref={mainRef} className="site-shell">
      <Navbar
        isPartnerView={isPartnerView}
        onToggleView={handleSwitchView}
        onOpenApp={handleExplore}
        onOpenProModal={() => handleSelectPlan('pro')}
        onOpenAuth={() => openAuth('login')}
      />
      <main className="site-main">
        <Outlet context={{ setSelectedActivity, handleExplore, handleSelectPlan, handleSwitchView }} />
      </main>
      <Footer onSwitchView={handleSwitchView} />
      <ActivityModal activity={selectedActivity} onClose={() => setSelectedActivity(null)} />
      <PartnerOnboardingModal isOpen={isOnboardingOpen} onClose={() => setIsOnboardingOpen(false)} initialPlan={selectedPlan} onCompleted={() => {
        setIsOnboardingOpen(false);
        void reloadUser().then((partner) => { if (partner?.role === 'partner') navigate('/partenaire/espace'); });
      }} />
      <AuthModal />
      <IOSInstallPrompt />
    </div>
  );
}

function HomeRoute() {
  const navigate = useNavigate();
  const { handleExplore, handleSwitchView } = useOutletContext<{
    handleExplore: () => void;
    handleSwitchView: (view: 'client' | 'partner') => void;
  }>();
  return (
    <ClientHomeView
      onExploreClick={handleExplore}
      onSelectActivity={(activity) => navigate(`/activites/${encodeURIComponent(activity.id)}`)}
      onSwitchToPartner={() => handleSwitchView('partner')}
    />
  );
}

function PartnerRoute() {
  const { handleSelectPlan, handleSwitchView } = useOutletContext<{
    handleSelectPlan: (plan: 'standard' | 'pro' | 'premium') => void;
    handleSwitchView: (view: 'client' | 'partner') => void;
  }>();
  return <PartnerPortalView onSelectPlan={handleSelectPlan} onOpenOnboarding={(plan) => handleSelectPlan(plan || 'pro')} onBackToClient={() => handleSwitchView('client')} />;
}

function ExplorerRoute() {
  const navigate = useNavigate();
  return <ExplorerView onSelectActivity={(activity) => navigate(`/activites/${encodeURIComponent(activity.id)}`)} />;
}

export function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<SiteLayout />}>
          <Route path="/" element={<HomeRoute />} />
          <Route path="/explorer" element={<ExplorerRoute />} />
          <Route path="/partenaire" element={<PartnerRoute />} />
          <Route path="/partenaire/espace" element={<PartnerDashboardRoute tab="overview" />} />
          <Route path="/partenaire/espace/etablissements" element={<PartnerDashboardRoute tab="venues" />} />
          <Route path="/partenaire/espace/performances" element={<PartnerDashboardRoute tab="performances" />} />
          <Route path="/admin" element={<AdminDashboardView />} />
          <Route path="/activites/:activityId" element={<ActivityDetailView />} />
          <Route path="/promos/:activityId" element={<PromoDetailView />} />
          <Route path="/evenements/:activityId" element={<EventDetailView />} />
          <Route path="/a-propos" element={<AboutView />} />
          <Route path="/favoris" element={<FavoritesView />} />
          <Route path="/profil" element={<ProfileView />} />
          <Route path="/carte" element={<Navigate to="/explorer?view=map" replace />} />
          <Route path="/recommandations" element={<RecommendationsView />} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
