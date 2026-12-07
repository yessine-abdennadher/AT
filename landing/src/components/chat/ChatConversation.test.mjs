import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('H1 - ChatConversation.tsx respecte contrat Web complet (introText, RTL, feedback, timeout 18s, Idempotency-Key, 1-Tap)', () => {
  const src = readFileSync(new URL('./ChatConversation.tsx', import.meta.url), 'utf8');

  assert.ok(src.includes('introText'), 'Doit supporter metadata.introText');
  assert.ok(src.includes('dir={/[\\u0600-\\u06FF]/'), 'Doit appliquer RTL automatique par message arabe');
  assert.ok(src.includes('/chat/feedback'), 'Doit envoyer le feedback vers /chat/feedback');
  assert.ok(src.includes('ThumbsUp') && src.includes('ThumbsDown'), 'Doit utiliser lucide-react ThumbsUp/ThumbsDown');
  assert.ok(src.includes('AbortController') && src.includes('18000'), 'Doit appliquer un timeout 18s sur /chat/send');
  assert.ok(src.includes('Idempotency-Key'), 'Doit envoyer Idempotency-Key');
  assert.ok(src.includes('https://wa.me/'), 'Doit proposer le lien WhatsApp 1-Tap');
  assert.ok(src.includes('https://www.google.com/maps/search/'), 'Doit proposer le lien Itinéraire GPS 1-Tap');
});
