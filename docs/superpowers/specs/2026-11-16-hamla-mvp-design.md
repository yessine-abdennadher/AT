# Conception — MVP HAMLA pour les sorties à Sfax

**Statut :** Approuvé par le propriétaire produit le 16 novembre 2026.

## Intention

Aider une personne à Sfax à choisir en moins de dix secondes un lieu adapté à son envie, son budget et sa zone, avec des informations fiables et des actions directes. Donner aux partenaires un outil très court pour tenir leur fiche à jour et mesurer les contacts générés.

## Périmètre proposé

- Produit ciblé : version Web/PWA HAMLA et API backend partagée.
- L’application mobile existante reste compatible avec les contrats API. Cette conception ne prévoit pas de refonte mobile, sauf ajustement nécessaire pour éviter une régression de données.
- Langues : arabe/Derja, français et anglais, en reprenant l’i18n existante.
- Les visiteurs peuvent rechercher, filtrer, lire les fiches et ouvrir la carte sans compte. Une connexion est demandée pour réclamer/utiliser une offre individualisée ou envoyer un retour utilisateur.
- Aucun paiement par carte dans ce MVP. Aucun chat direct utilisateur-partenaire. Les liens téléphone, WhatsApp, Instagram et TikTok restent des sorties vers les applications externes.

## Approches examinées

1. **Tout livrer en un seul grand lot** : résultat complet plus vite en apparence, mais intégration et validation difficiles dans le dépôt actuel déjà modifié.
2. **Livrer par lots indépendants — approche recommandée** : fiabiliser d’abord la découverte, puis l’agenda, puis la boucle partenaire et les bons plans. Chaque lot devient utilisable sans attendre le suivant.
3. **Corriger seulement les fausses données et les filtres** : risque limité, mais laisse sans réponse la mesure du ROI partenaire et les bons plans QR décrits pour le MVP.

Le choix utilisateur est « tout le MVP, par lots indépendants ».

## Principes non négociables

- Aucune promotion, soirée, disponibilité, note ou économie inventée ne doit paraître réelle. Sans donnée valide, afficher un état vide ou « information à confirmer ».
- La fiche doit distinguer une donnée confirmée d’une donnée inconnue et indiquer l’heure de dernière mise à jour du statut temporaire.
- Pas de paiement intégré, pas de messagerie interne et pas de nouvel avis libre en texte dans le parcours MVP.
- Les contrôles et textes Web respectent l’i18n, le clavier, les thèmes et les préférences d’accessibilité déjà en place.
- Les opérations de partenaire et les stats sont limitées aux établissements dont il est propriétaire. Les opérations admin restent réservées au rôle admin.

## Lot 1 — Découverte fiable et rapide

### Expérience

- Ajouter des raccourcis visibles et activables en un geste : calme pour étudier/travailler, match ce soir, sortie en famille, soirée/ambiance et sport/activités.
- Ajouter un filtre de zone Sfax : Route de l’Aéroport, Route de Tunis, Route de Gremda, Route de l’Aïn, centre/Bab Bhar, Sakiet Ezzit, Sakiet Eddaïer, Chott/Thyna et Kerkennah.
- Garder recherche texte, catégorie et ville ; combiner les critères sans réinitialisation inattendue.
- Afficher prix min–max en DT avec unité (personne, article ou activité), disponibilité du parking, qualité Wi‑Fi et accès direct Maps/téléphone/WhatsApp/réseaux sociaux.
- Afficher « Ouvert », « Fermé » ou « À confirmer ». L’ouverture régulière est calculée depuis les jours et horaires selon Africa/Tunis ; une mise à jour manuelle du partenaire peut temporairement remplacer ce calcul et expire après six heures.

### Contrat de données proposé

- Ajouter une zone Sfax normalisée, des attributs structurés nécessaires aux intentions (Wi‑Fi, prises, niveau sonore, famille, espace enfants, sans fumée, diffusion de matchs, musique live et sports proposés), le prix min/max/unité, parking et liens sociaux.
- Conserver les champs legacy (`price`, `locationName`, `amenities`, `isOpenNow`) pour compatibilité ; mapper leurs valeurs vers la nouvelle fiche lorsqu’elles sont non ambiguës. Ne pas transformer une valeur legacy inconnue en donnée vérifiée.
- Les fiches anciennes sans zone ou détails structurés restent visibles, mais ne sont pas présentées comme répondant à un filtre précis.
- Les filtres d’intention reposent uniquement sur des attributs renseignés, jamais sur une déduction à partir du nom ou d’un texte promotionnel.

### Critère de réussite

Un utilisateur peut choisir une intention et une zone et ouvrir une fiche en quelques interactions ; les résultats affichés satisfont réellement les attributs sélectionnés, ou montrent clairement qu’aucune fiche renseignée n’est disponible.

## Lot 2 — Agenda et opérations rapides

- Ajouter une page dédiée « Aujourd’hui / Ce week-end » agrégeant les événements réels avec date, heure, lieu et prix.
- Ajouter `GET /api/events?period=today|weekend`, limité aux événements publiés et aux activités approuvées. Une date absente/invalide ne devient pas « ce week-end » par défaut.
- Élargir la gestion partenaire pour créer/modifier un événement et actualiser rapidement l’état ouvert/fermé, l’annonce d’un match ou d’une soirée.
- Retirer les listes d’événements et promotions de démonstration générées lorsque l’API ne fournit aucune donnée. Les sections vides ont un message clair.
- Fenêtre « week-end » : vendredi 17 h à dimanche 23 h 59, heure de Tunis.

## Lot 3 — Résultats partenaires, retours et bons plans

### Mesure partenaire

- Instrumenter les vues et clics réels Maps, WhatsApp et téléphone sur le Web, avec déduplication courte existante.
- Exposer dans le dashboard partenaire les vues, clics Maps, clics WhatsApp/téléphone, réclamations et usages d’offres, avec une période de 30 jours. Le backend ne retourne que les statistiques des établissements du partenaire connecté.

### Offre avec code/QR

- Remplacer le coupon ponctuel par un programme de fidélité QR activable/désactivable par le partenaire.
- Réserver le programme aux comptes partenaires Pro et Premium. Le partenaire configure la récompense (ex. un cadeau) et le nombre de tampons requis (ex. 6).
- Un utilisateur connecté scanne le QR du lieu pour gagner un tampon lié à cet établissement. Au seuil configuré, le backend crée une récompense à présenter au partenaire ; celui-ci confirme son utilisation depuis son espace authentifié.
- Une même personne ne peut gagner qu’un tampon par établissement sur une période de 24 heures. Les scans, tampons gagnés et récompenses utilisées alimentent les statistiques partenaires.
- Désactiver le programme arrête les nouveaux tampons ; les tampons déjà gagnés restent visibles et les récompenses déjà débloquées restent utilisables.
- Le QR contient un identifiant opaque vérifié côté serveur. Aucun paiement en ligne.

### Boost

- Le partenaire demande une mise en avant de 48 heures ou 7 jours.
- Sans paiement automatisé, la demande passe en validation admin ; seule l’approbation active une période datée (`featuredUntil`). L’ordre des fiches vérifie cette date et cesse automatiquement la mise en avant à l’expiration.
- Le client ne peut pas prolonger lui-même une mise en avant ni modifier l’état d’approbation.

### Retour rapide

- Remplacer le parcours de nouvel avis libre en texte par des retours prédéfinis à un geste (ambiance, Wi‑Fi, rapport qualité/prix), limités par utilisateur et lieu, avec accès authentifié et mécanisme anti-abus.
- Les avis textuels déjà publiés restent consultables en lecture seule pendant ce MVP ; la modération existante n’est pas supprimée.

## Hors périmètre

- Paiement bancaire ou D17.
- Chat de messagerie entre utilisateur et partenaire.
- Import automatique de contenus Instagram/TikTok ou inventaire exhaustif des horaires.
- Extension de l’offre géographique hors Sfax comme priorité de lancement.
- Refactor général de l’architecture et modifications sans lien avec le MVP.

## Livrables attendus par lot

1. Lot 1 : schémas/API compatibles, données d’édition partenaire, filtres, cartes et fiche détaillée Web.
2. Lot 2 : endpoint et page agenda, formulaire et raccourcis partenaires, retrait des événements/promotions factices.
3. Lot 3 : instrumentation client, stats protégées, fidélité QR Pro/Premium et consommation de récompenses, workflow Boost admin, retours prédéfinis.

Chaque lot inclut la documentation technique correspondante et un compte rendu des validations effectuées. Aucun déploiement, push ou merge n’est inclus.

## Points décidés par l’implémentation si le design est approuvé

- Ajouter des champs progressivement sans casser les documents MongoDB déjà présents.
- Créer des règles de validation côté API et conserver une valeur « inconnu » pour les attributs non saisis.
- Utiliser le système d’authentification et les composants existants plutôt que créer un second mécanisme.
- Travailler dans le checkout courant à la demande de l’utilisateur ; préserver strictement ses modifications déjà présentes et éditer uniquement les fichiers nécessaires au MVP.
