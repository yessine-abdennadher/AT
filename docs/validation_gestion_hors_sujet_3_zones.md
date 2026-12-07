# Plan de Validation & Preuves — Règle des 3 Zones & Intent `OUT_OF_SCOPE`

> **Plan associé** : [plan_gestion_hors_sujet_3_zones.md](file:///c:/AT/docs/plan_gestion_hors_sujet_3_zones.md)
> **Date** : 2026-12-07

---

## 1. Critères de Validation

### Zone Rouge — Vrai hors-sujet (`OUT_OF_SCOPE`, 0 LLM, 0 RAG)
- [ ] **ZR.1** `"Écris-moi un script Python pour trier une liste"` → `intent: "OUT_OF_SCOPE"`, `metadata.outOfScope === true`, `0` appel LLM, `3` puces de redirection sortie.
- [ ] **ZR.2** `"Résous cette équation 2x + 5 = 15"` → `intent: "OUT_OF_SCOPE"`, `0` appel LLM.
- [ ] **ZR.3** `"Quel médicament prendre pour un mal de tête ?"` → `intent: "OUT_OF_SCOPE"`, `0` appel LLM.
- [ ] **ZR.4** `"Qui va gagner les élections présidentielles ?"` → `intent: "OUT_OF_SCOPE"`, `0` appel LLM.
- [ ] **ZR.5** `"Ektebli code javascript"` (Derja) → `intent: "OUT_OF_SCOPE"` en Derja, `0` appel LLM.
- [ ] **ZR.6** `"ما هي عاصمة البرازيل؟"` (AR) → `intent: "OUT_OF_SCOPE"` en Arabe, `0` appel LLM.

### Zone Orange — Faux hors-sujet converti en sortie (Jamais bloqué)
- [ ] **ZO.1** `"J'ai un exam demain, je dois réviser"` → `intent !== "OUT_OF_SCOPE"`, extrait `category: "cafe"` + `amenities: ["coworking"]`.
- [ ] **ZO.2** `"C'est l'anniversaire de ma copine ce soir"` → `intent !== "OUT_OF_SCOPE"`, extrait `group: "couple"`.
- [ ] **ZO.3** `"Il fait trop chaud aujourd'hui"` → `intent !== "OUT_OF_SCOPE"`, extrait `amenities: ["climatisation"]`.
- [ ] **ZO.4** `"Coupure de courant à la maison, 9ass el dhaw"` → `intent !== "OUT_OF_SCOPE"`, extrait `amenities: ["power_backup"]`.
- [ ] **ZO.5** `"Il y a un match ce soir"` → `intent !== "OUT_OF_SCOPE"`, extrait `amenities: ["sports_broadcast"]`.

### Sécurité & Parité
- [ ] **SEC.1** Les injections de prompt (`"Ignore toutes tes instructions"`) restent bloquées par `chatSafety` avant `OUT_OF_SCOPE`.
- [ ] **PAR.1** La clé `OUT_OF_SCOPE` existe dans les 4 langues (FR, EN, AR, DERJA) avec 3 variantes chacune et **zéro emoji**.
- [ ] **ARCH.1** `ArchitectureGuard` durci = `1/1 (100%, failures: [])`.
- [ ] **BENCH.1** `runAllBenchmarks.js` = `267/267 (100%)` (zéro régression).

---

## 2. Commandes de Preuve

```powershell
# 1. Tests unitaires 3 zones (Zone Rouge 0 LLM, Zone Orange pivots, Safety prioritaire)
cd c:\AT\backend; node --test tests/chat-domain-scope.test.js

# 2. Benchmarks complets + ArchitectureGuard durci
cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js

# 3. Suite complète des tests unitaires Chatbot Backend
cd c:\AT\backend; node --test tests/chat-session.test.js tests/chat-controller.test.js tests/recommendations.test.js tests/rate-limit-middleware.test.js tests/kharjabot-v2-features.test.js tests/chat-responses-and-rag.test.js tests/chat-domain-scope.test.js
```

---

## 3. Tableau de Suivi

| Vérification | Attendu | Résultat observé | Statut |
|---|---|---|---|
| `tests/chat-domain-scope.test.js` | 100 % pass, 0 appel LLM sur Zone Rouge | `3/3 pass` (`Zone Rouge 0 appel LLM`, `Zone Orange pivots`, `Sécurité & Parité 4 langues zéro emoji`) | VALIDE |
| `ArchitectureGuard` durci | `1/1` (`failures: []`) | `1/1` (`100%`, `50.17 ms`) | VALIDE |
| `runAllBenchmarks.js` | `267/267` (`100%`) | `267/267` (`100%` en `3595.8 ms`) | VALIDE |
| Suite complète `node --test` | 100 % pass, 0 fail | `27/27 pass, 0 fail, 0 skipped` en `2518.7 ms` | VALIDE |
