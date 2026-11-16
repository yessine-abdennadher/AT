# Guide Officiel : Algorithme de Recommandation & Scoring Tfarhida (Version Auditée & Validée)

Ce document décrit en détail la **formule mathématique**, les **6 piliers de scoring audités**, les **fichiers sources** et le **guide de modification rapide** de l'algorithme de recommandation et de suggestion intelligente de Tfarhida.

---

## 1. Vue d'Ensemble des 2 Moteurs de Recommandation

Tfarhida utilise deux moteurs complémentaires unifiés autour de la même logique de scoring saine :

| Moteur | Fichier Source | Emplacement dans l'App | Rôle |
| :--- | :--- | :--- | :--- |
| **Moteur 1 : Découverte Globale (API Backend)** | [`backend/services/activity-recommendation.service.js`](file:///c:/AT/backend/services/activity-recommendation.service.js) | Page *« Recommandations / Pour moi »*, Assistant KharjaBot | Recommande les meilleures sorties selon les critères du client (Ville, Moment, Budget, Groupe). |
| **Moteur 2 : Suggestions Similaires (Frontend)** | [`landing/src/components/activity-detail/ActivitySuggestionsSection.tsx`](file:///c:/AT/landing/src/components/activity-detail/ActivitySuggestionsSection.tsx) | Fiche Détail (*« Vous aimerez aussi à proximité »*) | Propose les meilleures alternatives locales diversifiées par rapport à l'activité courante. |

---

## 2. Architecture du Pipeline en 5 Étapes

Conformément à l'audit technique, le moteur ne mélange jamais les contraintes strictes avec le classement :

```
1. DONNÉES UTILISATEUR  ──>  Ville · Moment · Budget · Groupe · Situation
          │
          ▼
2. FILTRAGE STRICT (P0) ──>  Exclusion géographique · isApproved · Budget max strict · isOpenNow (si sortie immédiate)
          │
          ▼
3. CALCUL DU SCORE      ──>  Affinité + Qualité Bayésienne + Engagement 30j + Temporalité + Boost Partenaire calibré
          │
          ▼
4. DIVERSIFICATION (P2) ──>  Max 3 établissements par catégorie (sauf si catégorie expressément demandée)
          │
          ▼
5. RÉSULTATS FINAUX     ──>  Sorties classées avec matchScore transparent et badges explicatifs
```

---

## 3. Barème Final Harmonisé (Total Maximal : 79 pts)

Le score total d'un établissement $A$ est calculé par la somme des 6 piliers calibrés :

$$\text{Score}(A) = \text{Score}_{\text{Affinité}} + \text{Score}_{\text{Qualité}} + \text{Score}_{\text{Engagement}} + \text{Score}_{\text{Temporalité}} + \text{Score}_{\text{Live}} + \text{Score}_{\text{Abonnement}}$$

| Pilier | Poids Maximal | Condition d'attribution | Formule / Détails |
| :--- | :---: | :--- | :--- |
| **1. Affinité & Budget** | **26 pts** | Catégorie, Type, Prix, Durée, Groupe | Catégorie (+6 à +12), Type (+6 à +8), Budget strict/flexible (+4 à +6), Groupe (+4) |
| **2. Qualité & Preuve Sociale** | **20 pts** | Note Bayésienne WR, Volume d'avis, Cold Start | $\text{WR} \times 3$ (max 15) $+ \min(5, 2.5\log_{10}(v + 1))$ (max 5) $+$ Cold Start (+3 si nouveau) |
| **3. Engagement Réel (30j)** | **9 pts** | Clics WhatsApp récents & Vues récentes | $\min(6, 2\log_2(\text{clics}_{30\text{j}} + 1)) + \min(3, 1.5\log_{10}(\text{vues}_{30\text{j}} + 1))$ |
| **4. Temporalité Réelle** | **10 pts** | Ouvert maintenant strict ou Soirée/Week-end | Sortie immédiate `=== true` (+6) + Secours (+4) **OU** Soirée (+6) + Nuit (+4) |
| **5. Live & Promotions** | **6 pts** | Offre promotionnelle active | `validUntil >= now` (non expirée) : +6 pts |
| **6. Abonnement Partenaire** | **8 pts** | Statut Premium / Pro avec note $\ge 3.5$ et avis $\ge 1$ | Premium (+8 pts), Pro (+4 pts), Standard (0 pt) |
| **TOTAL THÉORIQUE MAXIMAL** | **79 pts** | — | — |

---

## 4. Détail des Piliers & Justifications Mathématiques

### A. Filtrage Géographique Strict (P0)
* **Règle absolue** : Ne **JAMAIS** afficher silencieusement Tunis lorsqu'un utilisateur recherche Sfax.
* **Moteur Global** : La requête backend applique un filtre strict sur la ville (`query.$and = [{ city: regex }]`).
* **Moteur Suggestions** : Si une ville est définie, le pool est strictement restreint à cette même ville. S'il n'y a pas d'autre établissement dans cette ville, le carrousel reste masqué plutôt que de tromper l'utilisateur avec des sorties distantes.

---

### B. Distinguer Budget Strict et Budget Flexible
* **Budget Strict** (`filters.strictBudget === true` ou `budgetMax` spécifié) :
  - Filtre bloquant dans MongoDB : `{ price: { $lte: budgetMax } }`.
  - Aucun établissement dépassant le budget ne peut être renvoyé.
* **Budget Flexible** (`filters.budgetFlexible === true` ou badges) :
  - Tolérance de $+15\%$ dans la sélection de découverte : `{ price: { $lte: budgetMax * 1.15 } }`.
  - Attribution de `+6 pts` si dans le budget, `+3 pts` si dans la marge de $+15\%$.

---

### C. Note Bayésienne Pondérée (Bayesian Weighted Rating)
Pour résoudre le déséquilibre où 1 seul avis 5★ battait un établissement réputé de 150 avis et 4.7★ :
$$\text{WR} = \frac{v}{v + m} \cdot R + \frac{m}{v + m} \cdot C$$
Avec :
- $R$ : note moyenne de l'établissement (`activity.rating`)
- $v$ : nombre d'avis vérifiés (`activity.reviewsCount`)
- $m = 5$ : nombre minimum d'avis requis pour la pleine crédibilité
- $C = 3.8$ : moyenne globale de référence de la plateforme

* **Exemple concret** :
  - Lieu A (150 avis, 4.8★) : $\text{WR} = 4.76 \rightarrow \text{Score Qualité} = 14.28 + 5.0 = \mathbf{19.28\text{ pts}}$.
  - Lieu B (1 seul avis, 5.0★) : $\text{WR} = 4.00 \rightarrow \text{Score Qualité} = 12.00 + 0.75 = \mathbf{12.75\text{ pts}}$.
  - L'établissement éprouvé et digne de confiance passe naturellement devant le « faux parfait ».

---

### D. Stratégie Cold Start pour les Nouveaux Établissements
* Si un établissement a été créé il y a moins de 30 jours et compte moins de 3 avis :
  - Il reçoit un coup de pouce de découverte **Cold Start** de **`+3 pts`** dans le pilier Qualité.
  - Cela lui donne la visibilité nécessaire pour accueillir ses premiers clients sans être invisible.
  - **Règle commerciale stricte** : Ce coup de pouce ne débloque **jamais** le boost commercial payant (Premium/Pro). Le boost commercial requiert impérativement $R \ge 3.5$ et au moins 1 avis vérifié.

---

### E. Normalisation des Conversions WhatsApp sur 30 jours (max 9 pts)
$$\text{Bonus}_{\text{WhatsApp}} = \min(6, 2\log_2(\text{clics}_{30\text{j}} + 1))$$
* **1 clic** : $2\log_2(2) = \mathbf{2\text{ pts}}$
* **3 clics** : $2\log_2(4) = \mathbf{4\text{ pts}}$
* **7 clics** : $2\log_2(8) = \mathbf{6\text{ pts}}$ (Plafond maximal atteint)
* *Justification* : Récompense la dynamique récente sans laisser les anciens établissements monopoliser le score indéfiniment.

---

### F. Temporalité Réelle : Préservation des Sorties Futures
* Pour une **sortie immédiate** (`when: "now"` ou `situation: "open_now"`) : `isOpenNow === true` est requis.
* Pour une **sortie future** (`when: "tonight"` ou `when: "weekend"`) : `isOpenNow` n'est **JAMAIS** bloquant.
  - Un établissement fermé un mardi après-midi mais ouvert jusqu'à 02h00 du matin ou le week-end est parfaitement éligible et valorisé pour ces moments.

---

### G. Garde-fou Qualité Strict sur l'Abonnement Partenaire (P1)
```javascript
// Une note >= 3.5 ET au moins 1 avis vérifié sont obligatoires pour débloquer le boost commercial
const isQualityAcceptable = Number.isFinite(currentRating) && currentRating >= 3.5 && reviewsCount >= 1;
```
* **Compte Premium 👑** : `+8 pts` (si note $\ge 3.5$)
* **Compte Pro ⭐** : `+4 pts` (si note $\ge 3.5$)
* **Compte Standard** : `0 pt`
* Si la note est inférieure à 3.5 ou inexistante : **`0 pt` de boost commercial**.

---

### H. Diversification Post-Scoring (P2)
* Plafond de **3 activités par catégorie** dans le top des recommandations :
  - Évite de saturer les propositions avec 10 cafés ou 10 salons de thé.
  - **Exception** : Si l'utilisateur a expressément choisi une catégorie (ex: *Restaurants*), aucune restriction de diversité n'est imposée.

---

## 5. Guide de Modification Rapide : Comment Changer les Paramètres ?

### Cas 1 : Modifier le boost des comptes Premium ou Pro
1. Ouvrez [`backend/services/activity-recommendation.service.js`](file:///c:/AT/backend/services/activity-recommendation.service.js).
2. Modifiez :
   ```javascript
   if (isQualityAcceptable) {
     if (effectiveTier === "premium" || activity.isFeatured) {
       score += 8; // <-- Changez ici
     } else if (effectiveTier === "pro") {
       score += 4; // <-- Changez ici
     }
   }
   ```
3. Reportez la même modification dans [`landing/src/components/activity-detail/ActivitySuggestionsSection.tsx`](file:///c:/AT/landing/src/components/activity-detail/ActivitySuggestionsSection.tsx).

---

### Cas 2 : Modifier le seuil de note du garde-fou qualité
1. Ouvrez [`backend/services/activity-recommendation.service.js`](file:///c:/AT/backend/services/activity-recommendation.service.js).
2. Si vous souhaitez exiger 4.0 au lieu de 3.5 :
   ```javascript
   const isQualityAcceptable = Number.isFinite(currentRating) && currentRating >= 4.0 && reviewsCount >= 1;
   ```
