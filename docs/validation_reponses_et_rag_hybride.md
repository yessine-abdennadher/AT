# Plan de Validation & Preuves — Réponses & RAG Hybride Sélectif (KharjaBot)

> **Plan associé** : [plan_reponses_et_rag_hybride.md](file:///c:/AT/docs/plan_reponses_et_rag_hybride.md)
> **Date** : 2026-12-07

---

## 1. Preuves de Baseline (État vérifié avant correction)

### Constats vérifiés dans le code actuel
| # | Point faible vérifié | Fichier & ligne | Statut initial |
|---|---|---|---|
| R1 | Pluriels non ICU (`{count} lieu(x)`, `{count} suggestion(s)`, `{count} option(s)`) | [fr/recommendations.Pool.json](file:///c:/AT/backend/services/chatbot/responses/catalog/fr/recommendations.Pool.json#L3-L5) | DETECTE |
| R2 | Biais « Sfax » / « صفاقس » hardcodé dans `zoneAlternative` & `otherZonePrompt` | [explorerMessages.json](file:///c:/AT/backend/services/chatbot/responses/resolution/explorerMessages.json#L2-L25) | DETECTE |
| R3 | Mélange latin + arabe en Derja (`Les critères mte3ek متناقضين شوية`) | [explorerMessages.json](file:///c:/AT/backend/services/chatbot/responses/resolution/explorerMessages.json#L16) | DETECTE |
| R4 | Préfixes combinatoires artificiels (`"Bonne nouvelle :"`, `"Haw:"`, `"هاك:"`) | [llmVariantGenerator.service.js](file:///c:/AT/backend/services/chatbot/responses/dynamicPool/llmVariantGenerator.service.js#L8-L13) | DETECTE |
| R5 | Pas de RAG génératif grounded ni de garde-fou prix/noms (`hallucinationGuard` ne vérifie que les téléphones) | [hallucinationGuard.service.js](file:///c:/AT/backend/services/chatbot/guards/hallucinationGuard.service.js#L9-L31) | DETECTE |

### Baseline automatisée vérifiée
- `node services/chatbot/benchmarks/runAllBenchmarks.js` : `267/267` (`100%`), `ArchitectureGuard` durci `1/1`.
- `node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js` : `19/19` (`100%`).
- `cd c:\AT\activitytn; npx tsc --noEmit` : exit code `0`.
- `cd c:\AT\landing; npx vite build` : exit code `0`.

---

## 2. Grille de Validation par Lot

### Lot 1 — Qualité des Pools, Pluriels ICU & Zéro Biais Sfax
- [ ] **1.1** `interpolate` sur `fr/recommendations.Pool.json` produit `"1 lieu"` pour `count: 1` et `"3 lieux"` pour `count: 3` (zéro occurrence de `lieu(x)`, `suggestion(s)`, `option(s)`).
- [ ] **1.2** `interpolate` sur `ar/responses.Pool.json` produit le singulier (`مكان واحد`), le duel (`مكانين`) pour `count: 2` et le pluriel (`3 أماكن`) pour `count: 3..10`.
- [ ] **1.3** `explorerMessages.json` ne contient plus aucune occurrence hardcodée de `"Sfax"` ou `"صفاقس"` ; `zoneAlternative` et `otherZonePrompt` interpolent `{city}` dynamiquement (testé avec `"Tunis"` et `"Sousse"`).
- [ ] **1.4** `explorerMessages.json` (`derja`) ne contient plus de mélange d'écriture arabe + latin dans la même phrase.
- [ ] **1.5** `responseComposer.service.js` expose `metadata.introText` sans la liste numérotée `1. Nom — Ville` tout en préservant `message.text` pour la rétrocompatibilité.
- [ ] **1.6** `llmVariantGenerator.service.js` ne produit plus de préfixe artificiel redondant (`"Haw: Houwa..."`).

**Commandes de preuve Lot 1** :
```powershell
# 1. Zéro occurrence de "lieu(x)" ou "Sfax" hardcodé dans explorerMessages.json
Select-String -Path c:\AT\backend\services\chatbot\responses\catalog\fr\recommendations.Pool.json -Pattern "lieu\(x\)|suggestion\(s\)|option\(s\)"
Select-String -Path c:\AT\backend\services\chatbot\responses\resolution\explorerMessages.json -Pattern "Sfax|صفاقس"

# 2. Tests unitaires Réponses + Benchmarks complets
cd c:\AT\backend; node --test tests/chat-responses-and-rag.test.js
cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js
```
**Preuve enregistrée** : Scans `fr_non_icu=0`, `explorer_sfax_hardcoded=0` ; tests `Lot 1 - Pluriels ICU FR et AR + suppression Sfax hardcode`, `Lot 1 - responseComposer separe introText sans liste numerotee`, `Lot 1 - llmVariantGenerator evite les prefixes redondants` validés (`24/24 pass, 0 fail`), `runAllBenchmarks.js` `267/267 (100%)`.

---

### Lot 2 — RAG Hybride Sélectif, `ragGroundingGuard` & `ASK_REVIEWS_SUMMARY`
- [ ] **2.1** `ArchitectureGuard` durci (`node services/chatbot/benchmarks/architectureCheck.js`) reste `1/1 (100%, failures: [])` après ajout de `responses/rag/chatRagResponseGenerator.service.js`, `guards/ragGroundingGuard.service.js` et `capabilities/establishmentInfo/reviewRepository.mongo.js`.
- [ ] **2.2** Les intents templates (`GREETING`, `THANKS`, `DETAIL_HOURS`, `DETAIL_CONTACT`, `chatSafety`) ne déclenchent **jamais** le générateur RAG (`0` appel LLM).
- [ ] **2.3** Les 6 cas RAG (`COMPARE_ACTIVITIES`, `ASK_REVIEWS_SUMMARY`, question libre sur fiche, `DISCOVER_RELAXED`, `PLAN_MULTI_STEP_OUTING`, `UNKNOWN` avec résultats proches) appellent `generateGroundedResponse` avec un `groundingBundle` strict et utilisent le cache TTL 10 min sur requête identique.
- [ ] **2.4** `ragGroundingGuard` rejette toute réponse contenant :
  - un emoji,
  - un numéro de téléphone absent de `groundingBundle.activities`,
  - un prix (`XX DT`) absent de `groundingBundle`,
  - une longueur > 450 caractères.
- [ ] **2.5** Sur timeout (> 1 800 ms), erreur HTTP ou rejet du `ragGroundingGuard`, la réponse bascule instantanément et sans erreur sur `resolveResponse` (zéro crash, zéro texte vide).

**Commandes de preuve Lot 2** :
```powershell
# 1. ArchitectureGuard durci
cd c:\AT\backend; node services/chatbot/benchmarks/architectureCheck.js

# 2. Tests unitaires RAG & GroundingGuard (avec mock fetchImpl + timeout + hallucination prix/tél)
cd c:\AT\backend; node --test tests/chat-responses-and-rag.test.js

# 3. Suite complète benchmarks + tests backend
cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js
cd c:\AT\backend; node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js tests/chat-responses-and-rag.test.js
```
**Preuve enregistrée** : `ArchitectureGuard` durci `1/1 (100%, failures: [])`, `Lot 2 - RAG selectif` & `Lot 2 - ragGroundingGuard` validés (`24/24 pass, 0 fail`), `runAllBenchmarks.js` `267/267 (100%, 3160.6 ms)`.

---

### Lot 3 — Clients Mobile/Web (`metadata.introText`) & Persistance Variantes
- [ ] **3.1** `ChatbotMessageBubble.tsx` (Mobile) et `ChatConversation.tsx` (Web) consomment `metadata.introText` lorsque des cartes sont présentes.
- [ ] **3.2** `npx tsc --noEmit` (`c:\AT\activitytn`) = exit `0`.
- [ ] **3.3** `npx vite build` (`c:\AT\landing`) = exit `0`.

---

## 3. Tableau Récapitulatif Pré-Release

| Lot | ArchitectureGuard | Benchmarks | Tests Unitaires | Typecheck Mobile | Build Web | Statut |
|---|---|---|---|---|---|---|
| Baseline (2026-12-07) | `1/1` (`failures: []`) | `267/267` | `19/19` | Exit `0` | Exit `0` | BASELINE |
| Lot 1 (Pools, ICU, Zéro Sfax) | `1/1` (`failures: []`) | `267/267` | `24/24` | — | — | VALIDE |
| Lot 2 (RAG Hybride + Guard + Reviews) | `1/1` (`failures: []`) | `267/267` | `24/24` | — | — | VALIDE |
| Lot 3 (Clients `introText` + Persistance) | `1/1` (`failures: []`) | `267/267` | `24/24` | Exit `0` | Exit `0` (`1.11s`) | VALIDE |
