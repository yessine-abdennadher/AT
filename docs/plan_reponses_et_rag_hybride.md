# Plan Complet de Correction — Réponses & RAG Hybride Sélectif (KharjaBot)

> **Date** : 2026-12-07
> **Portée** : `c:\AT\backend\services\chatbot\responses\`, `guards\`, `capabilities\`, `conversations\` (+ synchro client `activitytn` / `landing`)
> **Objectif** : Corriger les 6 défauts des pools de réponses actuels (pluriels ICU, biais Sfax, registre FR/Derja/AR, duplication texte/cartes, fallback combinatoire artificiel, persistance des variantes) et introduire un **RAG Hybride sélectif** respectant 100 % les frontières d'`ArchitectureGuard` (`architectureCheck.js`) et les règles Design System Tfarhida (zéro emoji).

---

## 1. Architecture Cible : RAG Hybride Sélectif

```mermaid
flowchart LR
  User["Message utilisateur"] --> NLU["Understanding\n(FastPath / Rules / Semantic / LLM Arbiter)"]
  NLU --> Orch["Orchestrator\n(conversations/explorer)"]
  Orch --> Cap["Capabilities\n(Activity / Review / Loyalty *.mongo.js)"]
  Cap --> Bundle["Grounding Bundle\n(3-5 lieux ou 5-8 avis)"]
  Bundle --> Gate{"Éligible RAG ?"}
  Gate -- "Non (salutations, faits exacts,\nclarifications, safety)" --> Pool["Templates Pool\n(< 30 ms, 0 $, 0 hallucination)"]
  Gate -- "Oui (6 cas à forte valeur)" --> Rag["responses/rag/\nchatRagResponseGenerator.service.js\n(Gemini 2.5 Flash / Groq, 1800 ms, Cache 10 min)"]
  Rag --> RagGuard["guards/\nragGroundingGuard.service.js\n(prix, noms, téléphones)"]
  RagGuard -- "Valide" --> Out["outputGuard + DTO"]
  RagGuard -- "Timeout / Erreur / Hallucination" --> Pool
  Pool --> Out
```

### Règle d'isolation (`ArchitectureGuard`)
- `responses/rag/chatRagResponseGenerator.service.js` **n'importe jamais** `mongoose`, `/models/`, `/capabilities/` ou `/conversations/`. Il reçoit uniquement un `groundingBundle` pur déjà préparé par `capabilities/`.
- `guards/ragGroundingGuard.service.js` reste une **fonction pure** sans dépendance DB/réseau.
- Les avis de la collection `Review` sont lus exclusivement via un nouveau repository `capabilities/establishmentInfo/reviewRepository.mongo.js` (suffixe `.mongo.js` autorisé par `ArchitectureGuard`).

---

## 2. Lot 1 — Nettoyage & Enrichissement des Pools de Réponses (Priorité P0, 0 latence LLM)

### 1.1 Activer les vrais pluriels ICU (FR & AR)
- **Constat vérifié** : [variableInterpolator.service.js](file:///c:/AT/backend/services/chatbot/responses/resolution/variableInterpolator.service.js) supporte déjà `{count, plural, ...}`, mais [fr/recommendations.Pool.json](file:///c:/AT/backend/services/chatbot/responses/catalog/fr/recommendations.Pool.json#L2-L5) utilise encore `{count} lieu(x)`, `{count} suggestion(s)`, `{count} option(s)`.
- **Actions** :
  - Mettre à jour `fr/recommendations.Pool.json` (`DISCOVER_SUCCESS`, `DISCOVER_RELAXED`, etc.) avec `{count, plural, one {1 lieu} other {# lieux}}`, `{count, plural, one {1 suggestion} other {# suggestions}}`, `{count, plural, one {1 option} other {# options}}`.
  - Mettre à jour `ar/responses.Pool.json` pour gérer les règles grammaticales arabes (`one` = `مكان واحد`, `two` = `مكانين`, `few` 3–10 = `# أماكن`, `other` = `# مكان`) et vérifier que `variableInterpolator.service.js` supporte la branche `two` et `few` (en arabe `n === 2` → `two`, `n >= 3 && n <= 10` → `few`).

### 1.2 Contextualiser les phrases d'introduction (`DISCOVER_*`)
- Passer des variables contextuelles optionnelles à `composeResponse` :
  - `contextSummary` (construit proprement en amont selon `categoryLabel`, `city`, `neighborhood`, `budgetLabel`, ex. `"cafés calmes à La Marsa sous 20 DT"`).
- Mettre à jour les templates `DISCOVER_SUCCESS` pour rappeler la demande réelle lorsqu'elle est disponible, tout en gardant un repli naturel si un critère est vide.

### 1.3 Supprimer le biais « Sfax » hardcodé dans `explorerMessages.json`
- **Constat vérifié** : [explorerMessages.json](file:///c:/AT/backend/services/chatbot/responses/resolution/explorerMessages.json#L2-L25) contient `"Sfax"` / `"صفاقس"` en dur dans `zoneAlternative` et `otherZonePrompt` (4 langues).
- **Actions** :
  - Remplacer `"Sfax"` / `"صفاقس"` par `{city}` dynamique dans `zoneAlternative` et `otherZonePrompt`.
  - Dans `chatExplorerOrchestrator.service.js`, passer `city: effectiveConstraints.city || ctx.userContext?.userCity || (lang === "ar" ? "مدينتك" : lang === "en" ? "your city" : "votre ville")`.

### 1.4 Harmoniser les registres Derja & Arabe
- **Derja (`derja/responses.Pool.json` & `explorerMessages.json`)** :
  - 100 % Arabizi tunisien naturel (supprimer le mélange latin + arabe dans `contradictionClarification` : `"Les critères mte3ek متناقضين شوية"` → 100 % Arabizi propre ; corriger `"Au revoir ! Arja3..."`, `"nacheta"`, `"Houwa {count} e9tirah"`).
- **Arabe (`ar/responses.Pool.json`)** :
  - Unifier le registre (arabe clair accessible, sans mots latins `KharjaBot` / `Tfarhida` non traduits dans le corps arabe, remplacer par `خارجابوت` / `تفرحيدة`).

### 1.5 Séparer `introText` et `fallbackText` (supprimer la duplication texte / cartes)
- **Constat** : `responseComposer.service.js` colle systématiquement `1. Nom — Ville (4.5/5)` dans `message.text`, obligeant `ChatbotMessageBubble.tsx` à le supprimer par regex.
- **Actions** :
  - Exposer `metadata.introText` (phrase d'intro seule, propre pour les clients riches qui affichent déjà des cartes) tout en conservant `message.text` rétrocompatible pour les clients texte / benchmarks existants.
  - Sur Mobile (`ChatbotMessageBubble.tsx`) et Web (`ChatConversation.tsx`) : afficher `metadata.introText` quand `cards.length > 0` (plus besoin de regex fragile).

### 1.6 Nettoyer `llmVariantGenerator.service.js` & persister le pool dynamique
- **Constat vérifié** : [llmVariantGenerator.service.js](file:///c:/AT/backend/services/chatbot/responses/dynamicPool/llmVariantGenerator.service.js#L8-L13) préfixe mécaniquement `"Bonne nouvelle :"` / `"Haw:"` en fallback sans clé Gemini.
- **Actions** :
  - Supprimer la concaténation naïve de préfixes (`MORPH.leads`) lorsque la variante existe déjà ou produit un doublon syntaxique (ex. `"Haw: Houwa..."`).
  - Ajouter une persistance MongoDB optionnelle (`models/ChatResponseVariant.js` + `memory/persistence/chatVariantPersistence.service.js`, chargée au démarrage si Mongo est connecté) pour conserver les variantes validées entre redémarrages sans casser le mode hors-ligne/tests.

---

## 3. Lot 2 — RAG Hybride Sélectif & Garde-Fou Anti-Hallucination (Priorité P0/P1)

### 2.1 Matrice de décision (Quand déclencher le RAG vs Templates)

| Catégorie | Intents concernés | Moteur | Latence cible |
|---|---|---|---|
| **Templates rapides (0 RAG)** | `GREETING`, `THANKS`, `GOODBYE`, `RESET_SEARCH`, `HELP_GENERAL`, `DETAIL_HOURS`, `DETAIL_CONTACT`, `DETAIL_LOCATION`, `DETAIL_UNAVAILABLE`, `NO_FOCUS`, clarifications courtes, `chatSafety` | `resolveResponse` | `< 30 ms` |
| **RAG Grounded (6 cas)** | 1. `COMPARE_ACTIVITIES`<br>2. `ASK_REVIEWS_SUMMARY` (nouveau)<br>3. Questions libres sur fiche (`ASK_MENU_OR_PRICE`, ambiance, événement, fidélité)<br>4. Recommandation assouplie (`DISCOVER_RELAXED`) / justification<br>5. `PLAN_MULTI_STEP_OUTING` (narration d'itinéraire)<br>6. `UNKNOWN` avec résultats proches / contexte actif | `chatRagResponseGenerator.service.js` + `ragGroundingGuard.service.js` (fallback instantané template) | `< 1 800 ms` (ou `< 5 ms` sur hit cache 10 min) |

### 2.2 Nouveau module `responses/rag/chatRagResponseGenerator.service.js`
- **Entrée stricte** :
  ```js
  generateGroundedResponse({
    intent,
    lang,
    userText,
    groundingBundle: {
      activities: [...], // max 5 fiches résumées (name, city, district, price, priceMin, priceMax, rating, reviewsCount, amenities, promotion, events, menuItems, powerConfirmed, loyaltyProgram)
      reviews: [...],    // max 8 avis approuvés (rating, comment tronqué à 180 car.)
      relaxed: [...],
      planSteps: [...],
      userCriteria: {...},
    },
    env,
    fetchImpl,
  })
  ```
- **Prompt système fermé** :
  - 2 phrases maximum (3 pour `PLAN_MULTI_STEP_OUTING`), dans la langue exacte `{lang}` (`fr`, `en`, `ar`, `derja`), **zéro emoji**.
  - Instruction stricte : *"Utilise UNIQUEMENT les faits présents dans `GROUNDING_JSON`. Interdiction absolue d'inventer un nom de lieu, un prix, un numéro de téléphone, une adresse, un horaire ou un avis."*
- **Modèles, budget temps & résilience** :
  - Primaire : `gemini-2.5-flash` (`thinkingConfig: { thinkingBudget: 0 }`, `maxOutputTokens: 180`, `temperature: 0.3`, `AbortController` timeout strict `1800 ms`).
  - Fallback : Groq (`llama-3.3-70b-versatile`) avec circuit breaker partagé (3 échecs → ouverture 60 s).
  - Si désactivé (`CHATBOT_RAG_ENABLED !== "1"` ou absence de clé API), timeout, erreur réseau ou rejet par `ragGroundingGuard` → retour `null` et bascule instantanée vers `resolveResponse`.
- **Cache RAG court (TTL 10 min, max 500 entrées LRU)** :
  - Clé SHA-256 : `hash(intent + "|" + lang + "|" + sortedActivityIds + "|" + canonicalCriteria)`.

### 2.3 Nouveau garde-fou `guards/ragGroundingGuard.service.js`
Vérifie toute réponse générée par le RAG avant de l'accepter :
1. **Zéro emoji** (`/\p{Extended_Pictographic}/u`).
2. **Téléphones** : délègue à `hallucinationGuard(text, activities)` — tout numéro ≥ 8 chiffres doit exister dans `activities`.
3. **Prix cités (`\b(\d+(?:[.,]\d+)?)\s*(?:dt|tnd|dinars?|دينار)\b`)** : tout montant cité doit correspondre à un prix présent dans `GROUNDING_JSON` (`price`, `priceMin`, `priceMax`, `promotion.promoPrice`, `menuItems[].price`, `events[].price`, ou `userCriteria.maxBudget`).
4. **Noms d'établissements / longueur** : rejette si la réponse dépasse `450` caractères ou mentionne un établissement absent de `groundingBundle.activities` (lorsque des fiches sont fournies).
5. En cas de violation → retourne `{ ok: false, reasons }` et l'orchestrateur utilise immédiatement le template validé (`resolveResponse`) avec un flag `metadata.ragFallbackReason`.

### 2.4 Nouvel intent `ASK_REVIEWS_SUMMARY` + Repository `reviewRepository.mongo.js`
- **Repository** : `capabilities/establishmentInfo/reviewRepository.mongo.js` (`findRecentApprovedReviews(activityId, limit = 8)`).
- **FastPath / Intent** : ajouter `ASK_REVIEWS_SUMMARY` dans `supportedIntentContract.json`, `chatFastPathMatcher.service.js` (`avis`, `t9yimet`, `ray ennes`, `reviews`, `آراء الناس`, `تقييمات`) et `chatExplorerIntentRouter.service.js`.
- **Orchestrateur** : charge les 5–8 derniers avis approuvés de l'établissement focalisé via `reviewRepository.mongo.js`, appelle `generateGroundedResponse` (ou fallback statistique `"Noté X/5 sur Y avis"` si pas de clé LLM / timeout).

---

## 4. Ordre de Déploiement Recommandé

| Lot | Contenu | Impact risque |
|---|---|---|
| **Lot 1 (Pools & Qualité)** | Pluriels ICU FR/AR, suppression Sfax en dur, harmonisation Derja/AR, `introText` séparé, nettoyage `llmVariantGenerator` | Très faible (100 % déterministe) |
| **Lot 2 (RAG Hybride + Guard)** | `chatRagResponseGenerator.service.js`, `ragGroundingGuard.service.js`, `reviewRepository.mongo.js`, `ASK_REVIEWS_SUMMARY`, branchement sélectif sur les 6 cas avec fallback template garanti | Faible (feature-flaggé + fallback instantané) |
| **Lot 3 (Persistance & Synchro)** | Persistance `ChatResponseVariant` (optionnelle), nettoyage regex Mobile `ChatbotMessageBubble.tsx` utilisant `metadata.introText`, vérification synchro Git `chatCardFormatter.service.js` | Faible |
