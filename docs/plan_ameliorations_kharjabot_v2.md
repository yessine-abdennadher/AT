# Plan Complet d'Améliorations Produit — KharjaBot v2 (Tfarhida / ActivityTN)

> **Date** : 2026-12-07
> **Portée** : Backend (`c:\AT\backend`), Mobile (`c:\AT\activitytn`), Web (`c:\AT\landing`)
> **Objectif** : Connecter KharjaBot à toute la richesse déjà présente dans les modèles MongoDB (`Activity`, `SystemSetting`, `LoyaltyCard`, `User`, `Review`) et dans les services mobiles (`activityActionService.ts`, `loyaltyService.ts`, navigation/carte interactive) tout en respectant le Brand Book Tfarhida (100 % icônes vectorielles `Ionicons`/`lucide-react`, zéro emoji en UI/code, zéro numéro de téléphone fictif).

---

## Vue d'ensemble des 7 Chantiers

| # | Chantier | Données / Services existants exploités | Couches impactées | Priorité |
|---|---|---|---|---|
| 1 | 6 champs « pépites tunisiennes » | `Activity.sportsBroadcast`, `powerOutlets`, `wifiQuality`, `noiseLevel`, `kidsArea`, `familyFriendly`, `smokeFree`, `sportTypes`, `district` | Backend NLU + QueryBuilder + Ranker | P0 |
| 2 | Mode Électricité & Courant en Temps Réel | `systemSetting.service.js` (`getElectricityAlertStatus`), `Activity.powerBackupMode`, `hasPowerBackup`, `powerReports` | Backend Gateway + Suggestions + CardFormatter + Mobile/Web UI | P0 |
| 3 | Programme de Fidélité VIP | `Activity.loyaltyProgram`, `LoyaltyCard` (`stampsCount`, `totalVisits`, `rewardsRedeemed`), `loyaltyService.ts` | Backend Intent/Capability + CardFormatter + Mobile UI | P1 |
| 4 | Recherche intelligente dans le Menu Digital | `Activity.menu.sections[].items[]` (`name`, `nameAr`, `price`, `isPopular`, `isSignature`), `priceMin`, `priceMax` | Backend NLU + QueryBuilder + VenueDetails/Response | P1 |
| 5 | Actions 1-Tap depuis les Cartes du Chat | `activityActionService.ts` (`openWhatsAppBooking`, `openMapNavigation`, `callVenue`), `chatCardFormatter.service.js` | Backend CardFormatter + Mobile `ChatbotRecommendationCard` + Web | P0 |
| 6 | Personnalisation via Favoris & Avis | `User.favorites`, `Review` (`rating`, `comment`), `Activity.reviewsCount` | Backend Gateway + Intent/Capability + `activityRanker.service.js` | P1 |
| 7 | Exécution des vrais Deep Links Mobile | `deepLinkActions.contract.json` (`OPEN_TAB`, `OPEN_INTERACTIVE_MAP`, `OPEN_ACTIVITY_DETAIL`, `OPEN_FILTERS_MODAL`, `OPEN_PARTNER_DASHBOARD`) | Backend ActionButtons + Mobile `ChatbotScreenTab.tsx` + `App.tsx` | P0 |

---

## Règles Transverses (Non Négociables)

1. **Design System Tfarhida (`DESIGN_SYSTEM_BRANDING.md`)** :
   - **Zéro emoji** dans les composants UI, labels de badges, puces de suggestions ou messages générés.
   - **Mobile** : utiliser `@expo/vector-icons` (`Ionicons` / `MaterialCommunityIcons`), couleurs depuis `src/theme/colors.ts` (`WIN_COLORS`, `WIN_GRADIENTS`, `WIN_GLASS`) et `ScrollableModal` pour toute modale.
   - **Web** : utiliser `lucide-react` et les variables CSS de `landing/src/styles/variables.css`.
2. **Sécurité & Confidentialité** :
   - Les intents personnels (`ASK_MY_LOYALTY`, `MY_FAVORITES`, `SIMILAR_TO_FAVORITES`) s'appuient strictement sur `req.user?.id` vérifié côté serveur (jamais sur un `userId` envoyé dans le body). Si l'utilisateur n'est pas connecté, retourner un message poli invitant à se connecter avec un bouton `OPEN_TAB` vers `profile`.
   - Aucun numéro fictif codé en dur pour WhatsApp/Téléphone : n'afficher le bouton d'action que si `card.whatsapp` ou `card.phone` est renseigné et nettoyé (`replace(/[^0-9]/g, '')`).
3. **Architecture & Performance** :
   - Conserver la frontière d'imports contrôlée par `ArchitectureGuard` (`runAllBenchmarks.js`).
   - Conserver l'optimisation 2 allers-retours MongoDB par tour (persistance inline de `workflowState`).
   - Maintenir 100 % sur `runAllBenchmarks.js`, 100 % sur `node --test`, `npx tsc --noEmit` (Mobile) et `npx vite build` (Web).

---

## Chantier 1 — Exploiter les 6 Champs « Pépites Tunisiennes » de `Activity.js`

### État actuel vérifié
Le modèle `backend/models/Activity.js` contient déjà :
- `sportsBroadcast: Boolean`
- `powerOutlets: Boolean`, `wifiQuality: "poor"|"fair"|"good"|"excellent"`, `noiseLevel: "low"|"moderate"|"high"`
- `kidsArea: Boolean`, `familyFriendly: Boolean`
- `smokeFree: Boolean`
- `sportTypes: [String]`
- `district: enum ["route-aeroport", "route-tunis", "route-gremda", "route-ain", "centre-bab-bhar", "sakiet-ezzit", "sakiet-eddaier", "chott-thyna", "kerkennah"]`

### Modifications détaillées

1. **Extraction des contraintes NLU**
   - Fichiers :
     - `backend/services/chatbot/understanding/constraints/chatOutingConstraints.service.js`
     - `backend/services/chatbot/understanding/normalization/catalogs/arabizi/tunisianDerjaDictionary.json`
     - `backend/services/chatbot/understanding/llm/prompts/intentClassificationPrompt.builder.js`
     - `backend/services/chatbot/understanding/llm/validators/llmIntentOutput.validator.js`
   - Nouveaux tokens / amenities canoniques :
     - `sports_broadcast` : match, foot, football, ligue des champions, derby, bein, netfarrej fel match, match lila, كورة, ماتش.
     - `coworking` (composite : `powerOutlets: true` + `wifiQuality` in `["good","excellent"]` + `noiseLevel: "low"`) : révision, revision, étude, etude, travailler, nokhdem, na9ra, coworking, prises, prise électrique, calme pour travailler.
     - `kids_area` : espace enfants, aire de jeux, sghar, awled, enfants, kids, أطفال.
     - `smoke_free` : non-fumeur, sans fumée, sans chicha, mech chicha, bla chicha, بدون شيشة.
     - `sportType` (nouveau champ contrainte `sportType: string | null`) : `padel`, `karting`, `foot`, `football`, `bowling`, `billard`, `paintball`, `escape`, `equitation`, `kayak`, `natation`.
     - `districtSlug` : table de correspondance directe vers les 9 slugs exacts de l'enum `Activity.district` (`route aeroport` → `route-aeroport`, `bab bhar` / `centre ville` → `centre-bab-bhar`, `sakiet ezzit` → `sakiet-ezzit`, etc.).

2. **Traduction MongoDB (`activityQueryBuilder.service.js`)**
   - Fichier : `backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js`
   - Clauses à ajouter dans `amenityClause(amenity)` et `buildActivityQuery(constraints)` :
     - `sports_broadcast` → `{ sportsBroadcast: true }`
     - `coworking` → `{ $and: [{ powerOutlets: true }, { wifiQuality: { $in: ["good", "excellent"] } }, { noiseLevel: "low" }] }`
     - `kids_area` → `{ $or: [{ kidsArea: true }, { familyFriendly: true }] }`
     - `smoke_free` → `{ smokeFree: true }`
     - `constraints.sportType` → `{ $or: [{ sportTypes: { $regex: escaped, $options: "i" } }, { tags: { $regex: escaped, $options: "i" } }, { name: { $regex: escaped, $options: "i" } }] }`
     - `constraints.districtSlug` → `{ $or: [{ district: constraints.districtSlug }, ...fallback regex]`

3. **Index MongoDB (`Activity.js`)**
   - Ajouter des index partiels/composés sur `{ isApproved: 1, sportsBroadcast: 1 }`, `{ isApproved: 1, smokeFree: 1 }`, `{ isApproved: 1, kidsArea: 1, familyFriendly: 1 }`, `{ isApproved: 1, powerOutlets: 1, wifiQuality: 1, noiseLevel: 1 }`, `{ isApproved: 1, sportTypes: 1 }`.

4. **Ranking (`activityRanker.service.js`)**
   - Bonus `+0.7` si `sportsBroadcast === true` quand `sports_broadcast` demandé.
   - Bonus `+0.8` si `powerOutlets && ["good","excellent"].includes(wifiQuality) && noiseLevel === "low"` en mode coworking.
   - Bonus `+0.6` si `kidsArea === true` (au-delà de simple `familyFriendly`) quand `kids_area` demandé.

---

## Chantier 2 — Mode Électricité & Courant en Temps Réel

### État actuel vérifié
- `backend/services/systemSetting.service.js` expose déjà `getElectricityAlertStatus()`.
- `Activity.js` possède `hasPowerBackup`, `powerBackupMode` et `powerReports: { yesVotes, noVotes, lastReportAt, lastReportStatus: "light_on" | "light_off" | null }`.

### Modifications détaillées

1. **Détection de l'état d'alerte global (avec micro-cache TTL 30s)**
   - Fichier : `backend/services/chatbot/conversations/chatMainGateway.service.js`
   - Lire `getElectricityAlertStatus()` (avec cache mémoire 30 s pour ne pas rajouter de latence DB sur chaque message) et injecter `electricityAlertActive: boolean` dans le contexte d'orchestration et dans `metadata.electricityAlertActive`.

2. **Requête & Scoring « Courant confirmé maintenant »**
   - Fichier : `backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js`
   - Pour `amenityClause("power_backup")` :
     ```js
     {
       $or: [
         { powerBackupMode: true },
         { hasPowerBackup: true },
         { "powerReports.lastReportStatus": "light_on" },
       ],
     }
     ```
   - Exclure ou pénaliser dans `activityRanker.service.js` les lieux dont `powerReports.lastReportStatus === "light_off"` (si signalé dans les 2 dernières heures) et donner un bonus `+1.0` si `powerBackupMode === true` et `+0.8` si `powerReports.lastReportStatus === "light_on"`.

3. **Injection automatique dans les suggestions rapides**
   - Fichier : `backend/services/chatbot/responses/suggestions/smartSuggestionsEngine.service.js`
   - Si `electricityAlertActive === true`, prépendre une suggestion localisée (sans emoji) :
     - FR : `"Lieux avec générateur actif maintenant"`
     - DERJA : `"Blayes fehom dhaw taw"`
     - AR : `"أماكن فيها كهرباء ومولد حالياً"`
     - EN : `"Places with active backup power now"`

4. **Badge « Courant confirmé » sur les cartes**
   - Fichier : `backend/services/chatbot/shared/chatCardFormatter.service.js`
     - Exposer `powerConfirmed: Boolean(activity.powerBackupMode || activity.powerReports?.lastReportStatus === "light_on")`, `powerLastReportStatus: activity.powerReports?.lastReportStatus || null`, `powerYesVotes: activity.powerReports?.yesVotes || 0`.
   - Mobile (`activitytn/src/components/chatbot/ui/ChatbotRecommendationCard.tsx`) : afficher un badge compact avec icône vectorielle `Ionicons` (`flash`) + libellé localisé `"Courant confirmé"` lorsque `card.powerConfirmed === true` (positionné proprement dans la ligne de métadonnées pour éviter tout chevauchement avec le prix/catégorie).
   - Web (`landing/src/components/chat/ChatConversation.tsx`) : badge avec icône `Zap` (`lucide-react`).

---

## Chantier 3 — Programme de Fidélité VIP

### État actuel vérifié
- `Activity.loyaltyProgram`: `{ isActive, requiredStamps, rewardType, rewardDiscountPercent, rewardLabel }`.
- `LoyaltyCard` (`backend/models/LoyaltyCard.js`): `{ user, activity, stampsCount, totalVisits, rewardsRedeemed, lastStampAt }`.

### Modifications détaillées

1. **Filtre découverte « Lieux avec carte de fidélité VIP »**
   - Contrainte NLU `hasLoyalty: boolean` (détection : `fidélité`, `fidelite`, `carte vip`, `tampon`, `tampons`, `carte fidélité`, `وفاء`, `طوابع`).
   - QueryBuilder : `{ "loyaltyProgram.isActive": true }`.
   - `chatCardFormatter.service.js` : exposer `loyaltyProgram: activity.loyaltyProgram?.isActive ? { isActive: true, requiredStamps: activity.loyaltyProgram.requiredStamps, rewardLabel: activity.loyaltyProgram.rewardLabel } : null`.
   - UI Mobile & Web : badge vectoriel `Ionicons` (`ribbon-outline` ou `ticket-outline`) / `lucide-react` (`Award`) affichant `"Fidélité VIP"`.

2. **Nouvel Intent connecté `ASK_MY_LOYALTY`**
   - Déclencheurs FR / DERJA / AR / EN : `"Win waslet ma carte fidélité ?"`, `"Mes tampons VIP"`, `"Combien de tampons il me reste ?"`, `"بطاقة الوفاء متاعي"`, `"My loyalty stamps"`.
   - Enregistrement dans :
     - `backend/services/chatbot/understanding/fastPath/` (règles déterministes haute priorité),
     - `backend/services/chatbot/understanding/intents/intentCatalog.js` (ou registre d'intents),
     - `backend/services/chatbot/orchestration/chatOrchestrator.service.js`.
   - **Nouveau capability service** : `backend/services/chatbot/capabilities/loyalty/loyaltyStatus.service.js`
     - Si `!userContext.userId` : retourne une réponse localisée invitant à se connecter + actionButton `{ label, actionType: "OPEN_TAB", params: { tab: "profile" } }`.
     - Si `userContext.userId` : interroge `LoyaltyCard.find({ user: userId }).populate("activity", "name nameFr nameAr nameEn city loyaltyProgram imageUrl photos rating").sort({ updatedAt: -1 }).limit(5).lean()`.
     - Calcule `remaining = Math.max(0, requiredStamps - stampsCount)` pour chaque carte active.
     - Formate un résumé précis (ex. `"Il ne te reste qu'1 tampon chez Café X pour : 6ème passage offert."`) + retourne les cartes associées + `actionButtons` (`OPEN_ACTIVITY_DETAIL` avec `activityId`).
   - **Transmission de `userId`** : passer `userId: req.user?.id || null` dans `chatMessage.controller.js` → `userContext`.

---

## Chantier 4 — Recherche Intelligente dans le Menu Digital

### État actuel vérifié
- `Activity.menu.sections[].items[]` contient `{ name, nameAr, description, descriptionAr, price, originalPrice, isPopular, isSpecialty, isSignature }`.
- `Activity` contient aussi `priceMin` et `priceMax`.

### Modifications détaillées

1. **Extraction NLU d'un plat ou d'une boisson (`dishQuery`)**
   - Fichier : `backend/services/chatbot/understanding/constraints/chatOutingConstraints.service.js`
   - Lexique culinaire tunisien & international : `couscous`, `kosksi`, `pizza`, `burger`, `sushi`, `crêpe`, `crepe`, `brunch`, `lablabi`, `brik`, `ojja`, `makloub`, `chapati`, `tacos`, `pasta`, `pâtes`, `grillade`, `poisson`, `café turc`, `matcha`, `cheesecake`, `waffle`, `gaufre`, `glace`, `petit-déjeuner`, `ftour`, `كسكسي`, `لبلابي`, `مقلوب`, `بيتزا`, `سوشي`.
   - Extraire `constraints.dishQuery` (ex. `"couscous"`, `"sushi"`) combinable avec `constraints.maxBudget` (ex. `20` DT).

2. **Requête MongoDB dans `menu.sections.items` (`activityQueryBuilder.service.js`)**
   - Quand `constraints.dishQuery` est présent :
     ```js
     const dishRegex = new RegExp(escapeRegex(constraints.dishQuery), "i");
     const itemMatch = {
       $or: [{ name: dishRegex }, { nameAr: dishRegex }, { description: dishRegex }],
     };
     if (Number.isFinite(constraints.maxBudget)) {
       itemMatch.price = { $lte: constraints.maxBudget };
     }
     clauses.push({
       $or: [
         { "menu.sections": { $elemMatch: { items: { $elemMatch: itemMatch } } } },
         { tags: dishRegex },
         { description: dishRegex },
       ],
     });
     ```

3. **Enrichissement de `ASK_MENU_OR_PRICE`**
   - Fichier : `backend/services/chatbot/capabilities/venueDetails/venueDetails.service.js` (et `responseComposer.service.js`)
   - Lorsqu'un lieu ciblé possède `menu.sections?.length > 0` :
     - Sélectionner jusqu'à 3 plats représentatifs (priorité : `isSignature` / `isPopular` / `isSpecialty`, ou correspondant à `dishQuery`).
     - Afficher les noms localisés (`nameAr` en AR, `name` sinon) + leurs prix exacts en DT.
     - Afficher la vraie fourchette `priceMin – priceMax DT` si disponible (fallback sur `price` ou min/max calculé depuis `menu.sections[].items[].price`).
     - Conserver le lien PDF uniquement en complément si `menu.pdfUrl` existe.

---

## Chantier 5 — Actions 1-Tap depuis les Cartes du Chat

### État actuel vérifié
- `chatCardFormatter.service.js` expose déjà `phone`, `whatsapp`, `coordinates`, `distanceKm`.
- `activityActionService.ts` expose `callVenue`, `openWhatsAppBooking`, `openMapNavigation`, `shareActivity`.
- **Point d'attention détecté** : `activityActionService.ts` contient des numéros de repli codés en dur (`+216 74 200 100`, `98 200 100`) et un emoji drapeau dans le message WhatsApp par défaut. Pour les actions du chatbot, il faut passer les vraies données de la carte (et nettoyer le message par défaut sans emoji).

### Modifications détaillées

1. **Compléter le DTO carte (`chatCardFormatter.service.js`)**
   - Ajouter :
     - `isOpenNow: isOpenNow(activity)` (calcul horaire réel via `activityRanker.service.js`, fallback sur `activity.isOpenNow`),
     - `reviewsCount: Number(activity.reviewsCount) || 0`,
     - `priceMin: Number.isFinite(Number(activity.priceMin)) ? Number(activity.priceMin) : null`,
     - `priceMax: Number.isFinite(Number(activity.priceMax)) ? Number(activity.priceMax) : null`.

2. **Barre d'actions 1-Tap sur `ChatbotRecommendationCard.tsx` (Mobile)**
   - Fichier : `activitytn/src/components/chatbot/ui/ChatbotRecommendationCard.tsx`
   - Ajouter une rangée compacte de boutons tactiles (accessibles, `minHeight: 36`, `hitSlop`) :
     - **WhatsApp** (`Ionicons` `logo-whatsapp`) : visible uniquement si `card.whatsapp` existe → appelle `activityActionService.openWhatsAppBooking({ whatsapp: card.whatsapp, activityName: card.name, customMessage })`.
     - **Itinéraire GPS** (`Ionicons` `navigate-outline`) : visible uniquement si `card.coordinates?.latitude && card.coordinates?.longitude` → appelle `activityActionService.openMapNavigation({ latitude, longitude, label: card.name })`.
     - **Favori** (`Ionicons` `heart` / `heart-outline`) : appelle `onToggleFavorite(card.id)` (connecté au hook/service favoris de l'app avec état optimiste).
   - Propager `favoriteIds` et `onToggleFavorite` depuis `ChatbotScreenTab.tsx` → `ChatbotMessageList.tsx` → `ChatbotCardsCarousel.tsx` → `ChatbotRecommendationCard.tsx`.

3. **Actions 1-Tap sur Web (`landing/src/components/chat/ChatConversation.tsx`)**
   - Ajouter sur chaque `.chat-activity-card` :
     - Lien `https://wa.me/${card.whatsapp}` avec icône `MessageCircle` (`lucide-react`) si `card.whatsapp` présent.
     - Lien Google Maps `https://www.google.com/maps/search/?api=1&query=${lat},${lng}` avec icône `Navigation` (`lucide-react`) si `card.coordinates` présent.

---

## Chantier 6 — Personnalisation via les Favoris & les Avis Utilisateur

### État actuel vérifié
- `User.favorites` est un tableau d'`ObjectId` référençant `Activity`.
- `Review` contient `{ activity, user, rating, comment }`.
- `Activity` maintient `rating` et `reviewsCount`.

### Modifications détaillées

1. **Chargement du profil de préférences utilisateur**
   - Fichier : `backend/services/chatbot/capabilities/personalization/userPreferenceProfile.service.js` (nouveau)
   - Pour un utilisateur authentifié (`userContext.userId`), charger ses favoris (`User.findById(userId).select("favorites city").populate("favorites", "category city district type amenities tags isOpenNow openingTime closingTime").lean()`).
   - Dériver `userProfile = { favoriteIds: Set<string>, preferredCategories: string[], preferredCities: string[], preferredDistricts: string[] }` (avec cache mémoire court 60 s par `userId` pour éviter la surcharge DB).

2. **Nouveaux Intents `MY_FAVORITES` et `SIMILAR_TO_FAVORITES`**
   - `MY_FAVORITES` : `"Mes favoris"`, `"Mes favoris ouverts maintenant"`, `"Blayes eli 3ameltelhom favori"`, `"المفضلة متاعي"`.
     - Si non connecté → invite à se connecter + bouton `OPEN_TAB (profile)`.
     - Si connecté → filtre `User.favorites` (avec filtre `isOpenNow` si demandé) et renvoie les cartes.
   - `SIMILAR_TO_FAVORITES` : `"Propose-moi un café comme mes favoris"`, `"Quelque chose dans mon style"`, `"Haja kima mes favoris"`.
     - Requête des activités approuvées dans les `preferredCategories` / `preferredCities` en excluant `favoriteIds` (`_id: { $nin: favoriteIds }`).

3. **Boost de ranking & Résumé des avis**
   - Fichier : `backend/services/chatbot/capabilities/recommendations/activityRanker.service.js`
   - Dans `scoreActivity(activity, constraints, { now, userCoords, userProfile })` :
     - `+0.4` si `userProfile?.preferredCategories?.includes(activity.category)`
     - `+0.3` si `userProfile?.preferredCities?.includes(activity.city)`
     - `+0.2` si `activity.reviewsCount >= 10 && activity.rating >= 4.2` (signal de confiance sociale)
   - Résumé des avis dans `responseComposer.service.js` et sur les cartes :
     - Afficher `"Noté 4.7/5 sur 32 avis"` (localisé FR/AR/EN/DERJA) dès que `rating > 0 && reviewsCount > 0`.

---

## Chantier 7 — Exécution des Vrais Deep Links Mobile

### État actuel vérifié
- `backend/services/chatbot/capabilities/appHelp/catalogs/deepLinkActions.contract.json` définit déjà 5 actions officielles :
  - `OPEN_TAB` (`allowedTabs`: `explore`, `map`, `favorites`, `profile`, `partner`)
  - `OPEN_INTERACTIVE_MAP` (`allowedParams`: `city`, `coords`, `category`)
  - `OPEN_ACTIVITY_DETAIL` (`requiredParams`: `activityId`)
  - `OPEN_PARTNER_DASHBOARD` (`allowedSections`: `activities`, `hours`, `promotions`, `stats`)
  - `OPEN_FILTERS_MODAL` (`allowedParams`: `preset`)
- Sur Mobile, `ChatbotMessageBubble.tsx` appelle actuellement `onNavigateToHome` pour tous les `actionButtons`.

### Modifications détaillées

1. **Enrichissement des `actionButtons` côté Backend**
   - Lorsqu'une recherche retourne 2+ lieux géolocalisés, ajouter automatiquement un `actionButton` :
     ```json
     {
       "label": "Voir ces 5 lieux sur la carte",
       "actionType": "OPEN_INTERACTIVE_MAP",
       "params": { "city": "Sfax", "category": "food" }
     }
     ```
   - Valider chaque bouton généré contre `deepLinkActions.contract.json` dans `chatResponseDto.validator.js`.

2. **Contrat TypeScript Mobile (`activitytn/src/components/chatbot/types/chatbot.types.ts`)**
   - Typer `ChatActionButton` avec `actionType: 'OPEN_TAB' | 'OPEN_INTERACTIVE_MAP' | 'OPEN_ACTIVITY_DETAIL' | 'OPEN_PARTNER_DASHBOARD' | 'OPEN_FILTERS_MODAL'` et `params?: Record<string, any>`.
   - Ajouter `onExecuteAction?: (action: ChatActionButton) => void` dans `ChatbotScreenProps`, `ChatbotMessageListProps` et `ChatbotMessageBubbleProps`.

3. **Routeur d'actions réel (`activitytn/App.tsx` + `ChatbotScreenTab.tsx` + `ChatbotMessageBubble.tsx`)**
   - Dans `ChatbotMessageBubble.tsx` :
     - Associer une icône `Ionicons` dédiée à chaque `actionType` (`map-outline` pour `OPEN_INTERACTIVE_MAP`, `options-outline` pour `OPEN_FILTERS_MODAL`, `heart-outline` pour `favorites`, `storefront-outline` pour `OPEN_PARTNER_DASHBOARD`, `compass-outline` par défaut).
     - Appeler `onExecuteAction ? onExecuteAction(btn) : onNavigateToHome()`.
   - Dans `App.tsx` (où vivent `activeTab`, les filtres de carte, `selectedActivityId` et la modale de filtres) :
     - Implémenter `handleChatbotAction(action)` qui :
       - `OPEN_INTERACTIVE_MAP` : applique `city`/`category`/`coords` au state de la carte puis bascule vers l'onglet carte (`map`).
       - `OPEN_TAB` : bascule vers l'onglet demandé (`explore`, `map`, `favorites`, `profile`, `partner`).
       - `OPEN_ACTIVITY_DETAIL` : ouvre la fiche de `action.params.activityId`.
       - `OPEN_FILTERS_MODAL` : bascule sur `explore` et ouvre la `ScrollableModal` de filtres avec le `preset`.
       - `OPEN_PARTNER_DASHBOARD` : ouvre l'espace partenaire sur la section demandée (uniquement si l'utilisateur a le rôle `partner`).

---

## Plan d'Exécution par Lots (Ordre Recommandé)

| Lot | Contenu | Risque | Critère de passage |
|---|---|---|---|
| **Lot 1 (NLU + DB)** | Chantiers 1 & 2 (6 champs tunisiens + Électricité temps réel + index MongoDB) | Faible | Benchmarks 100 % + nouveaux tests unitaires `recommendations.test.js` |
| **Lot 2 (Menu + Fidélité + Favoris)** | Chantiers 3, 4 & 6 (`ASK_MY_LOYALTY`, recherche menu, `MY_FAVORITES`/`SIMILAR_TO_FAVORITES`, boost ranking) | Moyen | Benchmarks 100 % + tests unitaires dédiés + contrôle sécurité `req.user.id` |
| **Lot 3 (Clients Mobile & Web)** | Chantiers 5 & 7 (Actions 1-Tap sur cartes + Badges vectoriels + Routeur Deep Links `onExecuteAction`) | Faible | `npx tsc --noEmit` (Mobile) = 0 + `npx vite build` (Web) = 0 + zéro emoji |

---

## Risques Identifiés & Garde-fous

1. **Régression de précision NLU sur les 267 tests existants** : toute nouvelle règle FastPath/contrainte doit être isolée par des mots-clés non ambigus et validée immédiatement via `node services/chatbot/benchmarks/runAllBenchmarks.js`.
2. **Fuite de données personnelles (`LoyaltyCard`, `User.favorites`)** : aucun appel ne doit accepter d'identifiant utilisateur depuis `req.body`; seul `req.user?.id` issu du JWT vérifié est autorisé.
3. **Surcharge MongoDB** : le cache TTL (30 s pour `getElectricityAlertStatus`, 60 s pour `userPreferenceProfile`) évite de dégrader la latence moyenne par tour.
4. **Chevauchement visuel des badges sur Mobile** : les nouveaux badges (`Courant confirmé`, `Fidélité VIP`) doivent être placés dans un conteneur flex-wrap dédié sous le titre/métadonnées de `ChatbotRecommendationCard.tsx`, jamais en position absolue empilée sur l'image.
