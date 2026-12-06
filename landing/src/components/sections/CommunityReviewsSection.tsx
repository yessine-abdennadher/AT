import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { ArrowLeft, ArrowRight, MapPin, Quote, Star } from 'lucide-react';
import { fetchRecentPublicReviews, type RecentPublicReview } from '../../services/activityApi';
import { useLanguage } from '../../context/LanguageContext';
import '../../styles/social-proof.css';

export const CommunityReviewsSection: React.FC = () => {
  const { language, isRTL } = useLanguage();
  const navigate = useNavigate();
  const [reviews, setReviews] = useState<RecentPublicReview[]>([]);
  const [failedAvatars, setFailedAvatars] = useState<Record<string, boolean>>({});

  useEffect(() => {
    let alive = true;
    fetchRecentPublicReviews(9)
      .then((res) => {
        if (alive) setReviews(res.reviews || []);
      })
      .catch(() => {
        if (alive) setReviews([]);
      });
    return () => {
      alive = false;
    };
  }, []);

  if (reviews.length === 0) return null;

  const renderReviewCard = (review: RecentPublicReview, keyPrefix: string, isDuplicate = false) => {
    const authorName = review.userName || review.user?.name || 'Membre Tfarhida';
    const avatarUrl = !failedAvatars[review._id]
      ? review.userAvatar || review.user?.avatar || ''
      : '';
    const initial = authorName.trim().charAt(0).toUpperCase() || 'T';
    const venue = review.activity;
    const venueName = isRTL && venue?.nameAr ? venue.nameAr : venue?.name || 'Établissement';
    const ratingVal = Math.min(5, Math.max(1, Math.round(Number(review.rating || 5))));

    return (
      <article
        key={`${keyPrefix}-${review._id}`}
        className="community-review-card"
        aria-hidden={isDuplicate || undefined}
      >
        <div className="community-review-top">
          <div className="community-review-author">
            {avatarUrl ? (
              <img
                src={avatarUrl}
                alt={isDuplicate ? '' : authorName}
                className="community-review-avatar-img"
                loading="lazy"
                onError={() =>
                  setFailedAvatars((prev) => ({ ...prev, [review._id]: true }))
                }
              />
            ) : (
              <div className="community-review-avatar" aria-hidden="true">
                {initial}
              </div>
            )}
            <div>
              <h3 className="community-review-name">{authorName}</h3>
              <div className="community-review-stars" aria-label={`${ratingVal} / 5`}>
                {Array.from({ length: 5 }).map((_, idx) => (
                  <Star
                    key={idx}
                    size={13}
                    fill={idx < ratingVal ? '#F59E0B' : 'none'}
                    color={idx < ratingVal ? '#F59E0B' : 'var(--border-strong)'}
                    aria-hidden="true"
                  />
                ))}
                <span style={{ marginInlineStart: 4 }}>
                  {Number(review.rating || 5).toFixed(1)}
                </span>
              </div>
            </div>
          </div>
          <Quote
            size={22}
            color="var(--color-primary)"
            style={{ opacity: 0.35 }}
            aria-hidden="true"
          />
        </div>

        <p className="community-review-quote">&laquo; {review.comment} &raquo;</p>

        {venue?._id && (
          <button
            type="button"
            tabIndex={isDuplicate ? -1 : undefined}
            className="community-review-place-btn"
            onClick={() => navigate(`/activites/${encodeURIComponent(venue._id)}`)}
          >
            <span
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 6,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              <MapPin size={13} aria-hidden="true" />
              <span>
                {venueName}
                {venue.city ? ` · ${venue.city}` : ''}
              </span>
            </span>
            {isRTL ? (
              <ArrowLeft size={14} aria-hidden="true" />
            ) : (
              <ArrowRight size={14} aria-hidden="true" />
            )}
          </button>
        )}
      </article>
    );
  };

  return (
    <section className="social-proof-section" dir={isRTL ? 'rtl' : 'ltr'}>
      <div className="container">
        <div className="social-proof-header">
          <h2 className="social-proof-title">
            {language === 'ar' ? (
              <>
                <span>آراء وتجارب </span>
                <span className="text-gradient-tfarhida">مجتمعنا.</span>
              </>
            ) : language === 'en' ? (
              <>
                <span>Real reviews from </span>
                <span className="text-gradient-tfarhida">our community.</span>
              </>
            ) : (
              <>
                <span>Ce que disent </span>
                <span className="text-gradient-tfarhida">nos utilisateurs.</span>
              </>
            )}
          </h2>
          <p className="social-proof-subtitle">
            {language === 'ar'
              ? 'أفضل التقييمات الحقيقية والمعتمدة من زوار الأماكن على تفرهيدة.'
              : language === 'en'
                ? 'Top-rated verified reviews shared after discovering places on Tfarhida.'
                : 'Les meilleurs avis authentiques et modérés publiés après de vraies sorties.'}
          </p>
        </div>

        <div className="community-reviews-marquee">
          <div className="community-reviews-marquee-track">
            {reviews.map((review) => renderReviewCard(review, 'primary', false))}
            {reviews.map((review) => renderReviewCard(review, 'dup', true))}
          </div>
        </div>
      </div>
    </section>
  );
};
