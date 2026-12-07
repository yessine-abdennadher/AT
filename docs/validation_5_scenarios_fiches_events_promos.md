# Plan de Validation & Preuves — 5 Scénarios Clés (Avis, Menu, Événements, Promotions)

> **Plan associé** : [plan_5_scenarios_fiches_events_promos.md](file:///c:/AT/docs/plan_5_scenarios_fiches_events_promos.md)
> **Date** : 2026-12-07

---

## 1. Critères de Validation des 5 Scénarios

### Scénario 1 — « Donne ton avis sur le restaurant [X] »
- [ ] **S1.1** `"Donne ton avis sur Dar El Jeld"` / `"Chrayek fi Dar El Jeld ?"` route vers `ASK_REVIEWS_SUMMARY` via `DETAIL_KEYWORDS`.
- [ ] **S1.2** Même dès le 1er message (`state.lastResults` vide), `findByName()` trouve `"Dar El Jeld"` en base sans retourner `NO_FOCUS`.
- [ ] **S1.3** La réponse combine note + nombre d'avis + synthèse/extraits + attributs vérifiés + **`metadata.cards.length === 1`**, avec support explicite `lang === "derja"`.

### Scénario 2 — « Donne le menu de ce restaurant / [X] »
- [ ] **S2.1** `"Donne le menu de Dar El Jeld"` résout le lieu par `findByName()` sans retomber sur une recherche générique.
- [ ] **S2.2** `handleDetail` retourne **`metadata.cards.length === 1`** (Card affichée pour Menu, Horaires, Adresse, Contact, Équipements).
- [ ] **S2.3** `formatActivityCard()` expose `hasMenu`, `menuPdfUrl` et `topMenuItems`.

### Scénario 3 — « Donne les avis des users de ce café [X] »
- [ ] **S3.1** `reviewRepository.mongo.js` filtre strictement `status: "approved"` (zéro avis `pending` ou `rejected` exposé).
- [ ] **S3.2** Fallback sans LLM affiche la note + jusqu'à 2 extraits courts d'avis approuvés.
- [ ] **S3.3** Cas `0` avis renvoie un message propre (jamais `"noté — sur 0 avis"`) + la Card du lieu.

### Scénario 4 — « Il y a un événement aujourd'hui ? »
- [ ] **S4.1** `extractOutingConstraints("Il y a un événement aujourd'hui ?")` extrait `hasEvent: true` et `eventDateScope: "today"`.
- [ ] **S4.2** `buildActivityQuery` filtre sur les bornes du jour en `Africa/Tunis` (`startDate` / `endDate`).
- [ ] **S4.3** `formatActivityCard` exclut les événements `isArchived: true` ou `endDate < now` et trie chronologiquement.
- [ ] **S4.4** `DISCOVER_EVENT` et `DISCOVER_EVENT_TODAY` existent dans les 4 langues (3 variantes chacun, zéro emoji), et si 0 événement aujourd'hui, fallback automatique vers les prochains événements à venir.

### Scénario 5 — « Il y a des promotions ? »
- [ ] **S5.1** `formatActivityCard` n'émet `promotion` que si `isPromo && !isExpired && (!validUntilDate || validUntilDate >= now)`, et expose `promoPrice`, `originalPrice`, `validUntil`.
- [ ] **S5.2** Sans ville ni GPS, `"Il y a des promotions ?"` ne force pas silencieusement `city: "Sfax"`.

---

## 2. Commandes de Preuve

```powershell
# 1. Tests dédiés aux 5 scénarios + suite complète Backend
cd c:\AT\backend; node --test tests/chat-five-scenarios.test.js tests/chat-contract.test.js tests/chat-query-geo-time.test.js tests/chat-security.test.js tests/chat-multilingual.test.js tests/chat-resilience.test.js

# 2. Benchmarks complets + ArchitectureGuard durci (exigence : 267/267, 1/1)
cd c:\AT\backend; node services/chatbot/benchmarks/runAllBenchmarks.js

# 3. Mobile & Web
cd c:\AT\activitytn; npx tsc --noEmit
cd c:\AT\landing; npx vite build
```

---

## 3. Tableau de Suivi

| Vérification | Attendu | Résultat observé | Statut |
|---|---|---|---|
| `tests/chat-five-scenarios.test.js` | 100 % pass, 0 fail | `4/4` tests passés (S1&S3, S2, S4, S5), `0` échec | PASS |
| `ArchitectureGuard` durci | `1/1` (`failures: []`) | `1/1` (`100%`, `25.85 ms`, statut `OK`) | PASS |
| `runAllBenchmarks.js` | `267/267` (`100%`) | `267/267` (`100%`, `3659 ms`, 10 couches `OK`) | PASS |
| Suite complète Backend + Mobile + Web | 100 % pass, exit `0` | Backend: `107/107` (20 fichiers, `5097 ms`, exit `0`) · Mobile: `3/3` (`281.9 ms`) + `tsc --noEmit` exit `0` · Web: `8/8` (`176.1 ms`) + `vite build` (`906 ms`, exit `0`) | PASS |
