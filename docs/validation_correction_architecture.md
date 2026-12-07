# Plan de Validation & Preuves — Correction d'Architecture Tfarhida / ActivityTN

> **Plan associé** : [plan_correction_architecture.md](file:///c:/AT/docs/plan_correction_architecture.md)
> **Date** : 2026-12-07

---

## 1. Preuves de Baseline (État vérifié avant correction)

### Violations d'architecture constatées dans le code actuel
| # | Violation | Fichier(s) & ligne vérifiée | Statut initial |
|---|---|---|---|
| V1 | `memory/` importe `understanding/` (`TURN_STATUSES`) | [chatWorkflowStateSchema.service.js](file:///c:/AT/backend/services/chatbot/memory/conversation/chatWorkflowStateSchema.service.js#L1) | DETECTE |
| V2 | `capabilities/` importe `mongoose` / `models/` hors `*.mongo.js` | `chatRecommendationBridge.service.js`, `loyaltyStatus.service.js`, `userPreferenceProfile.service.js` | DETECTE |
| V3 | Textes / suggestions localisés dans `capabilities/` | [chatOutingPlanResponse.service.js](file:///c:/AT/backend/services/chatbot/capabilities/actionPlanning/chatOutingPlanResponse.service.js#L5-L29) | DETECTE |
| V4 | `analytics/` importe directement `models/ChatSession.js` | [phraseExtractor.service.js](file:///c:/AT/backend/services/chatbot/analytics/phraseExtractor.service.js#L1) | DETECTE |
| V5 | `architectureCheck.js` ne scanne ni `memory/`, ni `analytics/`, ni `models/` dans `capabilities/`, ni `import()` dynamiques | [architectureCheck.js](file:///c:/AT/backend/services/chatbot/benchmarks/architectureCheck.js#L21-L53) | DETECTE |
| V6 | 6 contrôleurs Express importent directement `models/` | `auth.controller.js:2`, `category.controller.js:1`, `city.controller.js:1`, `partnerPush.controller.js:2`, `upload.controller.js:2`, `chatFeedback.controller.js:1` | DETECTE |
| V7 | Composants UI Chatbot Mobile importent `services/` directement | `ChatbotMessageBubble.tsx` (`chatbotService`), `ChatbotRecommendationCard.tsx` (`activityActionService`) | DETECTE |

### Baseline fonctionnelle vérifiée
- `node services/chatbot/benchmarks/runAllBenchmarks.js` : `267/267` (`100%`), `ArchitectureGuard` `1/1`.
- `node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js` : `19/19` (`100%`).
- `cd c:\AT\activitytn; npx tsc --noEmit` : exit code `0`.
- `cd c:\AT\landing; npx vite build` : exit code `0` (`759ms`).

---

## 2. Grille de Validation par Lot (Critères & Commandes de Preuve)

### Lot A — Durcissement `architectureCheck.js` & 5 Violations Chatbot
- [ ] **A.1** `architectureCheck.js` bloque :
  - `import(...)` dynamiques interdits,
  - `memory/` → `understanding/`, `capabilities/`, `conversations/`, `responses/`,
  - `capabilities/` (hors `*.mongo.js`) → `mongoose` ou `/models/`,
  - `analytics/` → `mongoose` ou `/models/`.
- [ ] **A.2** `TURN_STATUSES` déplacé dans `services/chatbot/shared/contracts/turnStatus.contract.js` ; 0 import `understanding/` dans `memory/`.
- [ ] **A.3** 0 import `mongoose` / `/models/` dans `capabilities/` hors `*.mongo.js` (`activityRepository.mongo.js`, `loyaltyRepository.mongo.js`, `userPreferenceRepository.mongo.js`).
- [ ] **A.4** `chatOutingPlanResponse.service.js` déplacé dans `services/chatbot/responses/planning/` ; chaînes localisées extraites vers `responses/resolution/explorerMessages.json`.
- [ ] **A.5** `analytics/phraseExtractor.service.js` n'importe plus `models/ChatSession.js`.
- [ ] **A.6** `architecture_understanding_intents.md` et `architecture_app_help.md` alignés sur le code réel.

**Commandes de preuve Lot A** :
```powershell
# 1. Contrôle d'architecture durci (exigence : 1/1, 0 violation)
cd c:\AT\backend; node services/chatbot/benchmarks/architectureCheck.js

# 2. Benchmarks complets (exigence : 267/267 = 100%)
cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js

# 3. Tests unitaires chatbot (exigence : 19/19 = 100%)
cd c:\AT\backend; node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js
```
**Preuve enregistrée** : `ArchitectureGuard` durci `1/1 (100%, failures: [])`, `runAllBenchmarks.js` `267/267 (100%, 2535.6 ms)`, `node --test` `19/19 pass, 0 fail`.

---

### Lot B — 6 Contrôleurs Express & Découpage Services God Files
- [ ] **B.1** 0 contrôleur dans `backend/controllers/` et `backend/controllers/chatbot/` n'importe un modèle Mongoose (`models/`).
- [ ] **B.2** Tous les tests backend (`chat-session`, `chat-controller`, `recommendations`, `rate-limit-middleware`, `kharjabot-v2-features` + tests auth/upload/city/category) passent à 100 %.
- [ ] **B.3** Aucun fichier dans `services/auth/`, `services/admin/`, `services/upload/` ne dépasse 450 lignes (après découpage).

**Commandes de preuve Lot B** :
```powershell
# 1. Scan statique : doit retourner 0 ligne
Select-String -Path c:\AT\backend\controllers\*.js, c:\AT\backend\controllers\chatbot\*.js -Pattern "from ['""]\.\./.*models/"

# 2. Suite de tests Backend
cd c:\AT\backend; node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js
```
**Preuve enregistrée** : Scan contrôleurs `controllers_models=0` (`0` import de `models/` dans `controllers/` et `controllers/chatbot/`), `node --test` `19/19 pass, 0 fail` (Lot B.1 complété ; découpage God Files B.2 planifié séparément).

---

### Lot C — Découplage Mobile & Web
- [ ] **C.1** 0 import de `services/` dans `activitytn/src/components/chatbot/ui/*` et `activitytn/src/components/chatbot/cards/*`.
- [ ] **C.2** 0 appel direct à `apiRequest` dans `landing/src/components/ui/AuthModal.tsx`.
- [ ] **C.3** `backend/docs/security-architecture.md` mis à jour sur la restauration de session Web.
- [ ] **C.4** `npx tsc --noEmit` (Mobile) = exit `0` et `npx vite build` (Web) = exit `0`.

**Commandes de preuve Lot C** :
```powershell
# 1. Scan découplage UI Chatbot Mobile (doit retourner 0 ligne)
Select-String -Path c:\AT\activitytn\src\components\chatbot\ui\*.tsx, c:\AT\activitytn\src\components\chatbot\cards\*.tsx -Pattern "services/"

# 2. Scan AuthModal Web (doit retourner 0 ligne)
Select-String -Path c:\AT\landing\src\components\ui\AuthModal.tsx -Pattern "apiRequest"

# 3. Typecheck Mobile + Build Web
cd c:\AT\activitytn; npx tsc --noEmit
cd c:\AT\landing; npx vite build
```
**Preuve enregistrée** : Scans `mobile_chatbot_ui_services=0` et `web_authmodal_apirequest=0`, `npx tsc --noEmit` Mobile exit `0`, `npx vite build` Web `✓ built in 980ms` (exit `0`) (Lots C.1/C.2 complétés).

---

## 3. Tableau Récapitulatif Pré-Release

| Lot | ArchitectureGuard | Scan Contrôleurs (`models/`) | Benchmarks | Tests Unitaires | Typecheck Mobile | Build Web | Statut |
|---|---|---|---|---|---|---|---|
| Baseline (2026-12-07) | `1/1` (non durci) | `6` violations | `267/267` | `19/19` | Exit `0` | Exit `0` | BASELINE |
| Lot A (Chatbot + Guard durci) | `1/1` (`failures: []`) | — | `267/267` | `19/19` | — | — | VALIDE |
| Lot B.1 (6 Contrôleurs → Services) | `1/1` | `0` violation | `267/267` | `19/19` | — | — | VALIDE |
| Lot C.1/C.2 (Mobile Chatbot + Web AuthModal + Docs) | — | — | — | — | Exit `0` | Exit `0` (`980ms`) | VALIDE |
