import React from 'react';
import { Link } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { KharjaBotOrb } from '../chat/KharjaBotOrb';
import { ArrowRight, ArrowLeft } from 'lucide-react';
import '../../styles/animated-glow-btn.css';

interface AnimatedGlowRecommendationButtonProps {
  className?: string;
  onClick?: () => void;
}

export const AnimatedGlowRecommendationButton: React.FC<AnimatedGlowRecommendationButtonProps> = ({
  className = '',
  onClick,
}) => {
  const { t, isRTL } = useLanguage();

  return (
    <Link
      to="/recommandations"
      className={`glow-rec-wrapper ${className}`}
      onClick={onClick}
      aria-label={t('discovery.glowBtnTitle')}
    >
      <div className="glow-rec-container">
        {/* Bordure néon pulsée + Reflets d'angle + Shimmer (Parité Mobile AnimatedGlowButton) */}
        <div className="glow-rec-border-pulse" aria-hidden="true" />
        <div className="glow-rec-corner glow-rec-corner-tr" aria-hidden="true" />
        <div className="glow-rec-corner glow-rec-corner-bl" aria-hidden="true" />
        <div className="glow-rec-shimmer" aria-hidden="true" />

        {/* Côté Gauche : Orbe 3D rotatif & Textes */}
        <div className="glow-rec-left">
          <div className="glow-rec-orb-box" aria-hidden="true">
            <div className="glow-rec-orb-inner">
              <KharjaBotOrb size={42} />
            </div>
            <div className="glow-rec-orb-ring" />
          </div>

          <div className="glow-rec-text-col">
            <h3 className="glow-rec-title">
              {t('discovery.glowBtnTitle')}{' '}
              <span className="glow-rec-title-highlight">360°</span>
            </h3>
            <p className="glow-rec-subtitle">{t('discovery.glowBtnSubtitle')}</p>
          </div>
        </div>

        {/* Côté Droit : Pastille Flèche compacte (identique à arrowBox mobile) */}
        <div className="glow-rec-arrow-box" aria-hidden="true">
          {isRTL ? <ArrowLeft size={18} /> : <ArrowRight size={18} />}
        </div>
      </div>
    </Link>
  );
};
