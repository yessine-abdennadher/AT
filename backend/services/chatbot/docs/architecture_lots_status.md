# Suivi d'État & Validation des Lots — Chatbot (Tfarhida AI / KharjaBot)

Ce fichier suit l'avancement et la validation de chaque lot défini dans [architecture_action_plan.md](file:///c:/AT/backend/services/chatbot/docs/architecture_action_plan.md).

> **Légende des statuts :**
> - `À faire` : non commencé
> - `En cours` : modifications en cours
> - `Implémenté (Non validé)` : code écrit, tests/benchmarks non encore validés
> - `Validé` : implémenté ET vérifié avec 100% de réussite sur les critères de sortie

---

## Tableau de Bord Global

| Phase | Lot | Titre | État | Validation | Dernière vérification |
|---|---|---|---|---|---|
| **Phase 1 (P0)** | **Lot 1.1** | Moteur de Recommandation MongoDB & Alignement `Activity.js` | `À faire` | `Non validé` | — |
| **Phase 1 (P0)** | **Lot 1.2** | Bugs Critiques NLU, Arbitre & Classifieur LLM | `À faire` | `Non validé` | — |
| **Phase 2 (P0/P1)** | **Lot 2.1** | Persistance `ChatSession`, Sécurité HTTP & Retrait Fuites | `À faire` | `Non validé` | — |
| **Phase 2 (P0/P1)** | **Lot 2.2** | Contrat Backend ↔ Mobile (`planSteps`, `actionButtons`, GPS, UI) | `À faire` | `Non validé` | — |
| **Phase 3 (P1)** | **Lot 3.1** | Mémoire Multi-Tours & Planification DAG | `À faire` | `Non validé` | — |
| **Phase 3 (P1)** | **Lot 3.2** | Guards, Sécurité & Pool de Réponses | `À faire` | `Non validé` | — |
| **Phase 3 (P1)** | **Lot 3.3** | Hygiène NLU & Alignement Taxonomie | `À faire` | `Non validé` | — |
| **Phase 4 (P2/Prod)** | **Lot 4.1** | ONNX MiniLM, Geo National, NER, Télémétrie & Actions Cartes | `À faire` | `Non validé` | — |

---

## Détail par Lot

### Phase 1 — Corrections Critiques Backend & NLU (P0)

#### Lot 1.1 — Moteur de Recommandation MongoDB & Alignement `Activity.js`
- **État :** `À faire` | **Validation :** `Non validé`
- **Sous-tâches :**
  - [ ] Suppression du double filtre `query.city` cassant l'Arabe et les délégations (`activity-recommendation.service.js`)
  - [ ] Séparation filtres durs (`$and`: `isApproved`, `city`, `category`/`type`, `budgetMax`, `hasPromo`, `hasEvent`, `excluded`, `amenities`) vs scoring souple
  - [ ] Transmission `hasEvent`, `excluded`, `amenities`, `vibes`, `userCoords` depuis `chatRecommendationBridge.service.js` + logging erreurs + ordre de relaxation corrigé
  - [ ] Alignement `activityDetailResponder`, `activityQueryBuilder`, `activityRanker` et `chatCardFormatter` (`rating: null`) sur `Activity.js`
- **Preuve de validation :** —

#### Lot 1.2 — Bugs Critiques NLU, Arbitre & Classifieur LLM
- **État :** `À faire` | **Validation :** `Non validé`
- **Sous-tâches :**
  - [ ] Protection des négations contre la réinjection `mergeRuleConstraints`
  - [ ] Préservation complète des contraintes sur chemins LLM et `pendingQuestion`
  - [ ] Correction `ARABIZI_TOKEN_REGEX` (nombres/unités), `ENGLISH_HINT_REGEX` (emprunts FR/EN) et `languageContinuity.policy.js`
  - [ ] Parsing JSON défensif + logs structurés + circuit-breaker LLM + `systemInstruction` + correction `usedMiniLm` / `llmModel`
  - [ ] Hachage signé `±1` en 512 dimensions dans `chatMiniLmEmbedder.service.js` + option ONNX `dtype: "q8"`
- **Preuve de validation :** —

---

### Phase 2 — Persistance, Contrat API & Mobile (P0/P1)

#### Lot 2.1 — Persistance `ChatSession`, Sécurité HTTP & Retrait des Fuites
- **État :** `À faire` | **Validation :** `Non validé`
- **Sous-tâches :**
  - [ ] Stockage `workflowState` en MongoDB (`ChatSession.js`) + index `userId` + TTL + suppression rôles legacy RH
  - [ ] `optionalAuth` sur `/api/chat/*` + rate-limit sur `GET /history/:sessionId` + `Idempotency-Key` sur `/send`
  - [ ] Validation stricte `coords` + transmission `lang` + retrait `metadata.trace` public + réponse légère `{ success, reply, sessionId }`
  - [ ] Fallback gracieux localisé dans `chatMessage.controller.js`
- **Preuve de validation :** —

#### Lot 2.2 — Contrat Backend ↔ Mobile & UX Client
- **État :** `À faire` | **Validation :** `Non validé`
- **Sous-tâches :**
  - [ ] Émission et rendu mobile de `planSteps` (avec `activity.id` valide) et `actionButtons` typés
  - [ ] Suppression du double appel `getOrCreateSession('fr')` dans `chatbotService.ts` + sync `currentSessionRef` sur 404
  - [ ] Correction race condition GPS & position fraîche dans `useChatbot.ts`
  - [ ] Suppression emoji `📍` (Zéro Emoji), badges `promotion`/`events`, bouton Réessayer, `maxLength={1000}`, `FlatList`, RTL et `SecureStore`
- **Preuve de validation :** —

---

### Phase 3 — Fiabilité Multi-Tours, Guards, Planification & Catalogues (P1)

#### Lot 3.1 — Mémoire Multi-Tours & Planification DAG
- **État :** `À faire` | **Validation :** `Non validé`
- **Sous-tâches :**
  - [ ] Inclusion `hasEvent` et `lastResults` dans schéma/merge/reset + réinitialisation `hasContradiction` & `neighborhood` sur changement de ville
  - [ ] Support réinitialisation ciblée (puce *"Toutes les sorties"*, retrait de filtre)
  - [ ] Câblage `NEXT_STEP` / `CHANGE_STEP`, répartition budget multi-étapes, garde double pause, correction `price === 0`
- **Preuve de validation :** —

#### Lot 3.2 — Guards, Sécurité & Pool de Réponses
- **État :** `À faire` | **Validation :** `Non validé`
- **Sous-tâches :**
  - [ ] Normalisation `+216` dans `hallucinationGuard` + localisation fallback
  - [ ] Flag `/g` et contrôle `cards`/`actionButtons` dans `roleIsolationGuard` + masquage clés API brutes dans `privacyLeakGuard`
  - [ ] Correction faux positifs loisirs dans `chatSafety.service.js`
  - [ ] Allowlist sur `useLead` dans `llmVariantGenerator` + header `x-goog-api-key` + complétion `en/responses.Pool.json` + `Intl.PluralRules`
- **Preuve de validation :** —

#### Lot 3.3 — Hygiène NLU & Alignement Taxonomie
- **État :** `À faire` | **Validation :** `Non validé`
- **Sous-tâches :**
  - [ ] Alignement `"bien-etre"`, `VALID_AMENITIES`, `ASK_AMENITIES`, `CONFIRM_PENDING`
  - [ ] Retrait `budgetLevel: "low"` forcé de `maximum_budget`
  - [ ] Resserrage correction floue (`dist < 0.7`) + normalisation `ARABIC_PROTECTED_TOKENS` + précompilation regex & TF-IDF
- **Preuve de validation :** —

---

### Phase 4 — Évolutions Production & Nouvelles Capacités (P2 / Roadmap)

#### Lot 4.1 — Capacités Production
- **État :** `À faire` | **Validation :** `Non validé`
- **Sous-tâches :**
  - [ ] Runtime ONNX MiniLM / E5 actif + marge de confiance
  - [ ] Catalogue national `tunisiaNeighborhoods.json`
  - [ ] NER établissements, coréférence ordinaux & `COMPARE_ACTIVITIES`
  - [ ] Télémétrie structurée + `POST /api/chat/feedback` + `GET/DELETE /api/chat/sessions`
  - [ ] Actions directes sur cartes & nettoyage code mort (`ChatbotScreen.tsx`, `partnerHelp.Pool.json`)
- **Preuve de validation :** —
