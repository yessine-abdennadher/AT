# Plan Complet de Finalisation & Mise en Production — KharjaBot (Tfarhida / ActivityTN)

> **Date** : 2026-12-07
> **Portée** : Backend (`c:\AT\backend`), Mobile (`c:\AT\activitytn`), Web (`c:\AT\landing`)
> **Objectif** : Aligner 100 % le Backend, le Mobile et le Web avant mise en production (P0 + P1 + P2), sans aucun écart de contrat DTO, faille de session, bug de fuseau horaire ou régression linguistique.

---

## 1. État de Synthèse (Avant → Après Complétion)

| Chantier | État après complétion | Fichiers clés |
|---|---|---|
| **Contrat DTO Backend ↔ Mobile** | `metadata.introText`, `powerConfirmed`, `loyaltyProgram`, `whatsapp`, `phone`, `coordinates`, `distanceKm`, `isOpenNow`, champs localisés exposés | [chatCardFormatter.service.js](file:///c:/AT/backend/services/chatbot/shared/chatCardFormatter.service.js), [responseComposer.service.js](file:///c:/AT/backend/services/chatbot/responses/composition/responseComposer.service.js) |
| **Ownership `session.userId`** | Vérifié sur les 4 endpoints (`/session`, `/send`, `/history`, `/feedback`) | `chatSession.controller.js`, `chatMessage.controller.js`, `chatHistory.controller.js`, `chatFeedback.controller.js` |
| **Fuseau horaire `Africa/Tunis`** | `isOpenNow()` utilise `Intl.DateTimeFormat("en-GB", { timeZone: "Africa/Tunis" })` (indépendant du fuseau UTC serveur) | [activityRanker.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityRanker.service.js) |
| **MongoDB `2dsphere` & Événements** | `$nearSphere` avant `.limit(40)`, `events.endDate >= now`, champs tunisiens (`sportsBroadcast`, `powerOutlets`, `kidsArea`, `smokeFree`, `sportTypes`, `district`, `powerBackupMode`, `priceMin`/`priceMax`) | `activityQueryBuilder.service.js`, `activityRepository.mongo.js` |
| **Troncature propre & Plafond 2500** | `ChatSession.js` (`maxlength: 4000`), `outputGuard` (`2500`), `validateChatResponseDto` (`truncateCleanly` à `2500` sur fin de phrase/mot) | [ChatSession.js](file:///c:/AT/backend/models/ChatSession.js), [chatResponseDtoValidator.service.js](file:///c:/AT/backend/services/chatbot/responses/validation/chatResponseDtoValidator.service.js) |
| **Config Prod & Stockage Mobile** | `start: "node server.js"`, `CHAT_SESSION_TOKEN` dans `SecureStore`, `sessionToken: ''` dans `CHAT_CONVERSATION_HISTORY`, `apiConfig.ts` vérifie `https://` dans `getApiBaseUrl()` (sans crash top-level), `m._id \|\| m.id` + `introText` dans les 3 rechargements `useChatbot.ts`, `Idempotency-Key` actif sur Mobile & Web | [package.json](file:///c:/AT/backend/package.json), [storage.ts](file:///c:/AT/activitytn/src/services/storage.ts), [apiConfig.ts](file:///c:/AT/activitytn/src/services/apiConfig.ts), [useChatbot.ts](file:///c:/AT/activitytn/src/components/chatbot/hooks/useChatbot.ts) |
| **NLU Multilingue, `OUT_OF_SCOPE` & RAG** | `tunisianAradarjaDictionary` actif, arbitrage code-switching, retrait `wine`, classifieurs EN/AR/Derja, corpus EN `>= 65`, `PARTNER_*` 4 langues, pluriels ICU, `OUT_OF_SCOPE` 3 zones, RAG hybride (`chatRagResponseGenerator` + `ragGroundingGuard`), guards localisés FR/EN/AR/Derja | `chatTextNormalizer.service.js`, `chatDomainScope.service.js`, `chatRagResponseGenerator.service.js`, `hallucinationGuard.service.js`, `privacyLeakGuard.service.js` |
| **Parité Web & Architecture** | `ChatConversation.tsx` : 👍/👎, `introText`, RTL par message, timeout `18s`, `Idempotency-Key`, WhatsApp/GPS ; `ArchitectureGuard` durci `1/1` | [ChatConversation.tsx](file:///c:/AT/landing/src/components/chat/ChatConversation.tsx), [architectureCheck.js](file:///c:/AT/backend/services/chatbot/benchmarks/architectureCheck.js) |

---

## 2. Points Restants Hors-Code (Opérations de Release / Infra)

1. **Hygiène Git avant tag de release** :
   - Vérifier `git status` et merger les branches validées vers `master` (`AT`) et `main` (`activityFrontend`).
2. **Scaling Multi-Instance (si > 1 conteneur Node)** :
   - Externaliser `withTurnLock`, `idempotencyCache`, `circuitState`, `dynamicResponseStore` vers Redis uniquement lors du passage multi-conteneur.
