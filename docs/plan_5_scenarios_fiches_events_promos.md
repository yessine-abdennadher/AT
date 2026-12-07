# Plan d'Implémentation — 5 Scénarios Clés (Avis, Menu, Lookup par Nom, Événements du Jour, Promotions)

> **Date** : 2026-12-07
> **Portée** : `c:\AT\backend\services\chatbot\` (`capabilities/`, `understanding/`, `conversations/`, `responses/`, `shared/`), Mobile (`c:\AT\activitytn`), Web (`c:\AT\landing`)
> **Objectif** : Rendre irréprochables les 5 scénarios à plus forte valeur produit de Tfarhida en appliquant la règle d'or UX **« Toujours afficher la Card »**, la modération stricte `status: "approved"` sur les avis, le lookup direct par nom en base (`findByName`), le filtrage horaire `Africa/Tunis` pour les événements du jour et le filtrage des promos/événements expirés sur les cartes.

---

## Vue d'ensemble des 5 Correctifs

| # | Correctif | Fichiers cibles | Impact produit |
|---|---|---|---|
| 1 | **Règle « Toujours afficher la Card » dans `handleDetail`** + champs `menu` & filtrage promos/events expirés sur les cartes | `chatExplorerOrchestrator.service.js`, `chatCardFormatter.service.js` | Affiche la carte complète (avec boutons WhatsApp / GPS / Voir le menu) pour Menu, Horaires, Adresse, Contact et Équipements |
| 2 | **Modération stricte `status: "approved"`** + fallback Derja + 2 extraits d'avis + cas 0 avis | `reviewRepository.mongo.js`, `chatExplorerOrchestrator.service.js` | Élimine la fuite d'avis `pending` non modérés et rend les réponses avis utiles même sans LLM |
| 3 | **Lookup par nom en base (`findByName`)** + `ASK_REVIEWS_SUMMARY` dans `DETAIL_KEYWORDS` | `activityRepository.mongo.js`, `chatExplorerOrchestrator.service.js`, `chatDialogueActClassifier.service.js` | Permet `"Donne le menu de Dar El Jeld"` ou `"Ton avis sur Le Pirate"` dès le 1er message sans `NO_FOCUS` |
| 4 | **Événements « Aujourd'hui » (`Africa/Tunis`)** + `DISCOVER_EVENT` / `DISCOVER_EVENT_TODAY` + fallback semaine | `chatOutingConstraints.service.js`, `activityQueryBuilder.service.js`, `chatExplorerOrchestrator.service.js`, `responses/catalog/*` | Distingue événements du jour vs à venir et propose automatiquement la semaine si 0 événement aujourd'hui |
| 5 | **Promotions & Events propres sur les cartes + Ville non forcée sur Sfax** | `chatCardFormatter.service.js`, `chatExplorerOrchestrator.service.js` | Zéro badge promo/event expiré sur les cartes ; expose `promoPrice`, `originalPrice`, `validUntil`, `hasMenu`, `menuPdfUrl`, `topMenuItems` |

---

## Lot 1 — Sécurité Modération, Lookup par Nom & Cartes sur `handleDetail` (P0)

### 1.1 Corriger la faille de modération dans `reviewRepository.mongo.js`
- **Fichier** : [reviewRepository.mongo.js](file:///c:/AT/backend/services/chatbot/capabilities/establishmentInfo/reviewRepository.mongo.js)
- **Bug actuel** : `Review.find({ activity: activityId, status: { $ne: "rejected" } })` renvoie les avis `pending` (statut par défaut dans `Review.js`).
- **Correction** :
  ```js
  return Review.find({ activity: activityId, status: "approved" })
    .select("rating comment userName createdAt -_id")
    .sort({ createdAt: -1 })
    .limit(limit)
    .lean();
  ```

### 1.2 Ajouter `findByName(rawText)` dans `activityRepository.mongo.js`
- **Fichier** : [activityRepository.mongo.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityRepository.mongo.js)
- **Mécanisme** :
  - Extraire le nom candidat en retirant les préfixes de demande (`donne le menu de`, `menu du resto`, `ton avis sur`, `les avis de`, `chrayek fi`, `شنوة رايك في`, `horaires de`, `adresse de`, etc.).
  - Si le candidat contient `>= 3` caractères utiles, exécuter `Activity.find({ isApproved: true, $or: [{ name: rx }, { nameFr: rx }, { nameAr: rx }, { nameEn: rx }] }).limit(5).lean()`.
  - Scorer : correspondance exacte (`+10`), début de chaîne (`+5`), contient (`+2`) + bonus `rating`. Retourner la meilleure fiche ou `null`.
- **Intégration dans `chatExplorerOrchestrator.service.js`** :
  - Créer `resolveTargetActivity(state, text, repository)` :
    1. Cherche d'abord dans `state.lastResults` via `pickTargetId` (`repository.findById`).
    2. Si aucun match en mémoire (ou si le nom dans `text` ne correspond à aucun résultat de `lastResults`), appelle `repository.findByName?.(text)`.
    3. Utilisé dans `handleDetail` **et** `handleReviewsSummary` → élimine `NO_FOCUS` et les recherches génériques accidentelles quand l'utilisateur nomme un lieu directement !

### 1.3 Toujours afficher la Card dans `handleDetail` & enrichir `chatCardFormatter.service.js`
- **Fichier** : [chatExplorerOrchestrator.service.js](file:///c:/AT/backend/services/chatbot/conversations/explorer/chatExplorerOrchestrator.service.js)
  - Dans `handleDetail`, passer `activities: [activity]` à `composeResponse(...)` afin que `metadata.cards` contienne systématiquement la card de l'établissement (pour `ASK_MENU_OR_PRICE`, `ASK_OPENING_HOURS`, `ASK_LOCATION_OR_MAPS`, `ASK_CONTACT_OR_SOCIAL`, `ASK_AMENITIES`).
  - Sur `ASK_MENU_OR_PRICE`, si `values.menuUrl` ou `values.menuImageUrl` existe, ajouter un `actionButton` `OPEN_ACTIVITY_DETAIL` (`"Voir le menu complet"` / `"عرض المنيو"`).
- **Fichier** : [chatCardFormatter.service.js](file:///c:/AT/backend/services/chatbot/shared/chatCardFormatter.service.js)
  - **Filtrer les promos expirées** :
    ```js
    const promo = activity.promotion;
    const isPromoActive = Boolean(
      promo?.isPromo &&
      promo.isExpired !== true &&
      (!promo.validUntilDate || new Date(promo.validUntilDate).getTime() >= Date.now())
    );
    ```
    Exposer `promoPrice`, `originalPrice`, `validUntil` sur `card.promotion` lorsque `isPromoActive`.
  - **Filtrer et trier les événements actifs** :
    Exclure `e.isArchived === true` et `e.endDate && new Date(e.endDate).getTime() < Date.now()`, puis trier par `startDate` croissant.
  - **Exposer les infos menu** :
    - `hasMenu: Boolean(activity.menu?.pdfUrl || activity.menu?.images?.length || activity.menu?.sections?.some(s => s.items?.length))`
    - `menuPdfUrl: activity.menu?.pdfUrl || null`
    - `topMenuItems`: jusqu'à 3 plats (`{ name, price }`) triés par `isSignature` / `isPopular`.

---

## Lot 2 — Scénarios 1 & 3 (Avis / Opinion) & Scénario 4 (Événements Aujourd'hui) (P0/P1)

### 2.1 `ASK_REVIEWS_SUMMARY` dans `DETAIL_KEYWORDS` & fallback riche en 4 langues
- **Fichier** : [chatDialogueActClassifier.service.js](file:///c:/AT/backend/services/chatbot/understanding/classification/chatDialogueActClassifier.service.js)
  - Ajouter `ASK_REVIEWS_SUMMARY` dans `DETAIL_KEYWORDS` :
    - FR : `"donne ton avis"`, `"ton avis sur"`, `"qu est ce que tu penses de"`, `"avis des clients"`, `"avis des users"`, `"les avis de"`, `"les avis sur"`, `"commentaires sur"`.
    - EN : `"what do you think of"`, `"your opinion on"`, `"user reviews"`, `"customer reviews"`, `"reviews of"`.
    - Derja : `"chrayek fi"`, `"chnowa rayek fi"`, `"chnowa ray ennes"`, `"ray ennes fi"`.
    - AR : `"شنوة رايك في"`, `"ما رأيك في"`, `"آراء الناس في"`, `"آراء المستخدمين"`, `"تعليقات على"`.
  - **Garde anti-régression** : ne pas inclure le mot isolé `"تقييمات"` seul (afin de préserver `Critical Test #60` `"هل المكان هذا عندو تقييمات باهية؟"` → `DISCOVER_ACTIVITIES`).
- **Fichier** : `chatExplorerOrchestrator.service.js` (`handleReviewsSummary`) :
  - Ajouter la branche `lang === "derja"`.
  - **Cas 0 avis** : message propre dans les 4 langues (*"Aucun avis publié pour le moment sur {name}, mais voici sa fiche et ses informations clés."*).
  - **Cas >= 1 avis (fallback sans LLM)** : afficher la note (`4.6/5 sur 34 avis`), 2 extraits courts d'avis récents approuvés (`"« ... »"`), et les points forts vérifiés de la fiche (`terrasse`, `wifi`, `calme`, `powerConfirmed`, `promo`).
  - **Toujours retourner `activities: [activity]`** (card affichée).

### 2.2 Événements « Aujourd'hui » (`Africa/Tunis`) + `DISCOVER_EVENT` / `DISCOVER_EVENT_TODAY` + Fallback Semaine
- **Extraction contrainte `eventDateScope`** ([chatOutingConstraints.service.js](file:///c:/AT/backend/services/chatbot/understanding/constraints/chatOutingConstraints.service.js)) :
  - Quand `hasEvent === true`, détecter `eventDateScope`:
    - `"today"` si `aujourd hui`, `ce soir`, `today`, `tonight`, `lyoum`, `el youm`, `el lila`, `اليوم`, `الليلة`.
    - `"weekend"` si `week end`, `weekend`, `samedi`, `dimanche`, `saturday`, `sunday`, `الويكاند`.
    - `"upcoming"` par défaut.
- **Filtre MongoDB `Africa/Tunis`** ([activityQueryBuilder.service.js](file:///c:/AT/backend/services/chatbot/capabilities/recommendations/activityQueryBuilder.service.js)) :
  - Calculer les bornes `[startOfTodayTunis, endOfTodayTunis]` en `Africa/Tunis` (UTC+1).
  - Si `eventDateScope === "today"` : matcher les événements non archivés tels que `startDate <= endOfToday && (endDate >= startOfToday || (!endDate && startDate >= startOfToday))` (ou `date` correspondant à `YYYY-MM-DD` Tunis).
- **Pools de réponses dédiés (`DISCOVER_EVENT` & `DISCOVER_EVENT_TODAY`, 3 variantes × 4 langues, zéro emoji)** :
  - Ajouter `DISCOVER_EVENT` et `DISCOVER_EVENT_TODAY` dans `fr/recommendations.Pool.json`, `en/responses.Pool.json`, `ar/responses.Pool.json`, `derja/responses.Pool.json`.
  - Brancher dans `pickContextualIntentKey()` de `chatExplorerOrchestrator.service.js`.
- **Fallback intelligent « 0 événement aujourd'hui → prochains événements de la semaine »** :
  - Si `c.hasEvent && c.eventDateScope === "today"` retourne `0` résultat, relancer automatiquement avec `eventDateScope: "upcoming"` et ajouter une ligne franche (*"Aucun événement prévu aujourd'hui, mais voici les prochains événements à venir :"*).

### 2.3 Ville dynamique pour Promos & Événements (supprimer le filtre silencieux Sfax)
- Dans `handleDiscover`, lorsque `c.hasPromo || c.hasEvent` et qu'aucune ville n'a été demandée explicitement (`!c.city && !ctx.userContext?.userCity && !ctx.userCoords`), ne pas forcer silencieusement `city: "Sfax"` : interroger les meilleures promos/événements disponibles et proposer les puces de villes si nécessaire.

---

## Lot 3 — Tests Automatisés & Validation Complète
- Créer `backend/tests/chat-five-scenarios.test.js` couvrant les 5 scénarios + cas limites (`status: "approved"` strict, `findByName`, `cards.length === 1` sur `handleDetail`, `eventDateScope: "today"` + fallback semaine, filtrage promo/event expirés dans `formatActivityCard`).
- Exécuter `architectureCheck.js` (`1/1`), `runAllBenchmarks.js` (`267/267`), tous les tests unitaires Backend (`node --test`), Mobile (`tsc --noEmit` + tests) et Web (`vite build` + tests).
