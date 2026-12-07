# Audit Complet de l'Architecture Chatbot (KharjaBot / Tfarhida AI)

Cet audit consolide l'analyse approfondie de **3 sous-agents spécialisés** couvrant toute la chaîne :
1. **NLU & Understanding** (`backend/services/chatbot/understanding/`)
2. **Orchestration, Mémoire, Recommandations & Sécurité** (`conversations/`, `memory/`, `capabilities/`, `guards/`, `activity-recommendation.service.js`)
3. **Réponses, API Backend & Client Mobile** (`responses/`, `controllers/chatbot/`, `routes/chat.routes.js`, `activitytn/src/components/chatbot/`)

```mermaid
flowchart LR
  Mobile["Mobile App (useChatbot / chatbotService)"] -->|"Double POST + GPS stale"| API["Express API (chat.routes / controllers)"]
  API -->|"Pas de optionalAuth"| GW["chatMainGateway"]
  GW --> NLU["NLU (Normalizer -> FastPath -> Classifier -> MiniLM -> LLM -> Arbiter)"]
  NLU -->|"Perte contraintes / Negation bypass"| Orch["chatExplorerOrchestrator"]
  Orch --> Mem["Memory (In-Memory Map RAM)"]
  Orch --> Bridge["chatRecommendationBridge"]
  Bridge -->|"Divergence filtres / $or"| Mongo["activity-recommendation.service (MongoDB)"]
  Orch --> Resp["responseComposer (planSteps & actionButtons perdus)"]
  Resp --> Guard["outputGuard (text only, +216 bug)"]
  Guard -->|"Leak metadata.trace"| Mobile
```

---

## 1. Points Faibles Critiques (P0 — À corriger en priorité absolue)

### 1.1 Couche NLU & Understanding
| # | Problème | Fichiers & Lignes | Impact |
|---|---|---|---|
| **P0-1** | **ONNX MiniLM est du code mort + collisions du hachage 192-dim non signé** | [chatSemanticIntentMatcher.service.js](file:///c:/AT/backend/services/chatbot/understanding/semantic/chatSemanticIntentMatcher.service.js#L5-L166), [chatMiniLmEmbedder.service.js](file:///c:/AT/backend/services/chatbot/understanding/semantic/chatMiniLmEmbedder.service.js#L14-L123) | `embedTextMiniLm()` n'est jamais appelé (`{ quantized: true }` obsolète en transformers v3). Le fallback utilise un vecteur `Float32Array(192)` uniquement positif (`+2.0/+0.75`), gonflant artificiellement la similarité cosinus entre phrases sans rapport. |
| **P0-2** | **Contournement des négations par les règles FastPath** | [intentRules.v1.json](file:///c:/AT/backend/services/chatbot/understanding/fastPath/catalogs/rules/intentRules.v1.json#L15-L35), [chatUnderstandingArbiter.service.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/chatUnderstandingArbiter.service.js#L38-L56) | Sur *"sans café"* ou *"pas de restaurant"*, `extractOutingConstraints` exclut bien `cafe`, mais `mergeRuleConstraints` réinjecte `category: "cafe"` car `!merged.category` est vrai. |
| **P0-3** | **Perte silencieuse de contraintes dans l'Arbitre (LLM & PendingQuestion)** | [chatUnderstandingArbiter.service.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/chatUnderstandingArbiter.service.js#L9-L32), [pendingQuestionResolution.policy.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/policies/pendingQuestionResolution.policy.js#L12-L15) | Quand le LLM gagne, `mergeConstraints` jette `maxBudget`, `nearMe`, `hasPromo`, `hasEvent`, `isEvening` et `ruleConstraints`. Même écrasement quand `resolvePendingQuestion` résout `city`. |
| **P0-4** | **Classifieur LLM opaque & sans résilience** | [chatLlmIntentClassifier.service.js](file:///c:/AT/backend/services/chatbot/understanding/llm/chatLlmIntentClassifier.service.js#L28-L57), [geminiFlashClassifier.provider.js](file:///c:/AT/backend/services/chatbot/understanding/llm/providers/geminiFlashClassifier.provider.js#L23-L26) | `catch {}` avale silencieusement toutes les erreurs 401/429/5xx/timeout. `JSON.parse` strict sans nettoyage des balises Markdown (`maxOutputTokens: 160`). Latence séquentielle jusqu'à 5s sans circuit-breaker. |

### 1.2 Orchestration, Recommandations MongoDB & Mémoire
| # | Problème | Fichiers & Lignes | Impact |
|---|---|---|---|
| **P0-5** | **Divergence majeure MongoDB vs Fallback + filtres ignorés** | [chatRecommendationBridge.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/chatRecommendationBridge.service.js#L29-L91), [activity-recommendation.service.js](file:///c:/AT/backend/services/activity-recommendation.service.js#L89-L188) | En prod Mongo, `hasEvent`, `excluded` (`pas de café`), `amenities` (`wifi`, `calme`), et `userCoords` sont **ignorés**. Pire : `buildRecommendationQuery` met `category`, `type`, `group`, `situation`, `hasPromo` dans un **seul `$or`** (chercher café + promo retourne n'importe quelle promo). En fallback, `isApproved: true` n'est pas filtré ([activityQueryBuilder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js#L28-L102)). |
| **P0-6** | **Double filtre `city` cassant l'Arabe et les délégations** | [activity-recommendation.service.js](file:///c:/AT/backend/services/activity-recommendation.service.js#L93-L123) | La ligne 98 impose `query.city = regex` EN PLUS du `$or` sur `cityAr`/`cityFr`/`locationName` → `"صفاقس"` ou `"Gremda"` échoue sur `activity.city === "Sfax"`. |
| **P0-7** | **État de session & verrous 100% en RAM (volatils)** | [chatSessionStatePersistence.service.js](file:///c:/AT/backend/services/chatbot/memory/persistence/chatSessionStatePersistence.service.js#L72-L87), [chatSessionTurnLock.service.js](file:///c:/AT/backend/services/chatbot/memory/persistence/chatSessionTurnLock.service.js#L1-L20) | Chaque redémarrage ou déploiement perd `activeConstraints`, `shownActivityIds`, `pendingQuestion` et `plan`. `get()` ne vérifie même pas `ttlMs`. |
| **P0-8** | **Désalignement complet avec le schéma Mongoose `Activity.js`** | [activityDetailResponder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/establishmentInfo/activityDetailResponder.service.js#L11-L18), [activityQueryBuilder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js#L17-L61), [activityRanker.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityRanker.service.js#L52) | `activityDetailResponder` lit `menuUrl`, `mapsUrl`, `instagram` qui **n'existent pas** dans [Activity.js](file:///c:/AT/backend/models/Activity.js) (`menu.pdfUrl`, `menu.images`, `coordinates`, `tiktok`). `activityRanker` donne le bonus promo à 100% des lieux car `activity.promotion` est un sous-document par défaut toujours truthy. `suitableFor` est en Arabe dans `Activity.js` mais requêté en FR/EN. |

### 1.3 Contrats Backend ↔ Mobile & Sécurité de la Réponse
| # | Problème | Fichiers & Lignes | Impact |
|---|---|---|---|
| **P0-9** | **Cartes de Plan Multi-Étapes (`ChatbotOutingPlanCard`) jamais affichées** | [responseComposer.service.js](file:///c:/AT/backend/services/chatbot/responses/composition/responseComposer.service.js#L60), [useChatbot.ts](file:///c:/AT/activitytn/src/components/chatbot/hooks/useChatbot.ts#L69-L192), [ChatbotMessageBubble.tsx](file:///c:/AT/activitytn/src/components/chatbot/ui/ChatbotMessageBubble.tsx#L141-L148) | `composeResponse()` n'inclut jamais `planSteps` dans `metadata`, alors que le mobile lit `reply.metadata?.planSteps`. Et lors des suivis de plan, `activity.id` est vide (`""`). |
| **P0-10** | **`metadata.actionButtons` ignoré côté mobile** | [chatExplorerOrchestrator.service.js](file:///c:/AT/backend/services/chatbot/conversations/explorer/chatExplorerOrchestrator.service.js#L70-L77), [chatbot.types.ts](file:///c:/AT/activitytn/src/components/chatbot/types/chatbot.types.ts#L32-L42) | Le backend envoie `actionButtons` sur `HELP_GENERAL`, mais le mobile ne les type ni ne les affiche (et attend `showExploreAction` jamais émis). |
| **P0-11** | **Double aller-retour HTTP sur chaque message + désynchronisation 404** | [chatbotService.ts](file:///c:/AT/activitytn/src/services/chatbotService.ts#L217-L249), [useChatbot.ts](file:///c:/AT/activitytn/src/components/chatbot/hooks/useChatbot.ts#L199-L212) | `sendMessage()` appelle `getOrCreateSession('fr')` **à chaque envoi** (2 requêtes HTTP + 2x 200 messages téléchargés), divise par 2 le rate-limit, force `'fr'`, et ne met pas à jour `currentSessionRef` après recréation sur 404. |
| **P0-12** | **Fuite de `metadata.trace` interne vers le client public & MongoDB** | [chatMainGateway.service.js](file:///c:/AT/backend/services/chatbot/conversations/chatMainGateway.service.js#L160-L200), [chatMessage.controller.js](file:///c:/AT/backend/controllers/chatbot/chatMessage.controller.js#L47-L51) | Le payload public expose `llmModel`, `miniLmScore`, `memory`, `extractedConstraints` dans chaque message, les stocke en DB, et renvoie toute la session (200 messages) à chaque `POST /send`. |

---

## 2. Points Faibles Majeurs (P1 — Logique, Multi-Tours, Guards & Mobile)

### NLU & Classification
- **Détection de langue cassée sur les nombres & emprunts** ([chatTextNormalizer.service.js](file:///c:/AT/backend/services/chatbot/understanding/normalization/chatTextNormalizer.service.js#L6-L25), [languageContinuity.policy.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/policies/languageContinuity.policy.js#L8-L18)) : `ARABIZI_TOKEN_REGEX` matche `"25 dt"`, `"top 3"`, `"22h"` comme `derja` ; `ENGLISH_HINT_REGEX` matche `"wifi"`, `"parking"`, `"menu"`, `"bowling"` comme `en` (cassant la continuité de langue FR).
- **Incohérences de taxonomie** : `semanticCategoryCorpus.json` émet `"wellness"` alors que `KNOWN_CATEGORIES` utilise `"bien-etre"` ; `VALID_AMENITIES` du LLM n'a que 6 équipements sur 11 ; `ASK_AMENITIES` est dans le contrat mais absent de `DETAIL_KEYWORDS` ; `CONFIRM_PENDING` est absent du contrat.
- **Règle budget erronée** ([fastPathCatalog.loader.js](file:///c:/AT/backend/services/chatbot/understanding/fastPath/loaders/fastPathCatalog.loader.js#L34)) : `"budget 150 dt"` est forcé en `budgetLevel: "low"`.
- **Correction floue & morphologie arabe** ([chatTextNormalizer.service.js](file:///c:/AT/backend/services/chatbot/understanding/normalization/chatTextNormalizer.service.js#L116-L126), [arabicMorphology.service.js](file:///c:/AT/backend/services/chatbot/understanding/normalization/arabicMorphology.service.js#L5-L88)) : distance `<= 1.0` mute des mots valides (`part`→`parc`, `care`→`café`), et `ARABIC_PROTECTED_TOKENS` contient des `ة` qui ne matchent jamais après normalisation `ة → ه`.
- **LLM sans contexte ni isolation système** ([intentClassificationPrompt.builder.js](file:///c:/AT/backend/services/chatbot/understanding/llm/prompts/intentClassificationPrompt.builder.js#L7-L18)) : aucun `memory.status`/`pendingQuestion` envoyé, concaténation directe de `userText` sans `systemInstruction`.

### Orchestration, Mémoire & Guards
- **Ordre de relaxation inversé & erreurs avalées** ([chatRecommendationBridge.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/chatRecommendationBridge.service.js#L179-L210)) : relâche `category` **avant** `city` (sans supprimer `type`), n'ajoute pas `exclude.size` au `limit`, et avale les erreurs Mongo dans un `catch {}` vide.
- **Dérive mémoire multi-tours** ([chatSessionStatePersistence.service.js](file:///c:/AT/backend/services/chatbot/memory/persistence/chatSessionStatePersistence.service.js#L7-L65)) : `hasContradiction`, `nearMe`, `hasPromo`, `isEvening` restent collés à `true` ; `hasEvent` est effacé à chaque tour ; la puce *"Toutes les sorties"* est annulée par `deepMergeConstraints` ; changer de ville conserve l'ancien `neighborhood` ; `lastResults` n'est pas vidé au `RESET_SEARCH`.
- **Planification Multi-Étapes (DAG) incomplète** ([chatExplorerOrchestrator.service.js](file:///c:/AT/backend/services/chatbot/conversations/explorer/chatExplorerOrchestrator.service.js#L449-L540)) : `NEXT_STEP` et `CHANGE_STEP` ne sont pas câblés ; les puces `PLAN_SUGGESTIONS` ne correspondent pas aux phrases hardcodées ; le budget total prétend toujours *"respecté"* même dépassé ; `pauseOutingPlan` se bloque sur double pause.
- **Failles Guards & Sécurité** ([hallucinationGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/hallucinationGuard.service.js#L5-L13), [outputGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/outputGuard.service.js#L1-L42), [roleIsolationGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/roleIsolationGuard.service.js#L34)) : les numéros tunisiens `+216` sont faussement censurés par `hallucinationGuard` ; `outputGuard` ne vérifie pas `cards`/`suggestions`/`actionButtons` ; `roleIsolationGuard` manque le flag `/g` ; `chatSafety.service.js` utilise des regex sur-ajustées aux tests et bloque des mots loisirs (`"bombe"`, `"arme"`).
- **Activités gratuites (`price: 0`)** ([chatExplorerOrchestrator.service.js](file:///c:/AT/backend/services/chatbot/conversations/explorer/chatExplorerOrchestrator.service.js#L344)) : `Boolean(0)` vaut `false` → renvoie `DETAIL_UNAVAILABLE`.

### Réponses, API Backend & Mobile
- **Expansion de variantes négatives** ([llmVariantGenerator.service.js](file:///c:/AT/backend/services/chatbot/responses/dynamicPool/llmVariantGenerator.service.js#L52-L56)) : préfixe `"Bonne nouvelle :"` sur `DISCOVER_EMPTY` et `DETAIL_UNAVAILABLE` ; clé API Gemini passée dans l'URL (`?key=`) au lieu du header `x-goog-api-key`.
- **Catalogues incomplets & violations Design System** : `en/responses.Pool.json` manque **16/30** intents (bascule silencieuse en français) ; emoji `📍` dans [smartSuggestionsEngine.service.js](file:///c:/AT/backend/services/chatbot/responses/suggestions/smartSuggestionsEngine.service.js#L13-L26) (violation règle Zéro Emoji) ; note `4.5` inventée par défaut dans [chatCardFormatter.service.js](file:///c:/AT/backend/services/chatbot/shared/chatCardFormatter.service.js#L33-L36).
- **Routes API & Session** ([chat.routes.js](file:///c:/AT/backend/routes/chat.routes.js#L7-L9), [ChatSession.js](file:///c:/AT/backend/models/ChatSession.js#L13-L61)) : pas de middleware `optionalAuth` (`req.user` toujours `undefined` → rate-limit uniquement par IP, cassé sous CGNAT mobile) ; `GET /history/:sessionId` sans rate-limit ; `coords` non validé ; `ChatSession` sans index TTL ni index `userId` ; rôles legacy RH (`"rh"`, `"collaborateur"`) restants.
- **Bugs Mobile UX** ([useChatbot.ts](file:///c:/AT/activitytn/src/components/chatbot/hooks/useChatbot.ts#L138-L181), [ChatbotRecommendationCard.tsx](file:///c:/AT/activitytn/src/components/chatbot/cards/ChatbotRecommendationCard.tsx#L70-L141)) : race condition lors de l'activation GPS (le `useEffect` recharge la session et écrase le message en cours + `location.coords` périmé) ; badges `promotion`/`events` jamais rendus sur les cartes ; pas de bouton **Réessayer** sur erreur ; pas de `maxLength={1000}` ; `ScrollView` non virtualisé pour 200 messages ; coins de bulles non inversés en RTL.

---

## 3. Points Faibles Secondaires (P2 — Performance, Télémétrie & Hygiène)

- **Télémétrie cassée & inexistante en prod** : [chatMainGateway.service.js](file:///c:/AT/backend/services/chatbot/conversations/chatMainGateway.service.js#L167-L171) lit `SEMANTIC_THRESHOLDS.LOW_CONFIDENCE` (`undefined` → `usedMiniLm` toujours `false`) et devine `llmModel` depuis `GROQ_API_KEY`. Aucun log structuré de latence/erreurs/fallback dans la pipeline.
- **Recompilations coûteuses à chaque tour** : TF-IDF recalculé pour chaque document du corpus à chaque requête ([chatSemanticIntentMatcher.service.js](file:///c:/AT/backend/services/chatbot/understanding/semantic/chatSemanticIntentMatcher.service.js#L170)) ; centaines de `new RegExp(...)` créés par tour dans la normalisation et les catégories.
- **Hardcoding Sfax** : quartiers, suggestions par défaut et fallback ville codés en dur sur Sfax.
- **Sécurité stockage mobile & code mort** : `sessionToken` stocké en clair dans `AsyncStorage` au lieu de `SecureStore` ; ancien écran [ChatbotScreen.tsx](file:///c:/AT/activitytn/src/screens/ChatbotScreen.tsx) obsolète ; `validateDeepLinkAction`, `validateOutingPlanGraph`, `filterUnseen` jamais appelés ; pluraliseur ICU inutilisé et incomplet pour l'Arabe.

---

## 4. Fonctionnalités & Points Clés à Ajouter (Roadmap Production)

1. **Persistance distribuée (Redis / MongoDB TTL)** pour l'état conversationnel, les verrous de tour (`withTurnLock`) et le pool dynamique de réponses.
2. **Vrai runtime d'embeddings multilingue (ONNX MiniLM / E5)** avec pré-calcul des vecteurs au démarrage et marge de confiance (`top1 - top2`) sur l'intention.
3. **Filtrage structuré aligné sur `Activity.js`** : exploiter `district`, `wifiQuality`, `powerOutlets`, `noiseLevel`, `parkingAccess`, `familyFriendly`, `smokeFree`, `liveMusic`, `sportsBroadcast`, `hasEvent`, `powerReports` et `excluded`.
4. **Reconnaissance d'entités (NER) & coréférence** : résoudre les noms d'établissements cités et les ordinaux (*"le premier"*, *"el theni"*, *"le moins cher"*) + comparateur `COMPARE_ACTIVITIES`.
5. **Opérations explicites sur les critères (remplacer / retirer)** : supporter *"plutôt à Tunis"*, *"enlève le filtre budget"*, *"peu importe la catégorie"* sans tout réinitialiser.
6. **Catalogue géographique national** : étendre `sfaxNeighborhoods.json` vers un `tunisiaNeighborhoods.json` (Grand Tunis, Sousse, Hammamet, Monastir, Nabeul, Djerba).
7. **Télémétrie & boucle de feedback utilisateur** : logs structurés par tour (latence DB/LLM, taux `UNKNOWN`, erreurs API) + endpoint `POST /api/chat/feedback` (pouce haut/bas) + `GET/DELETE /api/chat/sessions` multi-appareils.
8. **Contrat typé Quick Replies & Deep-Links** : remplacer les chaînes brutes et l'emoji `📍` par des objets `{ label, action: 'send_text' | 'request_gps' | 'open_route' | 'open_activity' | 'open_maps' | 'call', payload }` rendus nativement sur mobile (avec actions directes Appeler / WhatsApp / Itinéraire sur les cartes).

---

## 5. Ordre d'Exécution Recommandé

> [!IMPORTANT]
> **Phase 1 (P0 — Fiabilité & Données, impact immédiat en production)**
> 1. Unifier `chatRecommendationBridge` + `activity-recommendation.service.js` (`$and` strict, suppression du double filtre `city`, support `hasEvent`/`excluded`/`amenities`/`userCoords`, alignement schéma `Activity.js` + `isApproved`).
> 2. Corriger les bugs NLU/Arbiter critiques (négation bypass `mergeRuleConstraints`, perte de contraintes dans `mergeConstraints`, `ARABIZI_TOKEN_REGEX`, `usedMiniLm` & logging LLM).
> 3. Corriger le contrat Backend ↔ Mobile (`planSteps`, `actionButtons`, suppression double appel `getOrCreateSession`, retrait de `metadata.trace` public, persistance état dans `ChatSession`).
>
> **Phase 2 (P1 — Expérience Multi-Tours, Sécurité & Mobile)**
> 4. Corriger la dérive mémoire (`hasContradiction`, `hasEvent`, reset `neighborhood`, puce "Toutes les sorties"), l'ordre de relaxation, et le bug `+216` dans `hallucinationGuard`.
> 5. Corriger le race condition GPS mobile, afficher badges promo/event, bouton Retry, `FlatList`, RTL, et supprimer l'emoji `📍`.
> 6. Compléter le catalogue `en`, corriger `llmVariantGenerator` (`DISCOVER_EMPTY`, header `x-goog-api-key`), ajouter `optionalAuth` + TTL `ChatSession`.
>
> **Phase 3 (P2 & Nouvelles Capacités)**
> 7. Activer ONNX MiniLM, catalogue national des quartiers, NER/ordinaux, télémétrie structurée et feedback utilisateur.
