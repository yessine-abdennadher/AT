# Architecture du Sous-Système d'Aide, Navigation & Sécurité (`capabilities/appHelp/` & `safety/`)

## 1. Rôle & Objectif Métier

Le sous-système **App Help** (`capabilities/appHelp/`) sert de guide interactif in-app au sein de KharjaBot. Il permet aux utilisateurs (Explorateurs) d'interroger l'assistant sur le fonctionnement de l'application **Tfarhida** et la navigation vers les écrans clés avec déclenchement direct de **Deep-Links mobiles**. Note : dans `chatMainGateway.service.js`, les intentions `PARTNER_*` sont actuellement redirigées vers `HELP_GENERAL` (scope explorateur unifié).

En complément, l'enclave **Safety** (`capabilities/safety/`) et les **Guards** (`guards/`) garantissent la modération souveraine et l'étanchéité entre les rôles Explorateur et Partenaire.

---

## 2. Arborescence Cible du Sous-Système App Help, Safety & Guards

```text
services/chatbot/
│
├── capabilities/
│   ├── appHelp/                                           <-- GUIDE DE NAVIGATION IN-APP & ASSISTANCE PARTENAIRE
│   │   ├── catalogs/
│   │   │   ├── explorerHelpTopics.json                    (9 rubriques Explorateur : recherche, carte, favoris, filtres, profil, notifications, avis, fidélité QR, paramètres)
│   │   │   ├── partnerHelpTopics.json                     (Rubriques Partenaire : ajout activité, horaires, promos, statistiques)
│   │   │   └── deepLinkActions.contract.json              (Contrat des actions Deep-Link React Native & Web)
│   │   └── appNavigationGuide.service.js                  (Résolution de la rubrique, matchHelpTopicFromText et validation contrat)
│   │
│   ├── establishmentInfo/                                 <-- DÉTAILS & AVIS D'ÉTABLISSEMENT CERTIFIÉS
│   │   ├── activityDetailResponder.service.js             (Extraction certifiée : horaires, menu, prix, adresse, WhatsApp, Instagram, Facebook)
│   │   └── reviewRepository.mongo.js                      (Lecture stricte des avis approuvés status: "approved")
│   │
│   └── safety/                                            <-- ENCLAVE DE SÉCURITÉ & MODÉRATION (0 LLM)
│       ├── core/                                          (safetyConstants.js, safetyContracts.js, safetyPipeline.js)
│       ├── policies/                                      (inappropriateContent.policy.js, emergencyNumbers.policy.js, offTopicBoundary.policy.js)
│       ├── decision/                                      (safetyPriorityResolver.js, safetyDecision.service.js)
│       ├── responses/                                     (safetyResponseBuilder.js, emergencyCatalog.loader.js)
│       └── chatSafety.service.js                          (Façade d'évaluation de sécurité du tour)
│
└── guards/                                                <-- GARDE-FOUS DE SORTIE POST-GÉNÉRATION
    ├── outputGuard.service.js                             (Garde-fou ultime : anti-fuite PII, validation liens & contrat)
    ├── privacyLeakGuard.service.js                        (Détection Regex PII : tokens JWT, emails privés, clés API)
    ├── roleIsolationGuard.service.js                      (Étanchéité stricte Explorateur vs Données internes Partenaire/Admin)
    └── hallucinationGuard.service.js                      (Vérification que chaque établissement cité provient du grounding MongoDB)
```

---

## 3. Flux d'Exécution d'une Demande d'Aide In-App

```mermaid
flowchart TD
    Query["Demande d'aide utilisateur\n('comment ajouter aux favoris ?', 'comment ouvrir la carte ?')"] --> FastOrRule["understanding/fastPath/\n(Intent: HELP_GENERAL / PARTNER_*)"]
    
    FastOrRule --> HelpService["capabilities/appHelp/appNavigationGuide.service.js"]
    
    subgraph HelpCatalogue ["Référentiel des Rubriques & Deep-Links"]
        UserTopics["Rubriques Explorateurs\n(discover, map, favorites, plan)"]
        PartnerTopics["Rubriques Partenaires\n(partner_space, menu, hours, promotion)"]
        DeepLinks["Actions Deep-Links In-App\n(OPEN_TAB, OPEN_MAP, OPEN_PARTNER_DASHBOARD)"]
    end
    
    HelpService --> HelpCatalogue
    HelpCatalogue --> Composer["responses/composition/responseComposer.service.js"]
    Composer --> RoleGuard["guards/roleIsolationGuard.service.js\n(Vérifie droits Partenaire si rubrique pro)"]
    RoleGuard --> Output["Réponse Chatbot + Boutons Deep-Link Cliquables"]
```

---

## 4. Taxonomie des Rubriques & Contrat Deep-Link

### A. Profil Utilisateur / Explorateur (`explorerHelpTopics.json`)
- `search` : Filtrer par ville, quartier, catégorie ou budget.
- `interactive_map` : Ouvrir la carte interactive autour de sa position GPS.
- `favorites` : Sauvegarder ses adresses préférées dans l'onglet Favoris.
- `filters` : Affiner par ambiance, équipements ou horaires.
- `profile` : Gérer le profil et la ville favorite.
- `notifications_alerts` : Consulter les alertes et activer les notifications promos (`OPEN_TAB` `notifications`).
- `reviews_moderation` : Laisser un avis et comprendre la validation par modération avant publication.
- `loyalty_how_to` : Valider un tampon VIP via QR code ou code à 6 caractères chez le partenaire.
- `account_settings` : Changer la langue (`FR`/`EN`/`AR`), le thème sombre/clair ou devenir partenaire (`OPEN_TAB` `profile`).

### B. Profil Établissement / Partenaire (`partnerHelpTopics.json`)
- `create_activity`, `manage_hours`, `promotions`, `analytics` (redirection vers l'espace partenaire).

### C. Contrat JSON d'Action Deep-Link Mobile (`deepLinkActions.contract.json`)
Actions supportées et validées par `validateDeepLinkAction` :
- Navigation : `OPEN_TAB` (`explore`, `map`, `favorites`, `profile`, `partner`, `notifications`), `OPEN_INTERACTIVE_MAP` (`city`, `category`), `OPEN_ACTIVITY_DETAIL` (`activityId`), `OPEN_PARTNER_DASHBOARD`, `OPEN_FILTERS_MODAL`, `OPEN_RECOMMENDATION_FLOW`, `OPEN_AUTH`.
- Contacts directs : `CALL_PHONE` (`phone`), `OPEN_WHATSAPP`, `OPEN_MAPS`, `OPEN_URL` (`url`).
