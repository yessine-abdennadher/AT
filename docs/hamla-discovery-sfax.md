# HAMLA — Découverte à Sfax

## Objectif et périmètre

Ajouter à la version Web/PWA des filtres d’intention et de quartier, et permettre aux partenaires de renseigner des caractéristiques pratiques explicites. Les listes historiques restent compatibles avec les champs d’activité existants.

## Champs structurés

L’API conserve les valeurs optionnelles suivantes sur une activité : `district`, `priceMin`, `priceMax`, `priceUnit`, `parkingAccess`, `wifiQuality`, `powerOutlets`, `noiseLevel`, `familyFriendly`, `kidsArea`, `smokeFree`, `sportsBroadcast`, `liveMusic`, `sportTypes`, `instagram` et `tiktok`. Les quartiers utilisent des slugs approuvés dans le référentiel Sfax. Les valeurs absentes restent inconnues; elles ne sont pas assimilées à `false`, « gratuit » ou à une commodité disponible.

Le prix historique `price` est conservé. L’interface l’affiche comme prix unitaire uniquement s’il est supérieur à zéro; un ancien zéro reste « prix non renseigné ». La fourchette structurée est prioritaire.

## Recherche

`GET /api/activities` accepte `district`, `intent`, `parking=true` et `wifi=true`, combinés par AND aux critères ville, catégorie, type, recherche textuelle et pagination existants.

Intentions prises en charge :

- `study_work` : prises, Wi-Fi bon/excellent et niveau sonore faible;
- `match_tonight` : diffusion de matchs explicitement activée;
- `family` : accueil familial explicitement confirmé;
- `nightlife` : musique live explicitement confirmée;
- `sports_activities` : sports déclarés ou catégorie sport.

Les filtres parking et Wi-Fi excluent les fiches inconnues. Les résultats existants sans attributs structurés restent visibles sans filtre.

## Partenaire et fiche publique

Le formulaire partenaire propose un état « Non renseigné » pour chaque attribut, valide les fourchettes de prix et permet d’effacer une valeur sauvegardée. Les fiches publiques n’affichent que les valeurs disponibles. Les liens Maps, téléphone et WhatsApp restent accessibles; Instagram et TikTok sont ajoutés lorsqu’ils sont renseignés.

## Fichiers concernés

- `backend/models/Activity.js`, `backend/services/geo/tunisiaGeoRegistry.js`, `backend/services/activity.service.js` : schéma, quartiers et filtres API.
- `landing/src/services/activityApi.ts`, `landing/src/data/demoActivities.ts` : contrat et mapping Web.
- `landing/src/components/sections/ActivityExplorer.tsx`, `landing/src/components/partner/PartnerEditorDialog.tsx`, `landing/src/views/PartnerDashboardView.tsx` : découverte et saisie partenaire.
- `landing/src/components/activity-detail/ActivityBookingSidebar.tsx` : informations publiques et contacts.
- `landing/src/locales/{fr,en,ar}.json` et styles associés : libellés localisés et affichage responsive.

## Validation et limites

Les tests automatisés, lint, build et recette visuelle/clavier n’ont pas été exécutés conformément au périmètre convenu. À vérifier : les valeurs réelles des fiches existantes, la qualité des liens sociaux saisis et les critères métier d’intention avant diffusion publique.
