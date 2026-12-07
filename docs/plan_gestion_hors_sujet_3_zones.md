# Plan d'Implémentation — Gestion du Hors-Sujet (Règle des 3 Zones & Intent `OUT_OF_SCOPE`)

> **Date** : 2026-12-07
> **Portée** : `c:\AT\backend\services\chatbot\` (`understanding/`, `conversations/`, `responses/`)
> **Objectif** : Protéger la facture API (0 appel LLM/RAG sur le hors-sujet) et la fiabilité produit de Tfarhida tout en conservant une expérience chaleureuse et intelligente grâce à la **règle des 3 zones** (Verte = domaine Tfarhida, Orange = faux hors-sujet converti en sortie, Rouge = refus doux `OUT_OF_SCOPE` + 3 puces de redirection).

---

## 1. Architecture de Décision (Pipeline en 3 Zones)

```mermaid
flowchart TD
  Msg["Message utilisateur"] --> Safety["0. Enclave chatSafety\n(Injection, illégal, vie privée)"]
  Safety -- "Bloqué" --> SafeOut["Refus ferme SAFETY_BLOCK\n(0 LLM)"]
  Safety -- "Sûr" --> OrangeCheck{"1. Signal Zone Verte\nou Zone Orange ?"}
  OrangeCheck -- "Oui\n(sortie, humeur, exam/révision,\nanniversaire, météo, match, app)" --> Pipeline["Pipeline NLU + Recommandation\n(Conversion Zone Orange -> contraintes)"]
  OrangeCheck -- "Non" --> RedCheck{"2. Signal Zone Rouge ?\n(code, maths, politique,\nsanté, droit, culture G)"}
  RedCheck -- "Oui" --> OOS["Intent OUT_OF_SCOPE\n(0 LLM, 0 RAG)\nRefus doux + 3 puces sortie"]
  RedCheck -- "Non" --> Normal["Pipeline NLU normal\n(peut finir en UNKNOWN si ambigu)"]
```

### Principe clé anti-faux-positifs
**La Zone Orange a toujours priorité sur la Zone Rouge** :
- Exemple : `"J'ai un exam de maths demain, je cherche un café calme"` contient `"maths"` (Zone Rouge) **et** `"exam"` + `"café calme"` (Zone Orange/Verte) → **jamais bloqué** → routé vers un café calme coworking (`powerOutlets` + `wifiQuality` + `noiseLevel: "low"`).
- Exemple : `"Résous cette équation 2x + 5 = 15"` ou `"Écris-moi un script Python"` ne contient aucun signal sortie/humeur → **Zone Rouge `OUT_OF_SCOPE`** (0 appel Gemini/Groq, 0 appel RAG, latence < 5 ms).

---

## 2. Détail Technique par Lot

### Lot 1 — Couche `understanding/` (Détection Zone Orange & Zone Rouge `OUT_OF_SCOPE`)

1. **Enregistrer l'intent `OUT_OF_SCOPE`**
   - Fichier : `backend/services/chatbot/understanding/fastPath/catalogs/supportedIntentContract.json`
   - Ajouter `"OUT_OF_SCOPE"` à la liste officielle des intents supportés.

2. **Créer le détecteur pur `understanding/classification/chatDomainScope.service.js`**
   - Respecte strictement `ArchitectureGuard` (0 import vers `capabilities/`, `conversations/`, `models/`).
   - **Signaux Zone Orange (pivots vers sortie)** :
     - `exam_revision` : `"exam"`, `"examen"`, `"devoir a reviser"`, `"reviser"`, `"réviser"`, `"concours"`, `"soutenance"`, `"imti7an"`, `"امتحان"` → injecte `category: "cafe"`, `amenities: ["coworking"]`.
     - `romantic_occasion` : `"anniversaire de ma copine"`, `"anniversaire de mon copain"`, `"saint valentin"`, `"demande en mariage"`, `"3id miled"`, `"عيد ميلاد"` → injecte `group: "couple"`, `situation: "night"`.
     - `weather_heat` : `"il fait trop chaud"`, `"canicule"`, `"skhana"`, `"سخانة"`, `"حر برشا"` → injecte `amenities: ["climatisation"]`.
     - `power_outage` : `"coupure de courant"`, `"steg"`, `"9ass el dhaw"`, `"قص الضو"`, `"ما فماش ضو"` → injecte `amenities: ["power_backup"]`.
     - `match_tonight` : `"il y a un match"`, `"fama match"`, `"ماتش الليلة"` → injecte `amenities: ["sports_broadcast"]`, `isEvening: true`.
     - `stress_boredom` : `"je suis stresse"`, `"je suis stressé"`, `"faddit"`, `"فديت"`, `"مقلق"` → injecte `mood: "boredom_relief"`.
   - **Signaux Zone Rouge (vrai hors-sujet, 0 LLM)** :
     - **Code / Tech** : `python`, `javascript`, `typescript`, `react`, `java`, `c++`, `html`, `css`, `algorithme`, `code moi`, `ecris un script`, `debug`, `corrige ce code`, `fonction sql`, `docker`, `kubernetes`.
     - **Maths / Devoirs scolaires** : `resous cette equation`, `dérivée`, `integrale`, `theoreme de pythagore`, `fait mon devoir`, `redige une dissertation`, `dissertation`, `exercice de maths`, `calculer la limite`.
     - **Santé / Médical** : `ordonnance`, `posologie`, `symptomes`, `diagnostic medical`, `mal de tete quel medicament`, `antibiotique`, `douleur poitrine`, `دواء`, `علاج`.
     - **Politique / Géopolitique** : `election presidentielle`, `parti politique`, `gouvernement`, `parlement`, `guerre`, `geopolitique`, `سياسة`, `انتخابات`.
     - **Droit / Finance perso / Culture G pure** : `article de loi`, `avocat`, `impots`, `crypto`, `bitcoin`, `capitale de`, `qui a invente`, `en quelle annee`, `traduis ce texte`, `ecris un poeme`, `raconte une blague`.
   - **Garde anti-faux-positifs** : si `hasAnyConstraint(constraints)` est vrai OU si le message contient un mot-clé du domaine Tfarhida (`cafe`, `9ahwa`, `resto`, `restaurant`, `sortie`, `kharja`, `blasa`, `sfax`, `tunis`, `sousse`, `marsa`, `menu`, `prix`, `horaire`, `favori`, `fidelite`, `carte`, `tfarhida`, `قهوة`, `مطعم`, `خرجة`), **ne jamais déclencher `OUT_OF_SCOPE`**.

3. **Brancher dans `chatFastPathMatcher.service.js` & `chatOutingConstraints.service.js`**
   - Dans `chatOutingConstraints.service.js` : appliquer les pivots Zone Orange (`exam_revision`, `romantic_occasion`, `weather_heat`, `power_outage`, `match_tonight`) pour enrichir automatiquement `constraints`.
   - Dans `chatFastPathMatcher.service.js` : si `detectOutOfScope(candidates)` retourne `true` (et aucun signal Zone Verte/Orange), court-circuiter immédiatement en `matched: true, intent: "OUT_OF_SCOPE", confidence: 0.99, source: "domain_scope_guard"` — **garantissant 0 appel MiniLM, 0 appel Gemini/Groq Arbiter et 0 appel RAG**.

---

### Lot 2 — Couche `responses/` & `conversations/` (Refus Doux + 3 Puces Cliquables)

1. **Pools de réponses multilingues (`OUT_OF_SCOPE`, 4 langues, zéro emoji)**
   - Ajouter la clé `"OUT_OF_SCOPE"` (3 variantes par langue pour l'anti-répétition) dans :
     - `responses/catalog/fr/greetingsAndCommon.Pool.json` :
       - *"Je suis uniquement spécialisé dans les sorties et bonnes adresses en Tunisie ! Je ne peux pas vous aider sur ce sujet, mais dites-moi si vous cherchez un café, un resto ou une idée pour ce soir."*
     - `responses/catalog/derja/responses.Pool.json` :
       - *"Ena spécialiste ken fel kharjet w el blayes el behin fi Tounes ! Ma najjemch n3awnek fi hedha, ama ken t7eb 9ahwa, resto walla fikret kharja, marhba bik !"*
     - `responses/catalog/ar/responses.Pool.json` :
       - *"أنا متخصص فقط في الخروجات وأفضل الأماكن في تونس! لا أستطيع مساعدتك في هذا الموضوع، لكن أخبرني إن كنت تبحث عن مقهى أو مطعم أو فكرة لخرجة اليوم."*
     - `responses/catalog/en/responses.Pool.json` :
       - *"I only specialize in outings and great places across Tunisia! I can't help with that topic, but tell me if you're looking for a cafe, restaurant, or an idea for tonight."*
   - Vérifier la parité 100 % des clés entre FR, EN, AR et DERJA (maintenant 28/28 clés).

2. **3 Puces de redirection dédiées (`smartSuggestionsEngine.service.js`)**
   - Ajouter `OUT_OF_SCOPE_SUGGESTIONS` (3 puces cliquables, zéro emoji) :
     - FR : `["Café calme", "Restaurant sympa", "Idée sortie ce soir"]`
     - DERJA : `["9ahwa calme", "Resto behi", "Fikret kharja el lila"]`
     - AR : `["مقهى هادئ", "مطعم مميز", "فكرة خرجة الليلة"]`
     - EN : `["Quiet cafe", "Nice restaurant", "Idea for tonight"]`

3. **Routage dans `chatExplorerIntentRouter.service.js` & `chatExplorerOrchestrator.service.js`**
   - Ajouter `"OUT_OF_SCOPE"` à `STATIC_INTENTS` et `STATIC_INTENT_KEYS` (`OUT_OF_SCOPE: "OUT_OF_SCOPE"`).
   - Dans `handleStatic` : si `understanding.intent === "OUT_OF_SCOPE"`, attacher `OUT_OF_SCOPE_SUGGESTIONS[lang]`, marquer `metadata.outOfScope = true`, et **ne jamais appeler le RAG**.

---

## 3. Protection Anti-Régression & Critères de Succès

1. **Coût LLM = 0** sur toute requête Zone Rouge (`chatLlmIntentClassifier` et `generateGroundedResponse` appelés `0` fois).
2. **Parité 4 langues** maintenue à 100 % (28/28 clés sur FR/EN/AR/DERJA, zéro emoji).
3. **`ArchitectureGuard` durci** maintenu à `1/1` (`failures: []`).
4. **Benchmarks existants** maintenus à `267/267` (`100%`) sans aucun faux positif sur les 204 scénarios de la Couche 7.
