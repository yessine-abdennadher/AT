# Mode Aperçu Établissement Partenaire (« Voir comme un client ») Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Permettre aux partenaires professionnels de prévisualiser fidèlement leur établissement tel qu'il apparaît aux visiteurs de l'application Hamla (« Voir comme un client »), quel que soit le statut de modération (en ligne ou en attente), avec support carrousel multi-photos et bannière de contrôle.

**Architecture:** 
1. Créer une fonction de mapping robuste (`mapPartnerItemToActivity`) pour convertir un `PartnerActivityItem` en un modèle `Activity` complet.
2. Ajouter les déclencheurs UI « Aperçu client » dans `PartnerOverviewTab` (bouton dédié dans la carte Aperçu) et `PartnerVenueTab` (bouton d'action et icône œil).
3. Gérer un état `previewActivity: Activity | null` dans `PartnerDashboardScreen` pour basculer instantanément vers `ActivityDetailsScreen` sans perturber le cycle de vie de la navigation.
4. Intégrer un bandeau flottant d'aperçu partenaire dans `ActivityDetailsScreen` et supporter le carrousel horizontal des photos (`photos` multiples Standard/Pro/Premium) dans `ActivityDetailHero`.

**Tech Stack:** React Native, Expo, TypeScript, `@expo/vector-icons` (`Ionicons`), Hamla Design System (`colors.ts`, `theme.ts`).

**Spec:** Directives Design System Tfarhida/Hamla (`tfarhida-design-system.md`), Zéro emoji, charte Hamla (`https://hamla.tn/...`).

## Global Constraints

- **Zéro Emoji** : Utiliser exclusivement des icônes vectorielles `@expo/vector-icons` (`Ionicons`).
- **Nom de marque officiel** : **Hamla** pour toute mention visible et lien (`https://hamla.tn/activite/...`).
- **Composants partagés** : Utiliser `ScrollableModal` si un modal est requis.
- **Fiabilité TypeScript** : Vérification stricte via `npx tsc --noEmit`.
- **Indépendance vis-à-vis du statut d'approbation** : Le partenaire DOIT pouvoir visualiser sa fiche même si `isApproved` est `false` (en cours de modération).

## Review Focus

1. **Établissement non approuvé (`isApproved: false`)** : L'aperçu doit s'afficher parfaitement avec tous ses champs (photos, menu, horaires, contact) avec un badge indicatif « En attente de modération », sans bloquer l'affichage.
2. **Photos multiples (Offres Pro / Premium)** : Si `activity.photos` contient plusieurs photos (jusqu'à 10 pour Premium), `ActivityDetailHero` doit permettre le swipe horizontal fluide avec indicateurs de pagination (dots) au lieu d'afficher une seule image fixe.
3. **Retour fluide sans perte d'état** : L'appui sur le bouton retour (`onBack`) ou le bouton « Quitter l'aperçu » dans la bannière doit ramener directement au Dashboard Partenaire sur l'onglet précédent sans rechargement lourd.
4. **Protection contre les actions parasites** : En mode aperçu, les boutons de réservation / signalement d'électricité doivent avertir le partenaire avec un message bienveillant (« Mode aperçu : action simulée ») au lieu d'altérer les données réelles.
5. **Gestion des champs facultatifs (Menu, Événements, Promos)** : Si l'établissement n'a pas encore configuré son menu ou sa promo, l'aperçu affiche les sections correspondantes avec un état propre (ou un callout incitatif).

---

### Task 1: Créer le module utilitaire de mapping `partnerPreviewMapper.ts`

**Files:**
- Create: `activitytn/src/utils/partnerPreviewMapper.ts`
- Test: `activitytn/src/__tests__/partnerPreviewMapper.test.ts`

**Interfaces:**
- Produces: `mapPartnerItemToActivity(item: PartnerActivityItem, tier?: PartnerTier): Activity`

- [ ] **Step 1: Écrire le test unitaire pour `mapPartnerItemToActivity`**
- [ ] **Step 2: Vérifier le test (échec attendu avant implémentation)**
- [ ] **Step 3: Implémenter `mapPartnerItemToActivity` dans `activitytn/src/utils/partnerPreviewMapper.ts`**
- [ ] **Step 4: Valider le test unitaire et le typage TypeScript (`npx tsc --noEmit`)**
- [ ] **Step 5: Valider et archiver l'étape**

---

### Task 2: Étendre `ActivityDetailHero.tsx` avec carrousel multi-photos et indicateur de pagination

**Files:**
- Modify: `activitytn/src/components/activity/ActivityDetailHero.tsx`

**Interfaces:**
- Consumes: `activity.photos?: string[]`, `activity.imageUrl`, `activity.image`
- Produces: Carrousel horizontal paginé si `photos.length > 1`, avec pastilles de position (dots) et compteur `1 / N`.

- [ ] **Step 1: Inspecter et préparer le support multi-photos**
- [ ] **Step 2: Implémenter le carrousel dans `ActivityDetailHero.tsx`**
- [ ] **Step 3: Valider la compilation (`npx tsc --noEmit`)**

---

### Task 3: Ajouter le bandeau de contrôle Aperçu Partenaire dans `ActivityDetailsScreen.tsx`

**Files:**
- Modify: `activitytn/src/screens/ActivityDetailsScreen.tsx`

**Interfaces:**
- Consumes: `isPartnerPreview?: boolean`
- Produces: Bandeau flottant supérieur `"Mode Aperçu Partenaire · Fiche Hamla"` avec bouton de retour direct et badge de modération.

- [ ] **Step 1: Ajouter la prop `isPartnerPreview?: boolean` dans l'interface `Props` de `ActivityDetailsScreen`**
- [ ] **Step 2: Intégrer le bandeau d'aperçu en haut de l'écran avec badge En ligne / Modération**
- [ ] **Step 3: Sécuriser les actions interactives en mode aperçu**
- [ ] **Step 4: Valider la compilation (`npx tsc --noEmit`)**

---

### Task 4: Intégrer les boutons « Aperçu client » dans `PartnerOverviewTab.tsx` et `PartnerVenueTab.tsx`

**Files:**
- Modify: `activitytn/src/screens/partner/tabs/PartnerOverviewTab.tsx`
- Modify: `activitytn/src/screens/partner/tabs/PartnerVenueTab.tsx`

**Interfaces:**
- Consumes: `onPreviewPress: (activity: PartnerActivityItem) => void`

- [ ] **Step 1: Mettre à jour `PartnerOverviewTab.tsx` avec bouton « Voir comme un client »**
- [ ] **Step 2: Mettre à jour `PartnerVenueTab.tsx` avec bouton d'action et icône rapide œil**
- [ ] **Step 3: Valider la compilation (`npx tsc --noEmit`)**

---

### Task 5: Câbler l'état de prévisualisation dans `PartnerDashboardScreen.tsx`

**Files:**
- Modify: `activitytn/src/screens/partner/PartnerDashboardScreen.tsx`

**Interfaces:**
- Consumes: `mapPartnerItemToActivity`, `ActivityDetailsScreen`

- [ ] **Step 1: Ajouter l'état `previewingActivity: Activity | null` dans `PartnerDashboardScreen`**
- [ ] **Step 2: Créer le gestionnaire `handlePreviewActivity(item: PartnerActivityItem)`**
- [ ] **Step 3: Connecter `onPreviewPress` dans `PartnerOverviewTab` et `PartnerVenueTab`**
- [ ] **Step 4: Rendre conditionnellement `ActivityDetailsScreen` en plein écran avec `isPartnerPreview={true}`**
- [ ] **Step 5: Exécuter la vérification globale TypeScript (`npx tsc --noEmit`)**
