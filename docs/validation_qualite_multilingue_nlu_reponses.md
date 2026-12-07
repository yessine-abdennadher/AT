# Plan de Validation & Preuves — Qualité Multilingue NLU & Réponses

> **Plan associé** : [plan_qualite_multilingue_nlu_reponses.md](file:///c:/AT/docs/plan_qualite_multilingue_nlu_reponses.md)
> **Date** : 2026-12-07

---

## 1. Critères de Validation par Lot

### Lot 1 (P0) — Normalisation, Langue & Pools
- [ ] **P0.1** `detectLanguage("wine bar in Tunis")` retourne `"en"` (plus de faux positif `derja`).
- [ ] **P0.2** `detectLanguage("Je veux une 9ahwa calme à Sfax")` retourne `"fr"` (code-switching arbitré par score) tout en reconnaissant la catégorie `cafe`.
- [ ] **P0.3** `normalizeChatText("نحب قهوة ما يغلاش")` active `tunisianAradarjaDictionary.json` (détection `isAradarja === true` et contraintes `category: "cafe"`, `budgetLevel: "low"`).
- [ ] **P0.4** Parité 31/31 clés (incluant `PARTNER_HELP`, `PARTNER_HOURS_HELP`, `PARTNER_PROMOTION_HELP` et `OUT_OF_SCOPE`) entre FR, EN, AR, DERJA, et `>= 3` variantes par clé en EN, zéro emoji.
- [ ] **P0.5** Corrections linguistiques vérifiées : zéro `"Bessaha!"`, `"Nejjem tdhkorli"`, `"Resto dwefi"`, `"يعطيك الصحة!"`, `"نجم تذكرلي"`, `"{count} place(s)"`.
- [ ] **P0.6** `handleCompare` et `ASK_AMENITIES` répondent en `derja` (et non en FR) quand `lang === "derja"`.

### Lot 2 (P1) — Classifieurs & Anglais
- [ ] **P1.1** `classifyTimeUrgency` reconnaît AR (`توا`, `الليلة`, `السبت`, `غدوة`), Derja (`el lila`, `ghodwa`, `mahloul`) et EN (`open now`, `this evening`, `saturday`).
- [ ] **P1.2** `chatDialogueActClassifier` reconnaît AR/Derja/EN sur `COMPARE_ACTIVITIES`, `ASK_AMENITIES`, `APP_HELP`, `AFFIRMATIONS`, `REFUSALS`, `RESET_WORDS`.
- [ ] **P1.3** `chatActivityCategoryClassifier` reconnaît AR (`سبا`, `حمام`, `مساج`, `متحف`, `مقلوب`, `شاباتي`, `سهرة`).
- [ ] **P1.4** `semanticIntentCorpus.json` contient `>= 65` phrases anglaises et `semanticCategoryCorpus.json` couvre `fun`, `bien-etre`, `culture` en anglais.

### Lot 3 (P2) — RTL par Message & Non-Régression
- [ ] **P2.1** `ChatbotMessageBubble.tsx` (Mobile) et `ChatConversation.tsx` (Web) alignent en RTL tout message contenant `/[\u0600-\u06FF]/` même en interface FR/EN.
- [ ] **P2.2** `runAllBenchmarks.js` = `267/267` (`100%`), `ArchitectureGuard` durci = `1/1`.
- [ ] **P2.3** `node --test` (incluant `tests/chat-multilingual-quality.test.js`) = `100% pass, 0 fail`.
- [ ] **P2.4** `npx tsc --noEmit` (Mobile) = exit `0` et `npx vite build` (Web) = exit `0`.

---

## 2. Commandes de Preuve

```powershell
# 1. Tests multilingues dédiés + suite complète Backend
cd c:\AT\backend; node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js tests/chat-responses-and-rag.test.js tests/chat-domain-scope.test.js tests/chat-multilingual-quality.test.js

# 2. Benchmarks complets + ArchitectureGuard durci
cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js

# 3. Typecheck Mobile + Build Web
cd c:\AT\activitytn; npx tsc --noEmit
cd c:\AT\landing; npx vite build
```

---

## 3. Tableau de Suivi

| Lot | Benchmarks | Tests Unitaires | Typecheck Mobile | Build Web | Statut |
|---|---|---|---|---|---|
| Lot 1 (P0 — Normalisation, Langue, Pools) | `267/267` (`100%`, Guard `1/1`) | `32/32 pass, 0 fail` | — | — | VALIDE |
| Lot 2 (P1 — Classifieurs & Corpus EN) | `267/267` (`100%`) | `32/32 pass, 0 fail` | — | — | VALIDE |
| Lot 3 (P2 — RTL Mobile/Web & Suite complète) | `267/267` (`100%`) | `32/32 pass, 0 fail` | Exit `0` | Exit `0` (`859ms`) | VALIDE |
