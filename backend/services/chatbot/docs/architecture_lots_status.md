# Suivi d'État & Validation des Lots — Chatbot (Tfarhida AI / KharjaBot)

Ce fichier suit l'avancement et la validation de chaque lot défini dans [architecture_action_plan.md](file:///c:/AT/backend/services/chatbot/docs/architecture_action_plan.md) ainsi que des lots d'alignement Mobile, Scénarios Clés et Couche Mémoire.

> **Dernière mise à jour :** 2026-12-07 — Tous les lots d'architecture, 5 scénarios prioritaires, alignement Mobile ↔ Chatbot et durcissement Mémoire (M1–M3) sont implémentés et vérifiés.

---

## Tableau de Bord Global

| Phase / Chantier | Lot | Titre | État | Validation | Preuve |
|---|---|---|---|---|---|
| **Phase 1 (P0)** | **Lot 1.1** | Moteur de Recommandation MongoDB & Alignement `Activity.js` | `Implémenté` | `Validé` | `runAllBenchmarks.js` 281/281 (100%) |
| **Phase 1 (P0)** | **Lot 1.2** | Bugs Critiques NLU, Arbitre & Classifieur LLM | `Implémenté` | `Validé` | `runAllBenchmarks.js` 281/281 (100%) |
| **Phase 2 (P0/P1)** | **Lot 2.1** | Persistance `ChatSession`, Sécurité HTTP & Retrait Fuites | `Implémenté` | `Validé` | `chat-session.test.js`, `chat-controller.test.js`, `chat-security.test.js` |
| **Phase 2 (P0/P1)** | **Lot 2.2** | Contrat Backend ↔ Mobile (`planSteps`, `actionButtons`, GPS, UI) | `Implémenté` | `Validé` | `chat-contract.test.js` + `npx tsc --noEmit` (0 erreur) |
| **Phase 3 (P1)** | **Lot 3.1–3.3** | Mémoire, Planification DAG, Guards & Taxonomie | `Implémenté` | `Validé` | `runAllBenchmarks.js` 281/281 (100%) |
| **Phase 4 (P2/Prod)** | **Lot 4.1** | Geo National, Ordinaux & Télémétrie | `Implémenté` | `Validé` | `chat-query-geo-time.test.js` + `chat-production-readiness.test.js` |
| **Scénarios Clés** | **S1–S5** | Avis, Menus, Modération `approved`, Events `today` (`Africa/Tunis`), Promos | `Implémenté` | `Validé` | `tests/chat-five-scenarios.test.js` (4/4) |
| **Alignement Mobile** | **Lots 1–4** | Fallback `getActivityById`, Cards enrichies, Offline, Partage plan, `durationMinutes`, `hot`, `creative↔culture`, STEG live, `SURPRISE_ME`, `OPEN_AUTH`, Contacts, `appHelp` | `Implémenté` | `Validé` | `tests/chat-mobile-alignment.test.js` (6/6) + `activitytn` 4/4 + `tsc` 0 |
| **Couche Mémoire & Contrats** | **Lots M1–M3, C1–C3** | `chatConstraintMerger`, Topic Shift, FSM, `SURPRISE_ME` contract, suppression `budgetMax`, purge `pendingQuestion` | `Implémenté` | `Validé` | `tests/chat-memory-layer.test.js` (6/6) + Couche 4 (16/16) |

---

## Détail des Vérifications Exécutées (Dernière Passe)

1. **Benchmark global Chatbot** (`node services/chatbot/benchmarks/runAllBenchmarks.js` dans `c:\AT\backend`) :
   - **281/281 tests validés (100%)** en `3322.2 ms` :
     - `ArchitectureGuard` : `1/1` (`100%`, `24.34 ms`)
     - `Couche 0 - Normalisation & Arabizi` : `8/8` (`100%`)
     - `Couche 1 - FastPath` : `17/17` (`100%`)
     - `Couche 2 - Classification & Contraintes` : `4/4` (`100%`)
     - `Couche 3 - Recherche Sémantique MiniLM` : `6/6` (`100%`)
     - `Couche 4 - Mémoire & Deep Merge Multi-Tours` : `16/16` (`100%`, `1.31 ms`)
     - `Couche 5b - Planification DAG` : `8/8` (`100%`)
     - `Couche 5 - Réponses Multi-Variantes` : `8/8` (`100%`)
     - `Couche 6 - App Help & Sécurité` : `9/9` (`100%`)
     - `Couche 7 - Cahier Complet (15 Tableaux + Aradarja + 24 Scénarios + Tests #11-60)` : `204/204` (`100%`)
2. **Suite Chatbot Backend (22 fichiers `node --test`)** :
   - **`119/119` tests passés, `0` échec** en `5450 ms` (exit `0`).
3. **Client Mobile (`c:\AT\activitytn`)** :
   - Tests unitaires chatbot (`apiConfig.test.mjs`, `storage.test.mjs`, `chatbotService.test.mjs`, `outingPlanShare.test.mjs`) : **`4/4` passés**.
   - TypeScript (`npx tsc --noEmit`) : **`0` erreur** (exit `0`).
4. **Client Web (`c:\AT\landing`)** :
   - Tests unitaires (`ChatConversation.test.mjs`, `adminAccess.test.mjs`, `adminMfa.test.mjs`) : **`8/8` passés**.
   - Build production (`npx vite build`) : **réussi** (exit `0`).
