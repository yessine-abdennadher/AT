import { useLanguage } from '../context/LanguageContext';
import { ChatConversation } from '../components/chat/ChatConversation';

export function AssistantView() {
  const { t } = useLanguage();
  return (
    <section className="public-page assistant-page">
      <h1>{t('nav.assistant')}</h1>
      <p>{t('assistant.pageIntro')}</p>
      <div className="assistant-fullscreen-shell" style={{ maxWidth: 820, margin: '16px auto' }}>
        <ChatConversation inputId="assistant-page-input" autoFocus />
      </div>
    </section>
  );
}
