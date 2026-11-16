# Dashboard d’administration web Tfarhida

## Objectif

Porter dans le site web les fonctions d’administration disponibles dans l’application mobile : indicateurs, modération des activités et avis, gestion des utilisateurs et partenaires, diagnostics.

## Périmètre

- Route web `/admin`, avec six sections accessibles sans recharger la page.
- Garde frontend stricte pour le rôle `admin`; les permissions API restent la barrière d’autorisation.
- Authentification administrateur avec code OTP/MFA dans la fenêtre de connexion existante.
- Appels API via le client web `apiRequest` et la session cookie.
- Traductions françaises, anglaises et arabes.

Le journal d’audit de sécurité, la gestion des abonnements et la vérification des coordonnées restent hors périmètre. La section partenaires présente les informations retournées par les diagnostics; elle ne déclenche aucun paiement.

## Architecture et fichiers

- `landing/src/routes/AppRoutes.tsx` : route `/admin`.
- `landing/src/components/admin/AdminAccessGate.tsx` : états de session, connexion et refus d’accès avant montage des onglets.
- `landing/src/views/AdminDashboardView.tsx` : composition du dashboard et sélection d’onglet.
- `landing/src/components/admin/` : vues par section, dialogues de confirmation et détails partenaires.
- `landing/src/services/adminService.ts` : DTO web et appels aux routes `/admin/*`.
- `landing/src/services/adminAccess.mjs` : prédicat de rôle pur.
- `landing/src/services/adminMfa.mjs` : interprétation du challenge MFA et appel de vérification injectable.
- `landing/src/context/AuthContext.tsx` et `landing/src/components/ui/AuthModal.tsx` : finalisation de session après OTP.
- `landing/src/locales/{fr,en,ar}.json` : textes affichés.
- `landing/src/styles/admin-dashboard.css` : layout responsive utilisant les tokens existants.

## Autorisations et sécurité

- Le lien de navigation d’administration est rendu uniquement pour un utilisateur au rôle `admin`.
- `/admin` n’instancie les onglets et leurs appels réseau qu’après vérification du rôle dans le contexte d’authentification.
- Les endpoints backend appliquent toujours `protect` et `authorize("admin")`; le garde frontend ne remplace pas cette règle.
- Les tokens ne sont pas copiés dans `localStorage`. Les requêtes passent par le client API avec les cookies de session.
- Le login admin présentant `mfaRequired` attend un `challengeId` non vide. La session web n’est acceptée qu’après succès de `/auth/admin/mfa/verify`.
- Le compte administrateur actuellement connecté ne peut pas être modifié dans la liste web.
- Suppression d’activité, changements de rôle/statut, changement de forfait partenaire et mode électricité nécessitent une confirmation.

## Validation réalisée

- Tests Node ciblés : `node --test src/services/adminMfa.test.mjs src/routes/adminAccess.test.mjs` depuis `landing/`.
- Vérification TypeScript : `npx tsc -p tsconfig.app.json --noEmit --pretty false`.
- Lint : `npm run lint`.
- Build Vite : `npx vite build` (réussi, PWA générée).
- `npm run build` reste en échec dans cet environnement Windows avant le démarrage de ses commandes, avec `ERR_INVALID_ARG_TYPE` (argument `file` absent dans le spawn interne npm). Le typecheck et Vite passent lorsqu’ils sont lancés séparément.
- Les DTO et actions correspondent aux réponses et routes présentes dans `backend/routes/admin.routes.js`, `backend/controllers/admin.controller.js` et `backend/services/admin.service.js`.
- Les états de chargement, erreur, absence de résultat et relance sont gérés par section.
- La navigation par onglets conserve une cible `tabpanel` valide pour chaque onglet, y compris les panneaux inactifs masqués.

## Limites et contrôles à compléter

- Parcours navigateur avec un compte admin réel et backend connecté : **À VÉRIFIER**.
- Vérification visuelle clavier, zoom/échelle de texte et rendu RTL sur appareils étroits : **À VÉRIFIER**.
- Les métriques d’aperçu affichent `—` quand le backend ne renvoie pas un champ; elles ne sont pas recalculées côté interface.
- Les partenaires et leur télémétrie sont fournis par `/admin/diagnostics`; ce endpoint renvoie actuellement la liste partenaire entière. Une pagination serveur pourra être nécessaire à mesure que cette liste croît.
- Le changement de rôle respecte les validations et restrictions backend; l’interface ne peut pas accorder des droits que le serveur refuse.
