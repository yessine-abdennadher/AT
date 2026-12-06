import React from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';

interface RailScrollControlsProps {
  scrollRef: React.RefObject<HTMLDivElement | null>;
}

export const RailScrollControls: React.FC<RailScrollControlsProps> = ({ scrollRef }) => {
  const { isRTL } = useLanguage();

  const handleScroll = (direction: 'left' | 'right') => {
    const el = scrollRef.current;
    if (!el) return;
    const width = el.clientWidth || 320;
    const delta = direction === 'left' ? -width * 0.75 : width * 0.75;
    el.scrollBy({ left: isRTL ? -delta : delta, behavior: 'smooth' });
  };

  return (
    <div className="discovery-scroll-controls">
      <button
        type="button"
        className="discovery-scroll-btn"
        onClick={() => handleScroll('left')}
        aria-label="Défiler à gauche"
      >
        <ChevronLeft size={18} />
      </button>
      <button
        type="button"
        className="discovery-scroll-btn"
        onClick={() => handleScroll('right')}
        aria-label="Défiler à droite"
      >
        <ChevronRight size={18} />
      </button>
    </div>
  );
};
