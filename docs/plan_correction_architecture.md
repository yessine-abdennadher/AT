# Plan de Correction d'Architecture — Tfarhida / ActivityTN (Cible > 95 %)

> **Date** : 2026-12-07
> **Portée** : Chatbot Backend (`c:\AT\backend\services\chatbot`), Backend Express (`c:\AT\backend`), Mobile (`c:\AT\activitytn`), Web (`c:\AT\landing`)
> **Objectif** : Éliminer 100 % des violations de couches réelles (y compris celles aujourd'hui invisibles à `architectureCheck.js`), isoler strictement l'accès MongoDB dans les repositories `*.mongo.js` et services, découpler les composants UI Mobile/Web, et réaligner la documentation sur le code réel.

---

## Synthèse des Scores & Objectifs

| Couche / Projet | Score initial | Cible | Chantiers principaux |
|---|---|---|---|
| Chatbot Backend (`backend/services/chatbot/`) | 80 / 100 | >= 96 / 100 | Durcir `architectureCheck.js` + corriger les 5 violations de couches + aligner la doc |
| Backend Express (`backend/`) | 75 / 100 | >= 95 / 100 | Nettoyer les 6 contrôleurs qui importent `models/` + découper les 3 services God Files |
| Web (`landing/`) | 85 / 100 | >= 95 / 100 | Sortir `apiRequest` de `AuthModal.tsx`, découper les 4 composants lourds, MAJ `security-architecture.md` |
| Mobile (`activitytn/`) | 65 / 100 | >= 90 / 100 | Découpler les composants chatbot/UI de `services/`, découper les écrans > 1 000 L, préparer le routeur |

---

## Lot A — Durcissement d'`ArchitectureGuard` & Correction des 5 Violations du Chatbot (Priorité P0)

### A.1 Durcir `backend/services/chatbot/benchmarks/architectureCheck.js`
**Problème actuel** : `architectureCheck.js` ne scanne que les `import ... from` statiques, ne vérifie pas `memory/`, `analytics/`, ni les imports `mongoose` / `/models/` dans `capabilities/` (hors `*.mongo.js`).

**Règles à ajouter dans `FORBIDDEN_RULES`** :
1. **Scan des `import(...)` dynamiques** en plus des `import ... from` statiques (`/(?:import\s+.*from\s+|import\s*\(\s*)['"]([^'"]+)['"]/g`).
2. **`memory/`** : interdiction d'importer `/understanding/`, `/capabilities/`, `/conversations/`, `/responses/` (autoriser uniquement `memory/`, `shared/`, et `models/ChatSession` uniquement dans `memory/persistence/*.js`).
3. **`capabilities/`** : interdiction d'importer `mongoose` ou `/models/` dans tout fichier qui ne se termine **pas** par `.mongo.js` (exception explicite : `*Repository.mongo.js`).
4. **`analytics/`** : interdiction d'importer `mongoose` ou `/models/` directement (doit passer par `chatSession.service.js` ou un repository dédié).
5. **`understanding/`**, **`responses/`**, **`guards/`** : conserver les règles existantes + étendre le blocage aux imports dynamiques.

### A.2 Corriger l'inversion de dépendance `memory/` → `understanding/`
- **Violation vérifiée** : [chatWorkflowStateSchema.service.js](file:///c:/AT/backend/services/chatbot/memory/conversation/chatWorkflowStateSchema.service.js#L1) importe `TURN_STATUSES` depuis `../../understanding/arbiter/contracts/turnUnderstanding.contract.js`.
- **Correction** :
  1. Créer `backend/services/chatbot/shared/contracts/turnStatus.contract.js` exportant `TURN_STATUSES`.
  2. Ré-exporter `TURN_STATUSES` depuis `understanding/arbiter/contracts/turnUnderstanding.contract.js` pour rétrocompatibilité.
  3. Mettre à jour `memory/conversation/chatWorkflowStateSchema.service.js` pour importer `TURN_STATUSES` depuis `../../shared/contracts/turnStatus.contract.js`.

### A.3 Isoler strictement Mongoose / `models/` dans les repositories `*.mongo.js`
- **Violations vérifiées dans `capabilities/`** :
  1. `capabilities/recommendations/chatRecommendationBridge.service.js` importe `mongoose` et `../../../../models/Activity.js`.
  2. `capabilities/loyalty/loyaltyStatus.service.js` importe `mongoose` et `../../../../models/LoyaltyCard.js`.
  3. `capabilities/personalization/userPreferenceProfile.service.js` importe `mongoose`, `../../../../models/User.js` et `../../../../models/Activity.js`.
- **Correction** :
  1. **Recommendations** : déplacer la requête `neighQuery` (`Activity.find(...)`) de `chatRecommendationBridge.service.js` vers une méthode `repository.findByNeighborhood(...)` dans `capabilities/recommendations/activityRepository.mongo.js` et vérifier l'état DB via `repository.isConnected?.()`.
  2. **Loyalty** : extraire la requête `LoyaltyCard.find(...)` dans `capabilities/loyalty/loyaltyRepository.mongo.js` et injecter `repository` dans `loyaltyStatus.service.js` (rend le service 100 % testable sans MongoDB).
  3. **Personalization** : extraire les requêtes `User.findById` / `Activity.find` dans `capabilities/personalization/userPreferenceRepository.mongo.js` et injecter `repository` dans `userPreferenceProfile.service.js`.

### A.4 Déplacer tous les textes / suggestions utilisateur hors de `capabilities/` et `conversations/`
- **Violations vérifiées** :
  1. [chatOutingPlanResponse.service.js](file:///c:/AT/backend/services/chatbot/capabilities/actionPlanning/chatOutingPlanResponse.service.js#L1-L30) contient `PLAN_SUGGESTIONS` et `RESUME_ACK_TEXTS` en FR/Derja/AR/EN dans `capabilities/`.
  2. `conversations/explorer/chatExplorerOrchestrator.service.js` construit encore des chaînes localisées en dur (`ASK_AMENITIES`, `ASK_MENU_OR_PRICE`, `handleFavorites`, `OPEN_INTERACTIVE_MAP` label).
- **Correction** :
  1. Déplacer `chatOutingPlanResponse.service.js` vers `backend/services/chatbot/responses/planning/chatOutingPlanResponse.service.js` et mettre à jour les imports dans `chatExplorerOrchestrator.service.js` et les benchmarks.
  2. Centraliser les gabarits localisés (`ASK_AMENITIES`, `ASK_MENU_OR_PRICE`, `MY_FAVORITES`, `SIMILAR_TO_FAVORITES`, `mapActionLabel`) dans `responses/resolution/explorerMessages.json` et les résoudre via `getExplorerMessage(...)`.

### A.5 Supprimer l'accès direct au modèle dans `analytics/`
- **Violation vérifiée** : [phraseExtractor.service.js](file:///c:/AT/backend/services/chatbot/analytics/phraseExtractor.service.js#L1) importe `../../../models/ChatSession.js`.
- **Correction** :
  1. Ajouter une méthode `listRecentSessionsForAnalytics({ limit })` dans `backend/services/chatSession.service.js`.
  2. Remplacer l'import `ChatSession` dans `phraseExtractor.service.js` par `listRecentSessionsForAnalytics` (ou injection d'un `sessionReader`).

### A.6 Réaligner la documentation & découper les 2 gros fichiers chatbot
- **Documentation** :
  - Mettre à jour `backend/services/chatbot/docs/architecture_understanding_intents.md` pour refléter l'implémentation réelle (vecteurs FNV-1a + TF-IDF local, sans `@huggingface/transformers`).
  - Mettre à jour `backend/services/chatbot/docs/architecture_app_help.md` pour documenter que `PARTNER_INTENTS` sont redirigés vers `HELP_GENERAL` (scope explorateur uniquement).
  - Vérifier la synchro Git/Remote de `chatCardFormatter.service.js` (`powerConfirmed`, `loyaltyProgram`, `distanceKm`, `isOpenNow`, `phone`, `whatsapp`, `coordinates`) avec le commit mobile `aa6fb39`.
- **Découpage progressif** :
  - Extraire les lexiques statiques (`AMENITY_KEYWORDS`, `SPORT_TYPE_KEYWORDS`, `DISTRICT_SLUG_ALIASES`, `DISH_KEYWORDS`) de `chatOutingConstraints.service.js` (700 L) vers `understanding/constraints/catalogs/constraintKeywords.catalog.js`.
  - Extraire `handleDetail`, `handleCompare`, `handlePlan`, `handleLoyalty`, `handleFavorites` de `chatExplorerOrchestrator.service.js` (800 L) vers `conversations/explorer/handlers/`.

---

## Lot B — Nettoyage des 6 Contrôleurs Express & Découpage des Services God Files (Priorité P1)

### B.1 Supprimer les imports directs de `models/` dans les 6 contrôleurs
Violations vérifiées dans `backend/controllers/` :
1. `controllers/auth.controller.js` (`User`) → déplacer les requêtes dans `services/auth.service.js`.
2. `controllers/category.controller.js` (`Category`) → créer `services/category.service.js`.
3. `controllers/city.controller.js` (`City`) → créer `services/city.service.js`.
4. `controllers/chatbot/chatFeedback.controller.js` (`ChatFeedback`) → créer `services/chatFeedback.service.js` (`upsertChatFeedback`).
5. `controllers/partnerPush.controller.js` (`User`) → déplacer la requête `User` dans `services/partnerPush.service.js` (ou `notification.service.js`).
6. `controllers/upload.controller.js` (`Activity`) → déplacer la vérification/mise à jour `Activity` dans `services/upload.service.js`.

**Règle cible** : `0` occurrence de `from '../models/` ou `from '../../models/` dans `backend/controllers/**/*.js`.

### B.2 Découper les 3 services monolithiques (> 500 lignes)
- `services/auth.service.js` (~960 L) → découper en :
  - `services/auth/authTokens.service.js` (JWT, refresh tokens, sessions),
  - `services/auth/authOAuth.service.js` (Google / Facebook),
  - `services/auth/authOtp.service.js` (OTP / vérification email / reset password),
  - `services/auth.service.js` (façade conservant tous les exports existants).
- `services/admin.service.js` (~605 L) → découper en `adminModeration.service.js`, `adminStats.service.js`, `adminUsers.service.js` + façade.
- `services/upload.service.js` (~505 L) → découper en `uploadValidation.service.js` (magic bytes, tailles, MIME) + `uploadStorage.service.js` (Cloudinary/local) + façade.

---

## Lot C — Découplage Mobile & Web (Priorité P1 / P2)

### C.1 Découplage immédiat des composants Chatbot Mobile (P1)
- **`ChatbotMessageBubble.tsx`** : retirer `import { chatbotService } from '../../../services/chatbotService'`; recevoir `onSubmitFeedback?: (messageId: string, rating: 'up' | 'down') => void` depuis `useChatbot.ts` → `ChatbotScreenTab.tsx` → `ChatbotMessageList.tsx` → `ChatbotMessageBubble.tsx`.
- **`ChatbotRecommendationCard.tsx`** : retirer `import { activityActionService } from '../../../services/activityActionService'`; recevoir `onOpenWhatsApp?: (card: ChatCardItem) => void` et `onOpenDirections?: (card: ChatCardItem) => void` depuis `ChatbotScreenTab.tsx`.

### C.2 Découplage Web (`landing/`) (P1)
- **`landing/src/components/ui/AuthModal.tsx`** : déplacer les appels `apiRequest(...)` dans `landing/src/services/authService.ts`.
- **Mise à jour documentation** : actualiser `backend/docs/security-architecture.md` pour refléter la restauration de session Web existante.
- **Découpage progressif des 4 composants lourds (> 750 L)** : `PartnerOnboardingModal.tsx`, `AuthModal.tsx`, `PartnerActivityEditorTabs.tsx`, `Navbar.tsx` (extraire chaque étape/onglet en sous-composant dédié).

### C.3 Refonte progressive Mobile (P2 — sans casser la prod)
- **Réduction des 27 composants couplés à `services/`** : migrer par domaine (1. Chatbot, 2. Cartes d'activités `ExploreActivityCard` / `CompactActivityCard`, 3. Sections fiche activité `ActivityReviewsSection` / `ActivityLoyaltyCard`).
- **Découpage des 6 fichiers > 1 000 L** :
  - `activityService.ts` (1 338 L) → splitter en `activityReadService.ts`, `activityMutationService.ts`, `activityReviewService.ts`, `activityPartnerService.ts` avec ré-export depuis `activityService.ts`.
  - `PartnerDashboardScreen.tsx`, `AdminDashboardScreen.tsx`, `PartnerBroadcastPushModal.tsx`, `ActivityReviewsSection.tsx`, `PartnerMenuModal.tsx` → extraire les onglets/sections en sous-composants + hooks métier.
- **Navigation `App.tsx` (895 L)** : extraire d'abord un `useAppNavigationState` hook dédié (transition sûre sans régression), puis migrer vers `@react-navigation/native` dans une branche dédiée.

---

## Ordre d'Exécution & Stratégie Zéro Régression

1. **Lot A** (Chatbot `architectureCheck.js` durci + 5 corrections de couches + docs) — impact immédiat sur la qualité architecturale du cœur IA, vérifié à 100 % par les benchmarks + tests unitaires.
2. **Lot B.1** (6 contrôleurs Express → services) — rapide, fort gain d'isolation MVC.
3. **Lot C.1 & C.2** (Découplage Chatbot Mobile + `AuthModal.tsx` Web + `security-architecture.md`).
4. **Lot B.2 & C.3** (Découpage progressif des fichiers > 500–1 000 L par PR/lot isolé pour minimiser les risques de fusion).
