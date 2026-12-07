# Plan de Correction v2 — Chatbot KharjaBot (Backend, Web, Mobile & Production)

Ce plan complète [architecture_audit.md](file:///c:/AT/backend/services/chatbot/docs/architecture_audit.md) et [architecture_action_plan.md](file:///c:/AT/backend/services/chatbot/docs/architecture_action_plan.md) suite à la revue croisée Backend / NLU / Sécurité / Web (`landing`) / Mobile (`activitytn`).

> **Points déjà en place (vérifiés dans le code) :**
> - Séparation `systemInstruction` / `role: "system"` dans [intentClassificationPrompt.builder.js](file:///c:/AT/backend/services/chatbot/understanding/llm/prompts/intentClassificationPrompt.builder.js) et les providers Gemini/Groq.
> - Résolution multi-villes des quartiers nationaux (`Lac 2`, `La Marsa`, `Ennasr`, `Kantaoui`, etc.) dans [tunisiaNeighborhoods.json](file:///c:/AT/backend/services/chatbot/understanding/normalization/catalogs/geo/tunisiaNeighborhoods.json).
> - Suppression des emojis dans `outputGuard.service.js` conservée volontairement pour respecter la règle **Zéro Emoji** du Brand Book Tfarhida.

---

## Priorité 1 — Corrections Immédiates (Sécurité, Filtrage & Bugs Rapides)

### 1.1 Sécurité `roleContext` & Isolation de Session
- [ ] **Dériver `roleContext` uniquement côté serveur**
  - Fichier : [chatSession.controller.js](file:///c:/AT/backend/controllers/chatbot/chatSession.controller.js#L25)
  - Action : ne jamais lire `req.body.roleContext` pour élever un rôle ; dériver depuis `req.user?.role` (`"admin"`, `"partner"`, `"explorer"`, ou `"anonyme"` si non connecté).
- [ ] **Transmettre `role` et vérifier `session.userId` sur `/send`**
  - Fichier : [chatMessage.controller.js](file:///c:/AT/backend/controllers/chatbot/chatMessage.controller.js#L25-L85)
  - Action :
    - Si `session.userId` est renseigné, vérifier qu'il correspond à `req.user?.id` (sinon `404`/`403`).
    - Passer `role: req.user?.role || "explorer"` dans `userContext` jusqu'à `outputGuard` / `roleIsolationGuard`.

### 1.2 Filtrage `cafe` vs `restaurant` + Promos & Événements Expirés
- [ ] **Supprimer le mélange `cafe` / `restaurant` dans `activityQueryBuilder`**
  - Fichier : [activityQueryBuilder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js#L31-L40)
  - Action : retirer `{ category: "food" }` des clauses `cafe` et `restaurant` (ou exclure explicitement l'autre `type`) afin qu'une recherche café ne remonte pas de pizzerias/restaurants, et inversement.
- [ ] **Exclure les promotions expirées et les événements archivés/passés**
  - Fichiers : [activityQueryBuilder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js#L72-L77), [activity-recommendation.service.js](file:///c:/AT/backend/services/activity-recommendation.service.js)
  - Action :
    - Pour `hasPromo` : exiger `"promotion.isPromo": true`, `"promotion.isExpired": { $ne: true }`, et `$or: [{ "promotion.validUntilDate": null }, { "promotion.validUntilDate": { $gte: now } }]`.
    - Pour `hasEvent` : utiliser `$elemMatch` sur `events` avec `isArchived: { $ne: true }` et date/endDate non passée.

### 1.3 Suppression des Biais Sfax Restants & Correctifs Rapides
- [ ] **Retirer les fallbacks `"Sfax"` codés en dur**
  - Fichiers : [chatMainGateway.service.js](file:///c:/AT/backend/services/chatbot/conversations/chatMainGateway.service.js#L127), [chatSession.service.js](file:///c:/AT/backend/services/chatSession.service.js#L37), [useChatbot.ts](file:///c:/AT/activitytn/src/components/chatbot/hooks/useChatbot.ts), [chatbotService.ts](file:///c:/AT/activitytn/src/services/chatbotService.ts)
  - Action : ne pas forcer `"Sfax"` sur mobile/backend quand la ville n'est pas connue (demander la ville ou utiliser celle du profil/GPS).
- [ ] **Mettre à jour le modèle du générateur de variantes & `SAFE_FALLBACK` multilingue**
  - Fichiers : [llmVariantGenerator.service.js](file:///c:/AT/backend/services/chatbot/responses/dynamicPool/llmVariantGenerator.service.js#L26), [outputGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/outputGuard.service.js#L7)
  - Action : passer `gemini-2.0-flash` → `gemini-2.5-flash` ; localiser `SAFE_FALLBACK` en `fr` / `derja` / `ar` / `en`.
- [ ] **Correctifs Mobile rapides**
  - Fichiers : [chatbotService.ts](file:///c:/AT/activitytn/src/services/chatbotService.ts), [ChatbotScreen.tsx](file:///c:/AT/activitytn/src/screens/ChatbotScreen.tsx)
  - Action : ne pas basculer sur les URLs de fallback en cas de `AbortError` dans `apiChatFetch()` ; passer le token dans `SecureStore` ; retirer `roleContext: 'anonyme'` hardcodé ; supprimer le fichier orphelin `src/screens/ChatbotScreen.tsx`.

---

## Priorité 2 — Mise à Niveau du Client Web (`landing`)

- [ ] **Refondre [ChatConversation.tsx](file:///c:/AT/landing/src/components/chat/ChatConversation.tsx) & `AssistantView.tsx`**
  - Corriger le payload : envoyer `lang` (au lieu de `language`) + header `Idempotency-Key`.
  - Migrer le stockage de `sessionStorage` (`Hamla-chat-*`) vers `localStorage` (`tfarhida-chat-session` / `tfarhida-chat-sessions`).
  - Afficher l'UI riche complète (conformément au Design System Tfarhida, `lucide-react`, zéro emoji) :
    - Cartes d'établissements (`metadata.cards`) avec badges promo/event et lien vers la fiche.
    - Plan multi-étapes (`metadata.planSteps`).
    - Boutons d'action (`metadata.actionButtons`).
    - Puces de suggestions cliquables (`suggestions`).
  - Intégrer la géolocalisation navigateur (`navigator.geolocation` → `hasGps`, `coords`) et rendre `/assistant` utilisable en plein écran dans `AssistantView.tsx`.

---

## Priorité 3 — Passage en Assistant Production (NLU, Perf MongoDB & Analytics)

### 3.1 Remplacer les Règles Littérales par des Intentions Génériques
- [ ] **Intentions dédiées de pilotage de plan**
  - Fichiers : [chatExplorerOrchestrator.service.js](file:///c:/AT/backend/services/chatbot/conversations/explorer/chatExplorerOrchestrator.service.js), [chatUnderstandingArbiter.service.js](file:///c:/AT/backend/services/chatbot/understanding/arbiter/chatUnderstandingArbiter.service.js), [supportedIntentContract.json](file:///c:/AT/backend/services/chatbot/understanding/fastPath/catalogs/supportedIntentContract.json)
  - Action : introduire `PLAN_MODIFY_STEP`, `PLAN_SUMMARY`, `PLAN_NEXT_STEP` (détectables en FR/Derja/AR/EN + LLM) pour remplacer les 5 phrases littérales du Scénario 24.
- [ ] **Généraliser `chatSafety.service.js`**
  - Fichier : [chatSafety.service.js](file:///c:/AT/backend/services/chatbot/capabilities/safety/chatSafety.service.js)
  - Action : remplacer les motifs littéraux sur-ajustés aux tests `#24/#28-#40` par des patterns sémantiques génériques (anti-fabrication, vie privée, prompt injection) sans bloquer les termes de loisirs.

### 3.2 Recherche Géospatiale & Performance MongoDB
- [ ] **Index géospatial `2dsphere` + `$geoNear`**
  - Fichiers : [Activity.js](file:///c:/AT/backend/models/Activity.js), [activityRepository.mongo.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityRepository.mongo.js)
  - Action : ajouter un champ GeoJSON `geoPoint: { type: "Point", coordinates: [lng, lat] }` indexé `2dsphere` pour trier par distance **avant** `.limit(40)`, et ajouter des index sur `isApproved`, `city`, `category`, `type`, `promotion.isPromo`.
- [ ] **Consolider `workflowState` & purger les caches RAM**
  - Fichiers : [chatSessionStatePersistence.service.js](file:///c:/AT/backend/services/chatbot/memory/persistence/chatSessionStatePersistence.service.js), [chatSession.service.js](file:///c:/AT/backend/services/chatSession.service.js)
  - Action : lire/écrire `workflowState` dans les 2 requêtes existantes (`getChatSession` + `appendChatExchange`) pour passer de 4 à 2 allers-retours MongoDB par tour, avec LRU/TTL borné (ou Redis en multi-instances).

### 3.3 Feedback, Analytics & Décision Partenaire
- [ ] **Boucle de feedback & analytics en base**
  - Action : créer `ChatFeedback` (`POST /api/chat/feedback` — pouce haut/bas sur Mobile & Web) et journaliser les `UNKNOWN`, recherches à 0 résultat et clics sur cartes.
- [ ] **Trancher sur `PARTNER_INTENTS`**
  - Action : soit activer le routage `PARTNER_INTENTS` uniquement pour `req.user?.role === "partner"`, soit supprimer les fichiers inutilisés (`fr/partnerHelp.Pool.json`, `fastPath/catalogs/fr/partner.json`, `partnerHelpTopics.json`).

---

## Vérifications après chaque Priorité

```powershell
# 1. Benchmarks Chatbot (ArchitectureGuard + Couches 0 à 7)
cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js

# 2. Tests unitaires Backend Chatbot & Recommandations
cd c:\AT\backend; node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js

# 3. TypeScript Mobile
cd c:\AT\activitytn; npx tsc --noEmit

# 4. Build Web (Priorité 2)
cd c:\AT\landing; npm run build
```
