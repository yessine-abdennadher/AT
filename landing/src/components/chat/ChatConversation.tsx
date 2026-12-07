import { useEffect, useMemo, useState, type FormEvent } from 'react';
import { Award, Calendar, Compass, MapPin, MessageCircle, Navigation, Send, Star, Tag, ThumbsDown, ThumbsUp, Zap } from 'lucide-react';
import { useLanguage } from '../../context/LanguageContext';
import { ApiError, apiRequest } from '../../services/apiClient';

interface ChatCardItem {
  id: string;
  name: string;
  category?: string;
  city?: string;
  address?: string;
  rating?: number | null;
  priceLevel?: string | number;
  powerConfirmed?: boolean;
  reviewsCount?: number;
  whatsapp?: string | null;
  coordinates?: { latitude: number; longitude: number } | null;
  loyaltyProgram?: { isActive: boolean; requiredStamps?: number; rewardLabel?: string } | null;
  promotion?: { isPromo: boolean; promoLabel?: string; discountPercent?: number } | null;
  events?: Array<{ title?: string; date?: string }>;
}

interface OutingPlanStep {
  stepIndex?: number;
  category: string;
  activity?: ChatCardItem | null;
  status?: string;
}

interface ChatActionButton {
  label: string;
  actionType: string;
}

interface ChatMessage {
  id: string;
  backendId?: string;
  text: string;
  introText?: string;
  role: 'user' | 'assistant';
  suggestions?: string[];
  cards?: ChatCardItem[];
  planSteps?: OutingPlanStep[];
  actionButtons?: ChatActionButton[];
}

interface ChatSession {
  sessionId: string;
  sessionToken: string;
}

interface StoredChatSession extends ChatSession {
  title: string;
  updatedAt?: string;
}

interface BackendChatMessage {
  _id?: string;
  id?: string;
  sender?: string;
  role?: string;
  text?: string;
  suggestions?: string[];
  metadata?: {
    introText?: string;
    cards?: ChatCardItem[];
    planSteps?: OutingPlanStep[];
    actionButtons?: ChatActionButton[];
  };
}

const HISTORY_STORAGE_KEY = 'tfarhida-chat-sessions';
const ACTIVE_SESSION_STORAGE_KEY = 'tfarhida-chat-session';
const MAX_STORED_SESSIONS = 20;

function readStoredSessions(): StoredChatSession[] {
  try {
    const records = JSON.parse(localStorage.getItem(HISTORY_STORAGE_KEY) || '[]') as StoredChatSession[];
    return Array.isArray(records)
      ? records.filter((record) => record?.sessionId && record?.sessionToken).slice(0, MAX_STORED_SESSIONS)
      : [];
  } catch {
    return [];
  }
}

function readActiveSession(): ChatSession | null {
  try {
    const value = JSON.parse(localStorage.getItem(ACTIVE_SESSION_STORAGE_KEY) || 'null') as ChatSession | null;
    return value?.sessionId && value?.sessionToken ? value : null;
  } catch {
    return null;
  }
}

function mapMessages(items: BackendChatMessage[] = []): ChatMessage[] {
  return items
    .map((item, index) => ({
      id: item._id || item.id || `${index}-${item.sender || item.role || 'bot'}`,
      backendId: item._id || item.id,
      text: item.text || '',
      introText: item.metadata?.introText,
      role: (item.sender === 'user' || item.role === 'user' ? 'user' : 'assistant') as ChatMessage['role'],
      suggestions: Array.isArray(item.suggestions) ? item.suggestions : undefined,
      cards: Array.isArray(item.metadata?.cards) ? item.metadata?.cards : undefined,
      planSteps: Array.isArray(item.metadata?.planSteps) ? item.metadata?.planSteps : undefined,
      actionButtons: Array.isArray(item.metadata?.actionButtons) ? item.metadata?.actionButtons : undefined,
    }))
    .filter((item) => item.text);
}

export function ChatConversation({ inputId, autoFocus = false }: { inputId: string; autoFocus?: boolean }) {
  const { t, language } = useLanguage();
  const [session, setSession] = useState<ChatSession | null>(() => readActiveSession());
  const [storedSessions, setStoredSessions] = useState<StoredChatSession[]>(readStoredSessions);
  const [showHistory, setShowHistory] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [draft, setDraft] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [coords, setCoords] = useState<{ latitude: number; longitude: number } | null>(null);
  const [feedbackByMessageId, setFeedbackByMessageId] = useState<Record<string, 'up' | 'down'>>({});

  const submitFeedback = async (message: ChatMessage, rating: 'up' | 'down') => {
    if (!session) return;
    const messageId = message.backendId || message.id;
    setFeedbackByMessageId((prev) => ({ ...prev, [message.id]: rating }));
    try {
      await apiRequest('/chat/feedback', {
        method: 'POST',
        headers: { 'X-Chat-Session-Token': session.sessionToken },
        body: JSON.stringify({ sessionId: session.sessionId, messageId, rating }),
      });
    } catch {
      setFeedbackByMessageId((prev) => {
        const next = { ...prev };
        delete next[message.id];
        return next;
      });
    }
  };

  const saveSessionToHistory = (nextSession: ChatSession, title?: string) => {
    setStoredSessions((current) => {
      const previous = current.find((item) => item.sessionId === nextSession.sessionId);
      const entry: StoredChatSession = {
        ...nextSession,
        title: previous?.title || title || '',
        updatedAt: new Date().toISOString(),
      };
      const next = [entry, ...current.filter((item) => item.sessionId !== nextSession.sessionId)].slice(
        0,
        MAX_STORED_SESSIONS
      );
      localStorage.setItem(HISTORY_STORAGE_KEY, JSON.stringify(next));
      return next;
    });
  };

  const historyItems = useMemo(
    () =>
      session && !storedSessions.some((item) => item.sessionId === session.sessionId)
        ? [{ ...session, title: '' }, ...storedSessions]
        : storedSessions,
    [session, storedSessions]
  );

  const activeSuggestions = useMemo(() => {
    const lastBot = [...messages].reverse().find((m) => m.role === 'assistant');
    return lastBot?.suggestions || [];
  }, [messages]);

  useEffect(() => {
    if (!session) return;
    let alive = true;
    apiRequest<{ messages?: BackendChatMessage[] }>(`/chat/history/${encodeURIComponent(session.sessionId)}`, {
      headers: { 'X-Chat-Session-Token': session.sessionToken },
    })
      .then((result) => {
        if (alive) setMessages(mapMessages(result.messages));
      })
      .catch(() => {
        if (alive) {
          localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
          setSession(null);
        }
      });
    return () => {
      alive = false;
    };
  }, [session]);

  const requestBrowserLocation = (): Promise<{ latitude: number; longitude: number } | null> =>
    new Promise((resolve) => {
      if (typeof navigator === 'undefined' || !navigator.geolocation) {
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const nextCoords = { latitude: pos.coords.latitude, longitude: pos.coords.longitude };
          setCoords(nextCoords);
          resolve(nextCoords);
        },
        () => resolve(null),
        { timeout: 5000 }
      );
    });

  const ensureSession = async (hasGpsFlag = Boolean(coords)) => {
    if (session) return session;
    const result = await apiRequest<{
      session?: { sessionId?: string; messages?: BackendChatMessage[] };
      sessionToken?: string;
    }>('/chat/session', {
      method: 'POST',
      body: JSON.stringify({ language, hasGps: hasGpsFlag }),
    });
    if (!result.session?.sessionId || !result.sessionToken) throw new Error(t('assistant.error'));
    const created: ChatSession = { sessionId: result.session.sessionId, sessionToken: result.sessionToken };
    localStorage.setItem(ACTIVE_SESSION_STORAGE_KEY, JSON.stringify(created));
    saveSessionToHistory(created);
    setSession(created);
    setMessages(mapMessages(result.session.messages));
    return created;
  };

  const sendText = async (rawText: string) => {
    let text = rawText.trim();
    if (!text || busy) return;

    const isGpsTrigger = /activer position|khaddem gps|enable gps|تفعيل الموقع/i.test(text);
    let activeCoords = coords;
    if (isGpsTrigger) {
      activeCoords = await requestBrowserLocation();
      text = activeCoords
        ? language === 'ar'
          ? 'أماكن قريبة مني'
          : language === 'en'
          ? 'Near me'
          : 'Sorties autour de moi'
        : language === 'ar'
        ? 'خروجات'
        : language === 'en'
        ? 'Outings'
        : 'Sorties';
    }

    setDraft('');
    setError('');
    setBusy(true);
    try {
      const current = await ensureSession(Boolean(activeCoords));
      const idemKey = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
      const controller = new AbortController();
      const timeoutId = window.setTimeout(() => controller.abort(), 18000);
      let response: { reply?: BackendChatMessage };
      try {
        response = await apiRequest<{ reply?: BackendChatMessage }>('/chat/send', {
          method: 'POST',
          signal: controller.signal,
          headers: {
            'X-Chat-Session-Token': current.sessionToken,
            'Idempotency-Key': idemKey,
          },
          body: JSON.stringify({
            sessionId: current.sessionId,
            text,
            lang: language,
            hasGps: Boolean(activeCoords),
            coords: activeCoords,
          }),
        });
      } finally {
        window.clearTimeout(timeoutId);
      }
      if (!response.reply?.text) throw new Error(t('assistant.error'));
      saveSessionToHistory(current, text.slice(0, 64));
      setMessages((items) => [
        ...items,
        { id: `${Date.now()}-u`, text, role: 'user' },
        ...mapMessages([response.reply as BackendChatMessage]).map((message) => ({
          ...message,
          id: message.backendId || `${Date.now()}-a`,
        })),
      ]);
    } catch (cause) {
      setDraft(text);
      if (cause instanceof ApiError && cause.status === 404) {
        localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
        setSession(null);
        setMessages([]);
        setError(t('assistant.sessionExpired'));
        return;
      }
      setError(cause instanceof Error ? cause.message : t('assistant.error'));
    } finally {
      setBusy(false);
    }
  };

  const submit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    await sendText(draft);
  };

  const reset = () => {
    if (session) {
      saveSessionToHistory(session, messages.find((message) => message.role === 'user')?.text.slice(0, 64));
    }
    localStorage.removeItem(ACTIVE_SESSION_STORAGE_KEY);
    setSession(null);
    setMessages([]);
    setDraft('');
    setError('');
    setShowHistory(false);
  };

  const resumeSession = (record: StoredChatSession) => {
    localStorage.setItem(
      ACTIVE_SESSION_STORAGE_KEY,
      JSON.stringify({ sessionId: record.sessionId, sessionToken: record.sessionToken })
    );
    setSession({ sessionId: record.sessionId, sessionToken: record.sessionToken });
    setMessages([]);
    setError('');
    setShowHistory(false);
  };

  const formattedDate = (date?: string) =>
    date
      ? new Intl.DateTimeFormat(language === 'ar' ? 'ar' : language === 'en' ? 'en' : 'fr', {
          dateStyle: 'short',
          timeStyle: 'short',
        }).format(new Date(date))
      : '';

  return (
    <>
      <div className="chat-toolbar">
        <button type="button" aria-expanded={showHistory} onClick={() => setShowHistory((value) => !value)}>
          {showHistory ? t('assistant.backToChat') : `${t('assistant.history')} (${historyItems.length})`}
        </button>
        <button
          type="button"
          onClick={() => void requestBrowserLocation()}
          title="GPS"
          style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}
        >
          <Navigation size={14} />
          <span>{coords ? 'GPS actif' : 'GPS'}</span>
        </button>
        <button type="button" onClick={reset}>
          {t('assistant.newChat')}
        </button>
      </div>

      {showHistory ? (
        <div className="chat-history" aria-label={t('assistant.history')}>
          {!historyItems.length && <p className="chat-empty-hint">{t('assistant.emptyHistory')}</p>}
          {historyItems.map((record) => (
            <button type="button" className="chat-history-item" key={record.sessionId} onClick={() => resumeSession(record)}>
              <strong>{record.title || t('assistant.untitledConversation')}</strong>
              {record.updatedAt && <time dateTime={record.updatedAt}>{formattedDate(record.updatedAt)}</time>}
            </button>
          ))}
        </div>
      ) : (
        <div className="chat-messages" aria-live="polite" aria-relevant="additions text">
          {messages.map((message) => (
            <div key={message.id} className={`chat-message-group chat-message-group-${message.role}`}>
              <p
                className={`chat-message chat-message-${message.role}`}
                dir={/[\u0600-\u06FF]/.test((message.cards?.length && message.introText ? message.introText : message.text) || '') ? 'rtl' : 'ltr'}
              >
                {message.cards?.length && message.introText ? message.introText : message.text}
              </p>

              {Array.isArray(message.cards) && message.cards.length > 0 && (
                <div className="chat-cards-grid" style={{ display: 'grid', gap: 8, marginTop: 6 }}>
                  {message.cards.map((card) => (
                    <div
                      key={card.id || card.name}
                      className="chat-activity-card"
                      style={{
                        padding: '10px 12px',
                        borderRadius: 12,
                        border: '1px solid rgba(148,163,184,0.25)',
                        background: 'rgba(15,23,42,0.04)',
                      }}
                    >
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 }}>
                        <strong>{card.name}</strong>
                        {card.rating != null && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, fontSize: 12 }}>
                            <Star size={12} /> {Number(card.rating).toFixed(1)}
                            {card.reviewsCount ? ` (${card.reviewsCount})` : ''}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, fontSize: 12, opacity: 0.85, marginTop: 4 }}>
                        {card.category && <span>{card.category}</span>}
                        {(card.address || card.city) && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3 }}>
                            <MapPin size={12} /> {card.address || card.city}
                          </span>
                        )}
                        {card.priceLevel && <span>{card.priceLevel}</span>}
                        {card.powerConfirmed && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#059669' }}>
                            <Zap size={12} /> Courant confirmé
                          </span>
                        )}
                        {card.loyaltyProgram?.isActive && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#D97706' }}>
                            <Award size={12} /> Fidélité VIP
                          </span>
                        )}
                        {card.promotion?.isPromo && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#059669' }}>
                            <Tag size={12} /> {card.promotion.promoLabel || 'Promo'}
                          </span>
                        )}
                        {card.events && card.events.length > 0 && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 3, color: '#7C3AED' }}>
                            <Calendar size={12} /> {card.events[0].title || 'Event'}
                          </span>
                        )}
                      </div>
                      {(card.whatsapp || (card.coordinates?.latitude && card.coordinates?.longitude)) && (
                        <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, marginTop: 6 }}>
                          {card.whatsapp && (
                            <a
                              href={`https://wa.me/${card.whatsapp.replace(/[^0-9]/g, '')}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#059669', textDecoration: 'none' }}
                            >
                              <MessageCircle size={12} /> WhatsApp
                            </a>
                          )}
                          {card.coordinates?.latitude && card.coordinates?.longitude && (
                            <a
                              href={`https://www.google.com/maps/search/?api=1&query=${card.coordinates.latitude},${card.coordinates.longitude}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12, color: '#2563EB', textDecoration: 'none' }}
                            >
                              <Navigation size={12} /> Itinéraire GPS
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  ))}
                </div>
              )}

              {Array.isArray(message.planSteps) && message.planSteps.length > 0 && (
                <ol className="chat-plan-steps" style={{ marginTop: 6, paddingLeft: 18, fontSize: 13 }}>
                  {message.planSteps.map((step, i) => (
                    <li key={`step-${i}`}>
                      <strong>{step.category}</strong> : {step.activity?.name || '—'}
                    </li>
                  ))}
                </ol>
              )}

              {Array.isArray(message.actionButtons) && message.actionButtons.length > 0 && (
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 6 }}>
                  {message.actionButtons.map((btn, i) => (
                    <button
                      key={`btn-${i}`}
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => void sendText(btn.label)}
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 4, fontSize: 12 }}
                    >
                      <Compass size={12} />
                      <span>{btn.label}</span>
                    </button>
                  ))}
                </div>
              )}

              {message.role === 'assistant' && session && (
                <div style={{ display: 'flex', gap: 6, marginTop: 4 }}>
                  {(['up', 'down'] as const).map((rating) => {
                    const active = feedbackByMessageId[message.id] === rating;
                    return (
                      <button
                        key={rating}
                        type="button"
                        aria-label={rating === 'up' ? 'Utile' : 'Pas utile'}
                        aria-pressed={active}
                        onClick={() => void submitFeedback(message, rating)}
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          padding: '3px 7px',
                          borderRadius: 6,
                          border: '1px solid rgba(148,163,184,0.35)',
                          background: active ? 'rgba(59,130,246,0.16)' : 'transparent',
                          cursor: 'pointer',
                        }}
                      >
                        {rating === 'up' ? <ThumbsUp size={12} /> : <ThumbsDown size={12} />}
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          ))}
          {busy && <p role="status">{t('assistant.thinking')}</p>}
          {!messages.length && !busy && <p className="chat-empty-hint">{t('assistant.placeholder')}</p>}
        </div>
      )}

      {!showHistory && activeSuggestions.length > 0 && (
        <div className="chat-suggestions" style={{ display: 'flex', flexWrap: 'wrap', gap: 6, padding: '6px 0' }}>
          {activeSuggestions.map((sug) => (
            <button
              key={sug}
              type="button"
              className="chat-suggestion-chip"
              onClick={() => void sendText(sug)}
              disabled={busy}
              style={{
                padding: '4px 10px',
                borderRadius: 999,
                border: '1px solid rgba(148,163,184,0.35)',
                fontSize: 12,
                cursor: 'pointer',
              }}
            >
              {sug}
            </button>
          ))}
        </div>
      )}

      {error && (
        <p role="alert" className="chat-error">
          {error}
        </p>
      )}
      <form className="chat-composer" onSubmit={submit}>
        <label className="sr-only" htmlFor={inputId}>
          {t('assistant.placeholder')}
        </label>
        <input
          id={inputId}
          autoFocus={autoFocus}
          value={draft}
          maxLength={1000}
          onChange={(event) => setDraft(event.target.value)}
          placeholder={t('assistant.placeholder')}
        />
        <button type="submit" disabled={busy || !draft.trim()} style={{ display: 'inline-flex', alignItems: 'center', gap: 4 }}>
          <Send size={14} />
          <span>{t('assistant.send')}</span>
        </button>
      </form>
    </>
  );
}
