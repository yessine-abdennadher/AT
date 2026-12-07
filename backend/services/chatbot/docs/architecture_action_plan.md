# Plan d'Action & de Correction Complet du Chatbot (Tfarhida AI / KharjaBot)

Ce plan traduit l'[audit architectural](file:///c:/AT/backend/services/chatbot/docs/architecture_audit.md) en lots techniques exécutables, ordonnés par criticité (**Phase 1 → Phase 4**), avec les fichiers cibles, les corrections exactes et les critères de validation.

---

## Vue d'ensemble des Phases

```mermaid
flowchart LR
  P1["Phase 1 (P0) : Données, MongoDB & NLU Critique"] --> P2["Phase 2 (P0/P1) : Contrat API, Mémoire & Mobile"]
  P2 --> P3["Phase 3 (P1) : Multi-Tours, Guards, Réponses & Sécurité"]
  P3 --> P4["Phase 4 (P2/Prod) : ONNX MiniLM, Télémétrie & Nouvelles Capacités"]
```

---

## Phase 1 — Corrections Critiques Backend & NLU (P0)

### Lot 1.1 — Moteur de Recommandation MongoDB & Alignement Schéma `Activity.js`
- [ ] **Supprimer le double filtre `city` cassant l'Arabe et les délégations**
  - Fichier : [activity-recommendation.service.js](file:///c:/AT/backend/services/activity-recommendation.service.js#L93-L123)
  - Action : supprimer `query.city = { $regex: escaped, $options: "i" }` (ligne 98) et s'appuyer uniquement sur `query.$and = [{ $or: cityOr }]`.
- [ ] **Remplacer le `$or` global par un `$and` strict pour les critères durs**
  - Fichier : [activity-recommendation.service.js](file:///c:/AT/backend/services/activity-recommendation.service.js#L131-L188)
  - Action : séparer les filtres durs (`isApproved: true`, `city`, `category`/`type`, `budgetMax`, `hasPromo`, `hasEvent`, `excluded.categories`, `excluded.amenities`, `amenities`) des signaux de scoring souples (`group`, `situation`, `vibes`).
- [ ] **Transmettre tous les filtres depuis le pont chatbot & sécuriser le fallback**
  - Fichiers : [chatRecommendationBridge.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/chatRecommendationBridge.service.js#L29-L213), [activityQueryBuilder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js#L17-L102), [activityRepository.mongo.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityRepository.mongo.js#L13)
  - Action :
    - Transmettre `hasEvent`, `excluded`, `amenities`, `vibes`, `userCoords` à `getRecommendations()`.
    - Imposer `isApproved: true` dans `activityQueryBuilder.service.js` et `activityRepository.mongo.js`.
    - Logger les exceptions au lieu du `catch {}` silencieux (ligne 210).
    - Corriger l'ordre de relaxation : `neighborhood → amenities → promo/event/situation → budget → city → category (+ type)` et passer `limit + exclude.size`.
- [ ] **Aligner les champs lus avec le schéma Mongoose `Activity.js`**
  - Fichiers : [activityDetailResponder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/establishmentInfo/activityDetailResponder.service.js#L11-L18), [activityQueryBuilder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js#L17-L61), [activityRanker.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityRanker.service.js#L52), [chatCardFormatter.service.js](file:///c:/AT/backend/services/chatbot/shared/chatCardFormatter.service.js#L33-L36)
  - Action :
    - Lire `menu.pdfUrl` / `menu.images` / `menu.sections`, `coordinates.{latitude,longitude}` (pour générer le lien Google Maps), et `tiktok` au lieu des champs inexistants `menuUrl`/`mapsUrl`/`instagram`.
    - Mapper `amenities` vers les champs réels d'`Activity.js` (`wifiQuality`, `powerOutlets`, `noiseLevel`, `parkingAccess`, `familyFriendly`, `kidsArea`, `smokeFree`, `sportsBroadcast`, `liveMusic`).
    - Dans `activityRanker.service.js:52`, vérifier `activity.promotion?.isPromo === true` au lieu de `if (activity.promotion)`.
    - Supprimer la note `4.5` inventée par défaut dans `chatCardFormatter.service.js` (`rating: null` si absent).
    - Harmoniser `suitableFor` (AR/FR/EN) lors du filtrage.

### Lot 1.2 — Bugs Critiques NLU, Arbitre & Classifieur LLM
- [ ] **Empêcher les règles FastPath de contourner les négations**
  - Fichier : [chatUnderstandingArbiter.service.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/chatUnderstandingArbiter.service.js#L38-L56)
  - Action : dans `mergeRuleConstraints`, vérifier `!merged.excluded?.categories?.includes(ruleConstraints.category)` et `!merged.excluded?.amenities?.includes(a)` avant toute réinjection.
- [ ] **Préserver 100% des contraintes lors des chemins LLM et `pendingQuestion`**
  - Fichiers : [chatUnderstandingArbiter.service.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/chatUnderstandingArbiter.service.js#L9-L32), [pendingQuestionResolution.policy.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/policies/pendingQuestionResolution.policy.js#L12-L15)
  - Action : fusionner à partir de `base.constraints` (au lieu de `classification.constraints`) et conserver `maxBudget`, `budgetMax`, `nearMe`, `hasPromo`, `hasEvent`, `isEvening`, `hasContradiction`, `contradictionType`.
- [ ] **Corriger la détection de langue (nombres & emprunts) et la continuité**
  - Fichiers : [chatTextNormalizer.service.js](file:///c:/AT/backend/services/chatbot/understanding/normalization/chatTextNormalizer.service.js#L6-L25), [languageContinuity.policy.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/policies/languageContinuity.policy.js#L8-L18)
  - Action :
    - Exiger au moins une lettre latine dans `ARABIZI_TOKEN_REGEX` et exclure les unités (`dt`, `tnd`, `km`, `h`, `min`).
    - Retirer les mots partagés FR/EN (`wifi`, `parking`, `menu`, `bowling`, `sport`, `budget`) de `ENGLISH_HINT_REGEX`.
    - Étendre `languageContinuity.policy.js` aux tokens courts/ambigus quelle que soit la langue détectée.
- [ ] **Fiabiliser le classifieur LLM & corriger la télémétrie `usedMiniLm`**
  - Fichiers : [chatLlmIntentClassifier.service.js](file:///c:/AT/backend/services/chatbot/understanding/llm/chatLlmIntentClassifier.service.js#L28-L57), [geminiFlashClassifier.provider.js](file:///c:/AT/backend/services/chatbot/understanding/llm/providers/geminiFlashClassifier.provider.js#L23-L26), [groqLlamaClassifier.provider.js](file:///c:/AT/backend/services/chatbot/understanding/llm/providers/groqLlamaClassifier.provider.js#L23-L26), [chatMainGateway.service.js](file:///c:/AT/backend/services/chatbot/conversations/chatMainGateway.service.js#L167-L171)
  - Action :
    - Ajouter un parsing JSON défensif (suppression des balises ` ```json `), des logs structurés sur erreur/timeout et un circuit-breaker par provider (60s après N échecs).
    - Séparer `systemInstruction` / `role: "system"` du `userText` dans [intentClassificationPrompt.builder.js](file:///c:/AT/backend/services/chatbot/understanding/llm/prompts/intentClassificationPrompt.builder.js) et transmettre le contexte compact (`status`, `pendingQuestion`, `activeCity`).
    - Corriger `SEMANTIC_THRESHOLDS.LOW_CONFIDENCE` → `FALLBACK_THRESHOLD` et enregistrer le vrai `llmModel` retourné par le provider.
- [ ] **Corriger les collisions du hachage MiniLM (fallback)**
  - Fichier : [chatMiniLmEmbedder.service.js](file:///c:/AT/backend/services/chatbot/understanding/semantic/chatMiniLmEmbedder.service.js#L45-L97)
  - Action : passer au hachage signé (`±1`) sur `VECTOR_DIM = 512` pour éliminer le bruit cosinus positif entre phrases non reliées, et mettre à jour l'option ONNX vers `dtype: "q8"`.

**Critère de sortie Phase 1 :** `npm run benchmark:chat` (100%) + `npm test` (100%) + nouveaux tests unitaires pour négation FastPath, `ARABIZI_TOKEN_REGEX`, `hasEvent` Mongo et `Activity.js` detail responder.

---

## Phase 2 — Persistance, Contrat API & Corrections Critiques Mobile (P0/P1)

### Lot 2.1 — Persistance de Session, Sécurité HTTP & Retrait des Fuites
- [ ] **Persister l'état conversationnel dans `ChatSession` (MongoDB) au lieu de la RAM seule**
  - Fichiers : [ChatSession.js](file:///c:/AT/backend/models/ChatSession.js), [chatSessionStatePersistence.service.js](file:///c:/AT/backend/services/chatbot/memory/persistence/chatSessionStatePersistence.service.js), [chatMainGateway.service.js](file:///c:/AT/backend/services/chatbot/conversations/chatMainGateway.service.js#L30)
  - Action :
    - Ajouter un champ `workflowState` (TTL 30-90j sur `updatedAt` + index `userId`) dans `ChatSession.js` et un store MongoDB par défaut dans `chatMainGateway.service.js`.
    - Nettoyer les rôles legacy RH (`"rh"`, `"collaborateur"`) → `["explorer", "partner", "admin", "anonyme"]`.
    - Vérifier `ttlMs` dans `get()` du store mémoire de test.
- [ ] **Sécuriser les routes API et nettoyer la réponse publique**
  - Fichiers : [chat.routes.js](file:///c:/AT/backend/routes/chat.routes.js), [chatMessage.controller.js](file:///c:/AT/backend/controllers/chatbot/chatMessage.controller.js), [chatMainGateway.service.js](file:///c:/AT/backend/services/chatbot/conversations/chatMainGateway.service.js#L160-L200)
  - Action :
    - Ajouter `optionalAuth` sur `/api/chat/*` (pour peupler `req.user` et éviter un rate-limit IP-only sous CGNAT).
    - Ajouter un rate-limiter sur `GET /api/chat/history/:sessionId` et supporter `Idempotency-Key` sur `POST /api/chat/send`.
    - Valider strictement `coords` (`lat ∈ [-90, 90]`, `lng ∈ [-180, 180]`) et transmettre `lang` dans `userContext`.
    - Retirer `metadata.trace` du DTO public (et du stockage client) sauf si mode admin/debug ; ne retourner que `{ success: true, reply, sessionId }` au lieu des 200 messages complets.
    - Encadrer `replyProvider` par un fallback gracieux localisé au lieu d'un HTTP 500 brut.

### Lot 2.2 — Contrat Backend ↔ Mobile & UX Client
- [ ] **Câbler `planSteps` et `actionButtons` de bout en bout**
  - Fichiers : [responseComposer.service.js](file:///c:/AT/backend/services/chatbot/responses/composition/responseComposer.service.js#L45-L62), [chatExplorerOrchestrator.service.js](file:///c:/AT/backend/services/chatbot/conversations/explorer/chatExplorerOrchestrator.service.js#L440-L477), [chatbot.types.ts](file:///c:/AT/activitytn/src/components/chatbot/types/chatbot.types.ts), [useChatbot.ts](file:///c:/AT/activitytn/src/components/chatbot/hooks/useChatbot.ts), [ChatbotMessageBubble.tsx](file:///c:/AT/activitytn/src/components/chatbot/ui/ChatbotMessageBubble.tsx)
  - Action :
    - Émettre `planSteps` (avec `activity.id` valide) et `actionButtons` typés dans `metadata`.
    - Rendre `ChatbotOutingPlanCard` et `actionButtons` dans `ChatbotMessageBubble.tsx`.
- [ ] **Supprimer le double aller-retour HTTP & corriger la race condition GPS**
  - Fichiers : [chatbotService.ts](file:///c:/AT/activitytn/src/services/chatbotService.ts#L217-L249), [useChatbot.ts](file:///c:/AT/activitytn/src/components/chatbot/hooks/useChatbot.ts#L138-L212)
  - Action :
    - Utiliser le `{ sessionId, sessionToken }` en cache dans `sendMessage()` sans rappeler `POST /chat/session` ; synchroniser `currentSessionRef` après recréation sur 404 ; augmenter le timeout `/send` à 15-20s et ne pas rejouer automatiquement sans `Idempotency-Key`.
    - Découpler le `useEffect` de chargement initial des changements `hasGps`/`location.city`, et utiliser la position fraîche retournée par `requestGpsLocation()`.
- [ ] **Améliorer l'UI Mobile (Design System Tfarhida)**
  - Fichiers : [ChatbotRecommendationCard.tsx](file:///c:/AT/activitytn/src/components/chatbot/cards/ChatbotRecommendationCard.tsx), [ChatbotMessageBubble.tsx](file:///c:/AT/activitytn/src/components/chatbot/ui/ChatbotMessageBubble.tsx), [ChatbotInputBar.tsx](file:///c:/AT/activitytn/src/components/chatbot/ui/ChatbotInputBar.tsx), [ChatbotMessageList.tsx](file:///c:/AT/activitytn/src/components/chatbot/ui/ChatbotMessageList.tsx), [smartSuggestionsEngine.service.js](file:///c:/AT/backend/services/chatbot/responses/suggestions/smartSuggestionsEngine.service.js)
  - Action :
    - Supprimer l'emoji `📍` dans `smartSuggestionsEngine.service.js` et `chatSession.service.js` (respect règle Zéro Emoji) ; utiliser un type structuré ou une icône `@expo/vector-icons`.
    - Afficher les badges `promotion` et `events` sur `ChatbotRecommendationCard` et masquer la note si `rating == null`.
    - Ajouter un bouton **Réessayer** sur les bulles `isError`, `maxLength={1000}` + `multiline` sur `ChatbotInputBar`, virtualiser `ChatbotMessageList` en `FlatList`, inverser les coins de bulles en RTL, et migrer `sessionToken` vers `expo-secure-store`.

**Critère de sortie Phase 2 :** `npx tsc --noEmit` sans erreur dans `c:\AT\activitytn` + `npm test` et `npm run benchmark:chat` à 100%.

---

## Phase 3 — Fiabilité Multi-Tours, Guards, Planification & Catalogues (P1)

### Lot 3.1 — Mémoire Multi-Tours & Planification DAG
- [ ] **Éliminer la dérive mémoire multi-tours**
  - Fichiers : [chatSessionStatePersistence.service.js](file:///c:/AT/backend/services/chatbot/memory/persistence/chatSessionStatePersistence.service.js#L7-L65), [chatWorkflowStateSchema.service.js](file:///c:/AT/backend/services/chatbot/memory/conversation/chatWorkflowStateSchema.service.js#L13-L45), [chatSessionContextMemory.service.js](file:///c:/AT/backend/services/chatbot/memory/conversation/chatSessionContextMemory.service.js#L9-L20)
  - Action :
    - Ajouter `hasEvent` et `lastResults` au schéma initial et au merge ; vider `lastResults` au `RESET_SEARCH`.
    - Réinitialiser `hasContradiction` à chaque tour ; réinitialiser `neighborhood`/`neighborhoods` lors d'un changement de `city` ; recalculer `budgetLevel` quand `maxBudget` change.
    - Supporter les opérations de réinitialisation ciblée (puce *"Toutes les sorties"*, *"enlève le budget"*, *"sans filtre promo"*).
- [ ] **Compléter le cycle de vie du Plan Multi-Étapes (DAG)**
  - Fichiers : [chatExplorerOrchestrator.service.js](file:///c:/AT/backend/services/chatbot/conversations/explorer/chatExplorerOrchestrator.service.js#L364-L540), [chatOutingPlanExecutor.service.js](file:///c:/AT/backend/services/chatbot/capabilities/actionPlanning/chatOutingPlanExecutor.service.js), [chatOutingPlanMemory.service.js](file:///c:/AT/backend/services/chatbot/capabilities/actionPlanning/chatOutingPlanMemory.service.js#L66-L87), [chatOutingPlanEligibility.service.js](file:///c:/AT/backend/services/chatbot/capabilities/actionPlanning/chatOutingPlanEligibility.service.js#L16)
  - Action :
    - Câbler `NEXT_STEP` et `CHANGE_STEP` dans `runExplorerTurn` et aligner les puces `PLAN_SUGGESTIONS` avec l'orchestrateur.
    - Répartir le `maxBudget` entre les étapes et vérifier `totalBudget <= maxB` avant d'affirmer que le budget est respecté (messages localisés dans `explorerMessages.json`).
    - Protéger `pauseOutingPlan` contre la double pause et resserrer le mot-clé arabe `"البرنامج"`.
    - Corriger `price === 0` dans `handleDetail` (`val !== null && val !== undefined && val !== ""`).

### Lot 3.2 — Guards, Sécurité & Pool de Réponses
- [ ] **Corriger les failles des Guards & de la Sécurité**
  - Fichiers : [hallucinationGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/hallucinationGuard.service.js), [outputGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/outputGuard.service.js), [roleIsolationGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/roleIsolationGuard.service.js), [privacyLeakGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/privacyLeakGuard.service.js), [chatSafety.service.js](file:///c:/AT/backend/services/chatbot/capabilities/safety/chatSafety.service.js)
  - Action :
    - Normaliser les numéros tunisiens (`+216` / 8 derniers chiffres) dans `hallucinationGuard` et localiser le fallback.
    - Ajouter le flag `/g` dans `roleIsolationGuard` et contrôler aussi `cards` / `actionButtons`.
    - Masquer les clés API brutes (`gsk_`, `AIza`, `sk-`) dans `privacyLeakGuard`.
    - Corriger les faux positifs loisirs (`"bombe"`, `"arme"`) et localiser les refus de sécurité après détection de langue.
- [ ] **Fiabiliser le Pool de Réponses & Compléter les Catalogues**
  - Fichiers : [llmVariantGenerator.service.js](file:///c:/AT/backend/services/chatbot/responses/dynamicPool/llmVariantGenerator.service.js), [en/responses.Pool.json](file:///c:/AT/backend/services/chatbot/responses/catalog/en/responses.Pool.json), [chatResponseDtoValidator.service.js](file:///c:/AT/backend/services/chatbot/responses/validation/chatResponseDtoValidator.service.js), [variableInterpolator.service.js](file:///c:/AT/backend/services/chatbot/responses/resolution/variableInterpolator.service.js)
  - Action :
    - Restreindre les préfixes positifs (`"Bonne nouvelle :"`) à une allowlist d'intents positifs (`DISCOVER_SUCCESS`, `PLAN_SUCCESS`, `DISCOVER_PROMO`).
    - Passer la clé Gemini en header `x-goog-api-key` (jamais en query string) + verrou in-flight + logging.
    - Compléter les **16 clés manquantes** dans `en/responses.Pool.json` et localiser le fallback dans `chatResponseDtoValidator.service.js`.
    - Utiliser `Intl.PluralRules(lang)` pour le pluraliseur ICU.

### Lot 3.3 — Hygiène NLU & Alignement Taxonomie
- [ ] **Unifier les taxonomies et nettoyer les règles NLU**
  - Fichiers : [semanticCategoryCorpus.json](file:///c:/AT/backend/services/chatbot/understanding/semantic/corpus/semanticCategoryCorpus.json), [chatActivityCategoryClassifier.service.js](file:///c:/AT/backend/services/chatbot/understanding/classification/chatActivityCategoryClassifier.service.js), [chatDialogueActClassifier.service.js](file:///c:/AT/backend/services/chatbot/understanding/classification/chatDialogueActClassifier.service.js), [fastPathCatalog.loader.js](file:///c:/AT/backend/services/chatbot/understanding/fastPath/loaders/fastPathCatalog.loader.js), [arabicMorphology.service.js](file:///c:/AT/backend/services/chatbot/understanding/normalization/arabicMorphology.service.js)
  - Action :
    - Renommer `"wellness"` → `"bien-etre"` ; compléter `VALID_AMENITIES` ; ajouter `ASK_AMENITIES` dans `DETAIL_KEYWORDS` et `CONFIRM_PENDING` au contrat.
    - Retirer `budgetLevel: "low"` forcé de `BUDGET_AND_DEALS:maximum_budget`.
    - Resserrer la correction floue (`dist < 0.7`, choix du minimum) et normaliser `ة → ه` dans `ARABIC_PROTECTED_TOKENS`.
    - Précompiler les regex et les vecteurs TF-IDF du corpus au chargement (au lieu de les recréer à chaque tour).

**Critère de sortie Phase 3 :** `npm run benchmark:chat` (100%) + `npm test` (100%) + validation multi-langues (`fr`/`derja`/`ar`/`en`).

---

## Phase 4 — Évolutions Production & Nouvelles Capacités (P2 / Roadmap)

1. **Vrai runtime ONNX MiniLM / E5** : installer `@huggingface/transformers` v3 (`dtype: "q8"`), pré-calculer les vecteurs du corpus au démarrage, et ajouter une marge de confiance (`top1 - top2`) sur l'intention.
2. **Catalogue géographique national (`tunisiaNeighborhoods.json`)** : étendre au-delà de Sfax (Grand Tunis, Sousse, Hammamet, Nabeul, Monastir, Djerba) et supprimer le fallback forcé `"Sfax"`.
3. **NER & Coréférence + Comparaison** : résoudre les noms d'établissements cités, les ordinaux (*"le 2ème"*, *"el louel"*) et ajouter l'intent `COMPARE_ACTIVITIES`.
4. **Télémétrie structurée & Feedback utilisateur** : logs JSON par tour (latence totale/DB/LLM, intent, source, taux `UNKNOWN`, `guardFlags`) + `POST /api/chat/feedback` (pouce haut/bas) + `GET/DELETE /api/chat/sessions` multi-appareils.
5. **Actions directes sur les cartes & détails** : boutons natifs *Appeler*, *WhatsApp*, *Itinéraire Maps*, *Favori* et deep-links validés par `validateDeepLinkAction`.
6. **Nettoyage code mort** : supprimer ou rediriger l'ancien [ChatbotScreen.tsx](file:///c:/AT/activitytn/src/screens/ChatbotScreen.tsx) et retirer `partnerHelp.Pool.json` / fonctions inutilisées.

---

## Commandes de Vérification Globale

```powershell
# 1. Benchmarks complets du chatbot (ArchitectureGuard + Couches 0 à 7)
cd c:\AT\backend; npm run benchmark:chat

# 2. Suite de tests backend
cd c:\AT\backend; npm test

# 3. Vérification TypeScript du client mobile
cd c:\AT\activitytn; npx tsc --noEmit
```
