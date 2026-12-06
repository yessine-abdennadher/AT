# Parité web de la fiche activité

## Objectif et périmètre

La fiche web complète les fonctions déjà disponibles sur mobile : carte de fidélité, signalements communautaires de l’électricité et réactions aux avis. Les suggestions similaires et la mini-carte déjà présentes sur le web sont conservées.

## Fonctions livrées

- Carte de fidélité activée par l’établissement : progression, récompense, QR du pass et validation/récupération avec code PIN.
- Signalement communautaire : compteurs agrégés, état récent et votes oui/non. L’action est reliée au flux d’authentification.
- Réactions aux avis : six réactions, compteurs, réaction de l’utilisateur connecté et retour d’erreur.
- Connexion des trois fonctions aux routes API existantes, avec état de chargement et d’erreur dans les composants concernés.
- La réponse publique d’activité ne contient que les agrégats électriques; les entrées de vote et identifiants des votants sont retirés.

## Fichiers concernés

- `landing/src/views/ActivityDetailView.tsx`
- `landing/src/components/activity-detail/ActivityLoyaltyCard.tsx`
- `landing/src/components/activity-detail/ActivityPowerCommunityReport.tsx`
- `landing/src/components/activity-detail/ActivityReviewsSection.tsx`
- `landing/src/services/activityApi.ts`
- `landing/src/data/demoActivities.ts`
- `landing/src/styles/activity-detail.css`
- `landing/src/locales/fr.json`, `en.json`, `ar.json`
- `backend/services/activity.service.js`
- `backend/tests/public-activity-sanitization.test.js`

## Décisions et limites

- Le programme de fidélité n’apparaît que s’il est actif sur l’établissement.
- Le composant de signalement suit aussi le réglage global d’alertes électriques, comme sur la fiche mobile.
- Le QR est rendu à partir du code client et de l’établissement; le PIN reste une solution de validation de secours.
- La validation caméra côté partenaire dépend du navigateur et du contexte sécurisé; ce parcours n’est pas requis sur cette fiche publique.
- Les libellés de cette zone doivent rester localisés en français, anglais et arabe. Une relecture UI complète des textes hérités de la section avis est encore nécessaire.

## Vérifications réalisées

- `npx tsc -b --pretty false` dans `landing` : PASS.
- `npx vite build --clearScreen false` dans `landing` : PASS; avertissement de bundle JavaScript supérieur à 500 kB.
- Le build agrégé `npm run build` termine avec le code 1 sans afficher de diagnostic, alors que TypeScript et Vite réussissent séparément : cause À VÉRIFIER.
- `node --test tests/public-activity-sanitization.test.js tests/review-reactions.test.js` : PASS (3 tests).
- Navigation clavier, lecteur d’écran, zoom texte, thèmes, fenêtre étroite et contrôle visuel sur appareil réel : À VÉRIFIER.
