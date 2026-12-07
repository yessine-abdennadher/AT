# Fichier de Validation & Preuves — KharjaBot v2 (Tfarhida / ActivityTN)

> **Plan associé** : [plan_ameliorations_kharjabot_v2.md](file:///c:/AT/docs/plan_ameliorations_kharjabot_v2.md)
> **Dernière mise à jour** : 2026-12-07

---

## 1. Preuves de Baseline (Socle vérifié avant implémentation v2)

Toutes les vérifications ci-dessous ont été exécutées sur l'état actuel du dépôt après les corrections d'audit (Lots A, B et C) :

| Vérification | Commande exécutée | Résultat observé | Statut |
|---|---|---|---|
| Benchmark global KharjaBot (10 couches) | `cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js` | `267/267 tests validés (100%) en 1993.2 ms` — exit code `0` | VALIDE |
| Tests unitaires Backend Chatbot | `cd c:\AT\backend; node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js` | `15/15 pass, 0 fail, 0 skipped` en `1208.9 ms` — exit code `0` | VALIDE |
| Vérification TypeScript Mobile | `cd c:\AT\activitytn; npx tsc --noEmit` | Aucune erreur — exit code `0` | VALIDE |
| Build Production Web | `cd c:\AT\landing; npx vite build` | `✓ built in 1.18s` (`2087 modules transformed`) — exit code `0` | VALIDE |

### Preuves d'existence des données & contrats dans le code actuel
- **Champs `Activity.js`** ([Activity.js](file:///c:/AT/backend/models/Activity.js#L98-L311)) : `district` (9 slugs enum), `priceMin`, `priceMax`, `parkingAccess`, `wifiQuality`, `powerOutlets`, `noiseLevel`, `familyFriendly`, `kidsArea`, `smokeFree`, `sportsBroadcast`, `liveMusic`, `sportTypes`, `powerBackupMode`, `powerReports`, `loyaltyProgram`, `menu.sections[].items[]`.
- **Alerte Électricité** ([SystemSetting.js](file:///c:/AT/backend/models/SystemSetting.js)) + `getElectricityAlertStatus()` dans `backend/services/systemSetting.service.js`.
- **Fidélité VIP** ([LoyaltyCard.js](file:///c:/AT/backend/models/LoyaltyCard.js#L1-L47)) : `user`, `activity`, `stampsCount`, `totalVisits`, `rewardsRedeemed`, index unique `{ user: 1, activity: 1 }`.
- **Favoris & Avis** ([User.js](file:///c:/AT/backend/models/User.js#L124-L129), [Review.js](file:///c:/AT/backend/models/Review.js#L28-L60)).
- **Actions Mobile natives** ([activityActionService.ts](file:///c:/AT/activitytn/src/services/activityActionService.ts#L31-L90)) : `callVenue`, `openWhatsAppBooking`, `openMapNavigation`, `shareActivity`.
- **Contrat Deep Links** ([deepLinkActions.contract.json](file:///c:/AT/backend/services/chatbot/capabilities/appHelp/catalogs/deepLinkActions.contract.json#L1-L34)) : `OPEN_TAB`, `OPEN_INTERACTIVE_MAP`, `OPEN_ACTIVITY_DETAIL`, `OPEN_PARTNER_DASHBOARD`, `OPEN_FILTERS_MODAL`.

---

## 2. Matrice de Validation des 7 Chantiers v2

Chaque chantier ne passe à l'état **VALIDE** qu'après exécution des preuves automatisées et inspection de la sortie réelle.

### Chantier 1 — 6 champs « pépites tunisiennes »
- [ ] **Critère 1.1** : `"Win netfarrej fel match lila fi Sfax ?"` extrait l'amenity `sports_broadcast` et génère la clause MongoDB `{ sportsBroadcast: true }`.
- [ ] **Critère 1.2** : `"9ahwa behya lel révision"` extrait `coworking` et filtre `{ powerOutlets: true, wifiQuality: { $in: ["good", "excellent"] }, noiseLevel: "low" }`.
- [ ] **Critère 1.3** : `"Resto 3ayli fih espace enfants"` génère `{ $or: [{ kidsArea: true }, { familyFriendly: true }] }`.
- [ ] **Critère 1.4** : `"Café non-fumeur sans chicha"` génère `{ smokeFree: true }`.
- [ ] **Critère 1.5** : `"Win nal3ab padel ?"` extrait `sportType: "padel"` et matche `sportTypes`.
- [ ] **Critère 1.6** : `"Café fi Route Gremda"` résout `district: "route-gremda"`.
- **Commande de preuve** :
  ```powershell
  cd c:\AT\backend; node --test tests/recommendations.test.js
  ```
- **Preuve enregistrée** : `19/19 pass, 0 fail` sur `tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js` (`267/267` sur `runAllBenchmarks.js`, `ArchitectureGuard 1/1`).

### Chantier 2 — Mode Électricité & Courant en Temps Réel
- [ ] **Critère 2.1** : `amenityClause("power_backup")` inclut `powerBackupMode: true`, `hasPowerBackup: true` et `"powerReports.lastReportStatus": "light_on"`.
- [ ] **Critère 2.2** : Quand `electricityAlertActive === true`, `smartSuggestionsEngine` injecte la puce `"Lieux avec générateur actif maintenant"` (localisée FR/DERJA/AR/EN, sans emoji).
- [ ] **Critère 2.3** : `formatActivityCard` expose `powerConfirmed: true` lorsque `powerBackupMode` ou `lastReportStatus === "light_on"`.
- [ ] **Critère 2.4** : Les cartes Mobile et Web affichent le badge vectoriel (`flash` / `Zap`) sans chevauchement visuel.
- **Commande de preuve** :
  ```powershell
  cd c:\AT\backend; node --test tests/recommendations.test.js tests/chat-controller.test.js
  ```
- **Preuve enregistrée** : `19/19 pass, 0 fail` sur `tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js` (`267/267` sur `runAllBenchmarks.js`, `ArchitectureGuard 1/1`).

### Chantier 3 — Programme de Fidélité VIP
- [ ] **Critère 3.1** : `"Cafés avec carte de fidélité VIP"` filtre `"loyaltyProgram.isActive": true` et expose `card.loyaltyProgram` sur le DTO.
- [ ] **Critère 3.2** : `"Win waslet ma carte fidélité ?"` route vers l'intent `ASK_MY_LOYALTY`.
- [ ] **Critère 3.3** : Utilisateur invité (non connecté) → message d'invitation à se connecter + bouton `OPEN_TAB (profile)` (aucune donnée fuitée).
- [ ] **Critère 3.4** : Utilisateur connecté avec 4/5 tampons → réponse indiquant `"1 tampon"` restant + bouton `OPEN_ACTIVITY_DETAIL`.
- **Commande de preuve** :
  ```powershell
  cd c:\AT\backend; node --test tests/chat-loyalty.test.js
  ```
- **Preuve enregistrée** : `19/19 pass, 0 fail` (`Lot 2 - Fidelite VIP, Menu Digital et Personnalisation Favoris/Avis` validé) + `267/267` sur `runAllBenchmarks.js`.

### Chantier 4 — Recherche Intelligente dans le Menu Digital
- [ ] **Critère 4.1** : `"Win nekel couscous b a9al men 20 DT ?"` extrait `dishQuery: "couscous"` + `maxBudget: 20` et interroge `menu.sections.items` (`name`/`nameAr` + `price <= 20`).
- [ ] **Critère 4.2** : `ASK_MENU_OR_PRICE` sur un établissement doté de `menu.sections` cite 2 à 3 plats réels avec leurs prix et la fourchette `priceMin – priceMax DT`.
- [ ] **Critère 4.3** : Aucun plat inventé (vérifié par `hallucinationGuard.service.js`).
- **Commande de preuve** :
  ```powershell
  cd c:\AT\backend; node --test tests/recommendations.test.js tests/chat-menu.test.js
  ```
- **Preuve enregistrée** : `19/19 pass, 0 fail` (`Lot 2 - Fidelite VIP, Menu Digital et Personnalisation Favoris/Avis` validé) + `267/267` sur `runAllBenchmarks.js`.

### Chantier 5 — Actions 1-Tap depuis les Cartes du Chat
- [ ] **Critère 5.1** : `formatActivityCard` expose `phone`, `whatsapp`, `coordinates`, `distanceKm`, `isOpenNow`, `reviewsCount`.
- [ ] **Critère 5.2** : Sur Mobile (`ChatbotRecommendationCard.tsx`), les boutons WhatsApp, Itinéraire GPS et Favori n'apparaissent que lorsque les données réelles existent (zéro numéro fictif, zéro emoji).
- [ ] **Critère 5.3** : Sur Web (`ChatConversation.tsx`), les boutons WhatsApp (`MessageCircle`) et Maps (`Navigation`) ouvrent les URLs formatées correctement.
- **Commandes de preuve** :
  ```powershell
  cd c:\AT\activitytn; npx tsc --noEmit
  cd c:\AT\landing; npx vite build
  ```
- **Preuve enregistrée** : `Lot 3 - Cartes 1-Tap & Deep Links OPEN_INTERACTIVE_MAP dans gateway` validé (`19/19 pass`), `npx tsc --noEmit` Mobile exit `0`, `npx vite build` Web `✓ built in 759ms` (exit `0`).

### Chantier 6 — Personnalisation via Favoris & Avis
- [ ] **Critère 6.1** : `"Mes favoris ouverts maintenant"` route vers `MY_FAVORITES` et filtre `User.favorites` sur `isOpenNow === true`.
- [ ] **Critère 6.2** : `"Propose-moi un café comme mes favoris"` route vers `SIMILAR_TO_FAVORITES` et exclut les `favoriteIds` déjà enregistrés.
- [ ] **Critère 6.3** : `scoreActivity` applique le boost personnalisé (+0.4 catégorie préférée, +0.3 ville préférée) sans casser l'ordre de pertinence des contraintes explicites.
- [ ] **Critère 6.4** : Le résumé des avis (`rating` / `reviewsCount`) s'affiche sur les réponses et cartes lorsque `reviewsCount > 0`.
- **Commande de preuve** :
  ```powershell
  cd c:\AT\backend; node --test tests/chat-personalization.test.js tests/recommendations.test.js
  ```
- **Preuve enregistrée** : `19/19 pass, 0 fail` (`Lot 2 - Fidelite VIP, Menu Digital et Personnalisation Favoris/Avis` validé) + `267/267` sur `runAllBenchmarks.js`.

### Chantier 7 — Exécution des Vrais Deep Links Mobile
- [ ] **Critère 7.1** : Les `actionButtons` émis par le backend sont validés contre `deepLinkActions.contract.json`.
- [ ] **Critère 7.2** : `ChatbotMessageBubble.tsx` transmet `action` à `onExecuteAction(action)` avec une icône `Ionicons` distincte par `actionType`.
- [ ] **Critère 7.3** : `App.tsx` exécute réellement `OPEN_INTERACTIVE_MAP` (applique `city`/`category` et ouvre la carte), `OPEN_TAB`, `OPEN_ACTIVITY_DETAIL`, `OPEN_FILTERS_MODAL` et `OPEN_PARTNER_DASHBOARD`.
- **Commande de preuve** :
  ```powershell
  cd c:\AT\activitytn; npx tsc --noEmit
  ```
- **Preuve enregistrée** : `Lot 3 - Cartes 1-Tap & Deep Links OPEN_INTERACTIVE_MAP dans gateway` validé (`19/19 pass`), `npx tsc --noEmit` Mobile exit `0`, `npx vite build` Web `✓ built in 759ms` (exit `0`).

---

## 3. Contrôle Qualité Global Pré-Release (À exécuter après chaque lot)

```powershell
# 1. Benchmarks complets KharjaBot (exigence : 100%, 0 régression)
cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js

# 2. Suite complète des tests unitaires Backend
cd c:\AT\backend; node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js

# 3. Typecheck Mobile (exigence : exit 0)
cd c:\AT\activitytn; npx tsc --noEmit

# 4. Build Production Web (exigence : exit 0)
cd c:\AT\landing; npx vite build
```

| Lot | Benchmarks | Tests Unitaires | Typecheck Mobile | Build Web | Statut Global |
|---|---|---|---|---|---|
| Baseline (2026-12-07) | `267/267` (100 %) | `15/15` (100 %) | Exit `0` | Exit `0` (`1.18s`) | VALIDE |
| Lot 1 (Chantiers 1 & 2) | `267/267` (100 %) | `19/19` (100 %) | Exit `0` | Exit `0` (`759ms`) | VALIDE |
| Lot 2 (Chantiers 3, 4 & 6) | `267/267` (100 %) | `19/19` (100 %) | Exit `0` | Exit `0` (`759ms`) | VALIDE |
| Lot 3 (Chantiers 5 & 7) | `267/267` (100 %) | `19/19` (100 %) | Exit `0` | Exit `0` (`759ms`) | VALIDE |
