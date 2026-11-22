# Espace partenaire web — parité avec le mobile

## Objectif

Rapprocher les fonctions de l’espace partenaire web de celles déjà disponibles dans l’application mobile, en gardant les styles et composants visuels propres au dashboard web.

## Périmètre livré

- Configuration et activation du programme de fidélité par établissement.
- Ajout d’un passage ou validation d’une récompense par Code Pass/e-mail.
- Lecture caméra des QR lorsque `BarcodeDetector` est disponible et saisie manuelle de secours.
- Création, modification et suppression d’événements avec les routes partenaire existantes.
- Consultation du quota et de l’historique, puis envoi d’une campagne push selon le palier.
- Indicateurs de vues, clics WhatsApp/téléphone, itinéraires et conversion sur 30 jours ou cumulés, depuis les compteurs analytics déjà renvoyés par l’API.
- Désactivation explicite d’une promotion et affichage de la note moyenne.
- Libellés ajoutés en français, anglais et arabe.

## Fichiers modifiés

- `landing/src/views/PartnerDashboardView.tsx`
- `landing/src/services/partnerService.ts`
- `landing/src/components/partner/PartnerEditorDialog.tsx`
- `landing/src/components/partner/PartnerLoyaltyDialog.tsx`
- `landing/src/components/partner/PartnerPushDialog.tsx`
- `landing/src/components/partner/PartnerQrScanner.tsx`
- `landing/src/components/partner/PartnerPushDialog.tsx`
- `landing/src/styles/partner-dashboard.css`
- `landing/src/locales/fr.json`, `en.json`, `ar.json`

## Décisions et limites

- Les demandes utilisent les routes backend partenaire/fidélité déjà présentes et les contrôles de rôle et de propriété côté serveur.
- Le scan caméra exige un contexte sécurisé et l’API native `BarcodeDetector`. Si le navigateur ne la fournit pas, le partenaire peut saisir le Code Pass ou l’e-mail manuellement.
- Les campagnes event/promo sont désactivées dans l’interface hors palier Premium; le quota reste contrôlé par le backend.
- Le contrôle visuel sur appareils réels, le scan QR sur Safari/iOS et les vérifications automatisées restent à effectuer.

## Vérifications

- Relecture des contrats des routes et services backend déjà présents.
- Aucun build, lint ou test n’a été lancé dans cette passe.
- Recette clavier, zoom, thèmes et mobile : **À VÉRIFIER**.
