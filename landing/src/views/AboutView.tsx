import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowLeft, ArrowRight, Building2, Compass, ShieldCheck, Sparkles, Zap } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

export const AboutView: React.FC = () => {
  const { language, isRTL } = useLanguage();

  const pillars = [
    {
      icon: ShieldCheck,
      title:
        language === 'ar'
          ? 'أماكن موثوقة ميدانياً'
          : language === 'en'
            ? 'Field-verified venues'
            : 'Adresses vérifiées sur le terrain',
      desc:
        language === 'ar'
          ? 'نتحقق من جودة الأماكن والأسعار والمعلومات لنضمن لك تجربة موثوقة قبل الخروج.'
          : language === 'en'
            ? 'Every venue, price range and amenity is checked so you know what to expect before going out.'
            : 'Chaque établissement, tarif et équipement est vérifié pour vous éviter les mauvaises surprises.',
    },
    {
      icon: Zap,
      title:
        language === 'ar'
          ? 'تواصل مباشر وبدون عمولة'
          : language === 'en'
            ? 'Direct contact, 0% commission'
            : 'Contact direct & 0 % commission',
      desc:
        language === 'ar'
          ? 'تواصل مباشرة عبر الهاتف أو واتساب مع أصحاب الأماكن دون وسطاء أو رسوم إضافية.'
          : language === 'en'
            ? 'Reach venue managers directly via WhatsApp or phone with zero middleman fees.'
            : 'Échangez directement avec les gérants par WhatsApp ou téléphone, sans intermédiaire ni commission.',
    },
    {
      icon: Sparkles,
      title:
        language === 'ar'
          ? 'توصيات ذكية حسب مزاجك'
          : language === 'en'
            ? 'AI tailored to your vibe'
            : 'Recommandations IA sur mesure',
      desc:
        language === 'ar'
          ? 'سواء للدراسة أو السهر أو العائلة، تقترح لك تفرهيدة أفضل الخيارات القريبة منك.'
          : language === 'en'
            ? 'Whether studying, dining or going out with friends, Tfarhida adapts to your budget and mood.'
            : 'Étude, dîner, match ou soirée : Tfarhida s’adapte à votre budget, votre ville et votre ambiance.',
    },
  ];

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <main
      dir={isRTL ? 'rtl' : 'ltr'}
      style={{
        padding: 'calc(var(--nav-height, 74px) + 40px) 0 80px',
        background: 'var(--bg-main)',
        minHeight: 'calc(100vh - 140px)',
      }}
    >
      <div className="container">
        <div style={{ textAlign: 'center', maxWidth: '780px', margin: '0 auto 56px' }}>
          <h1
            style={{
              fontFamily: 'var(--font-display)',
              fontSize: 'clamp(2.3rem, 4.5vw, 3.4rem)',
              fontWeight: 900,
              lineHeight: 1.14,
              letterSpacing: '-0.035em',
              color: 'var(--color-navy)',
              margin: '0 0 18px',
            }}
          >
            {language === 'ar' ? (
              <>
                <span>من نحن في </span>
                <span className="text-gradient-tfarhida">تفرهيدة.</span>
              </>
            ) : language === 'en' ? (
              <>
                <span>About </span>
                <span className="text-gradient-tfarhida">Tfarhida.</span>
              </>
            ) : (
              <>
                <span>À propos de </span>
                <span className="text-gradient-tfarhida">Tfarhida.</span>
              </>
            )}
          </h1>
          <p
            style={{
              fontSize: '1.12rem',
              lineHeight: 1.65,
              color: 'var(--text-secondary)',
              margin: 0,
            }}
          >
            {language === 'ar'
              ? 'منصة تونسية ذكية لاكتشاف أفضل المقاهي والمطاعم والأنشطة الترفيهية والرياضية بسهولة وموثوقية.'
              : language === 'en'
                ? 'A Tunisian discovery platform built to help you find verified cafes, restaurants, sports and leisure spots effortlessly.'
                : 'La plateforme tunisienne conçue pour découvrir facilement les meilleurs cafés, restaurants, loisirs et sorties près de chez vous.'}
          </p>
        </div>

        <div
          style={{
            display: 'grid',
            gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))',
            gap: '20px',
            marginBottom: '48px',
          }}
        >
          {pillars.map((item) => {
            const Icon = item.icon;
            return (
              <article
                key={item.title}
                style={{
                  background: 'var(--bg-card)',
                  border: '1px solid rgba(2, 132, 199, 0.18)',
                  boxShadow: '0 18px 40px -15px rgba(2, 132, 199, 0.08)',
                  borderRadius: '24px',
                  padding: '28px',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px',
                }}
              >
                <div
                  style={{
                    width: '44px',
                    height: '44px',
                    borderRadius: '14px',
                    background: 'rgba(2, 132, 199, 0.12)',
                    color: 'var(--color-primary)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Icon size={22} aria-hidden="true" />
                </div>
                <h2
                  style={{
                    margin: 0,
                    fontSize: '1.15rem',
                    fontWeight: 800,
                    color: 'var(--text-primary)',
                  }}
                >
                  {item.title}
                </h2>
                <p
                  style={{
                    margin: 0,
                    fontSize: '0.95rem',
                    lineHeight: 1.6,
                    color: 'var(--text-secondary)',
                  }}
                >
                  {item.desc}
                </p>
              </article>
            );
          })}
        </div>

        <div
          style={{
            display: 'flex',
            flexWrap: 'wrap',
            justifyContent: 'center',
            gap: '14px',
          }}
        >
          <Link to="/explorer" className="btn btn-primary" style={{ gap: '8px' }}>
            <Compass size={17} aria-hidden="true" />
            <span>
              {language === 'ar'
                ? 'استكشف الأنشطة'
                : language === 'en'
                  ? 'Explore outings'
                  : 'Explorer les sorties'}
            </span>
            <ArrowIcon size={16} aria-hidden="true" />
          </Link>
          <Link to="/partenaire" className="btn btn-secondary" style={{ gap: '8px' }}>
            <Building2 size={17} aria-hidden="true" />
            <span>
              {language === 'ar'
                ? 'فضاء الشركاء'
                : language === 'en'
                  ? 'Partner space'
                  : 'Espace Établissements'}
            </span>
          </Link>
        </div>
      </div>
    </main>
  );
};
