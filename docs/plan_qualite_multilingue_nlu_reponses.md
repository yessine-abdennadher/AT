# Plan d'Implémentation — Qualité Multilingue NLU & Réponses (FR / EN / AR-MSA + Aradarja / Derja)

> **Date** : 2026-12-07
> **Portée** : `c:\AT\backend\services\chatbot\` (`understanding/`, `responses/`, `conversations/`), Mobile (`c:\AT\activitytn`), Web (`c:\AT\landing`)
> **Objectif** : Porter la compréhension NLU et la qualité des réponses au niveau de référence sur les 4 langues (FR, EN, AR, Derja), activer réellement `tunisianAradarjaDictionary.json`, éliminer les faux positifs de détection de langue (`wine`, code-switching FR+Derja), combler les trous des classifieurs multilingues, compléter les pools de réponses (parité `PARTNER_*`, 3 variantes EN partout, corrections linguistiques AR/Derja) et activer le RTL par message sur Mobile et Web.

---

## Vue d'ensemble des 3 Priorités

| Priorité | Lots | Impact principal |
|---|---|---|
| **P0** | Lot 1 : Normalisation & Langue (`chatTextNormalizer.service.js`) + Fuites de langue + Corrections AR/Derja/EN | Activation Aradarja, fin du faux positif `wine`, zéro fuite FR en Derja, zéro faute AR/Derja, parité `PARTNER_*` |
| **P1** | Lot 2 : Classifieurs multilingues (`TimeUrgency`, `DialogueAct`, `Category`, `VibeAndAudience`) + Corpus sémantique EN + 3 variantes EN | Saut majeur de précision EN / AR / Derja hors FastPath |
| **P2** | Lot 3 : RTL par message (Mobile + Web) + Benchmarks équilibrés par langue | Bulles arabes alignées à droite même en interface FR/EN + garde-fou anti-régression par langue |

---

## Priorité P0 — Lot 1 : Normalisation, Détection de Langue & Pools Critiques

### 1.1 Activer `tunisianAradarjaDictionary.json` dans `normalizeChatText()`
- **Fichier** : [chatTextNormalizer.service.js](file:///c:/AT/backend/services/chatbot/understanding/normalization/chatTextNormalizer.service.js)
- **Problème vérifié** : `catalogs.aradarja` (108 tokens + 25 phrases) n'est utilisé que pour calculer `isAradarja` sans jamais transformer le texte.
- **Correction** :
  - Conserver `rawNormalizedArabic = text` (pour les règles/FastPath en écriture arabe), et produire également une forme enrichie / canonisée `aradarjaCanonicalText` (ou appliquer les remplacements `catalogs.aradarja.phrases` puis `catalogs.aradarja.tokens` sur une copie normalisée utilisée par les classifieurs/contraintes, tout en préservant les hits exacts FastPath arabe).
  - **Garde anti-régression** : ne pas détruire les phrases exactes arabes attendues par la Couche 0 et la Couche 7 (`267/267`). Conserver `originalText` + `arabicNormalizedText` pour FastPath, et exposer les équivalents canoniques pour les classifieurs et contraintes.

### 1.2 Corriger `detectLanguage()` & la correction floue Levenshtein
- **Fichier** : [chatTextNormalizer.service.js](file:///c:/AT/backend/services/chatbot/understanding/normalization/chatTextNormalizer.service.js#L5-L25)
- **Corrections** :
  1. Retirer `wine` de `ARABIZI_TOKEN_REGEX` (remplacer `win|wine` par `win` uniquement, pour que `"wine bar in Tunis"` soit détecté `en` et non `derja`).
  2. **Arbitrage par score sur le code-switching** : compter les marqueurs Derja (`ARABIZI_TOKEN_REGEX` global), les marqueurs FR (`je|tu|il|elle|on|nous|vous|un|une|des|les|dans|avec|pour|bonjour|salut|quel|quelle|est-ce|où|mais|pas|plus|moins|très|trop`) et les marqueurs EN (`ENGLISH_HINT_REGEX` global).
     - Si le texte contient des chiffres Arabizi typiques (`[a-z]+[235789]|[235789][a-z]+`) ET moins de 3 marqueurs FR → `derja`.
     - Si un texte est majoritairement FR (ex. `"Je veux une 9ahwa calme à Sfax"` : 4 marqueurs FR vs 1 mot Arabizi) → `fr` (tout en normalisant `9ahwa` → `cafe` !).
  3. **Restreindre Levenshtein sur `catalogs.fr.whitelist`** : n'appliquer la correction floue française que lorsque `detectedLanguage === "fr"` (éviter de corrompre des mots anglais proches d'un mot français).

### 1.3 Supprimer les fuites de langue FR & compléter les clés `PARTNER_*`
- **Orchestrateur** ([chatExplorerOrchestrator.service.js](file:///c:/AT/backend/services/chatbot/conversations/explorer/chatExplorerOrchestrator.service.js)) :
  - Ajouter la branche explicite `else if (lang === "derja")` dans :
    - `isOtherZone` (suggestions zones),
    - `ASK_AMENITIES` (`"Ey, {name} fih : {amenities}."`),
    - `handleCompare` (`"Mo9arna sari3a bin ... : A7sen note : ... | Ar5as soum : ..."`),
    - `ASK_MENU_OR_PRICE` et `handleReviewsSummary`.
- **Parité 30/30 clés dans les 4 pools** :
  - Ajouter `PARTNER_HELP`, `PARTNER_HOURS_HELP`, `PARTNER_PROMOTION_HELP` (3 variantes chacune, zéro emoji) dans :
    - `responses/catalog/en/responses.Pool.json`,
    - `responses/catalog/ar/responses.Pool.json`,
    - `responses/catalog/derja/responses.Pool.json`.

### 1.4 Corriger les tournures AR, Derja, EN & `smartSuggestionsEngine` / `llmVariantGenerator`
- **`ar/responses.Pool.json`** :
  - `UNKNOWN` (`unk_ar_1`) : `"نجم تذكرلي"` → `"تنجم تذكرلي"`.
  - `THANKS` (`thanks_ar_1`) : `"يعطيك الصحة!"` → `"بلا مزية! أنا هنا كان تحب نحسن البحث."` (ou `"العفو!"`).
  - `DETAIL_HOURS` : remplacer `"{name} محلول من {hours}"` par `"أوقات عمل {name}: {hours}"`.
- **`derja/responses.Pool.json`** :
  - `THANKS` (`thanks_dj_1`) : `"Bessaha! Ena hna kan t7eb n7asen el be7th."` → `"Bla mziya! Ena hna ken t7eb nlawejlek 3la 7aja o5ra."`.
  - `UNKNOWN` (`unk_dj_1`) : `"Nejjem tdhkorli"` → `"Tnajjem t9olli"`.
  - `DISCOVER_SUCCESS` / `PLAN_SUCCESS` : utiliser des pluriels ICU (`{count, plural, one {blassa} other {# blayes}}`, `{count, plural, one {marhala} other {# mara7el}}`) et corriger `"tonseb"` → `"tneseb"`.
  - `DETAIL_HOURS` : `"{name} ma7loul men {hours}"` → `"Aw9at {name}: {hours}"`.
- **`en/responses.Pool.json`** :
  - Remplacer `{count} place(s)`, `{count} suggestion(s)`, `{count} option(s)` par des blocs ICU (`{count, plural, one {1 place} other {# places}}`, etc.).
- **`smartSuggestionsEngine.service.js`** :
  - Corriger `"Resto dwefi"` → `"Resto dafi"`.
- **`llmVariantGenerator.service.js`** :
  - Corriger `MORPH.derja.closers` : `"9olli kan t7eb tdha99a9."` → `"9olli ken t7eb tbadel 7aja."`, `"Nejjem n7asen el be7th kan t7eb."` → `"Ken t7eb nlawejlek 3la 7aja o5ra, 9olli."`.

---

## Priorité P1 — Lot 2 : Classifieurs Multilingues & Rééquilibrage Anglais

### 2.1 Compléter les 4 classifieurs multilingues
1. **`chatTimeUrgencyClassifier.service.js`** :
   - `now` : ajouter `open now`, `right now`, `mahloul`, `ma7loul`, `taw`, `توا`, `الآن`, `مفتوح`, `محلول`.
   - `tonight` : ajouter `this evening`, `el lila`, `lila`, `الليلة`, `هالسهرة`.
   - `weekend` : ajouter `saturday`, `sunday`, `el sbet`, `el ahad`, `السبت`, `الأحد`, `الويكاند`.
   - `tomorrow` : ajouter `ghodwa`, `غدوة`, `غدا`.
2. **`chatDialogueActClassifier.service.js`** :
   - `APP_HELP_KEYWORDS` : ajouter EN (`what is tfarhida`, `how does the app work`, `how to become a partner`, `is the app free`, `how to add favorites`), AR (`شنوة تفرحيدة`, `كيفاش نستعمل التطبيق`, `كيفاش نولي شريك`, `التطبيق مجاني`), Derja (`chnowa tfarhida`, `kifech nesta3mel l app`, `kifech nwalli partenaire`).
   - `COMPARE_ACTIVITIES` : ajouter EN (`compare these`, `which is cheaper`, `which is better`, `best rated`), AR (`قارن`, `شكون أرخص`, `شكون خير`), Derja (`chkoun ar5as`, `chkoun khir`, `9aren`).
   - `ASK_AMENITIES` : ajouter EN (`is there wifi`, `is there parking`, `air conditioned`, `power backup`), AR (`فيها واي فاي`, `فما باركينغ`, `فيها كليم`, `فما ضو`), Derja (`fiha wifi`, `fama parking`, `fiha clim`, `fiha dhaw`).
   - `AFFIRMATIONS` : ajouter EN (`yes`, `sure`, `okay`), AR (`نعم`, `إيه`, `باهي`, `موافق`), Derja (`ey`, `eyh`, `behi`, `bahi`, `tamam`, `mrigel`).
   - `REFUSALS` : ajouter EN (`no`, `nope`, `not really`), AR (`لا`, `موش لازم`), Derja (`le`, `la`, `la2`, `moch lazem`).
   - `RESET_WORDS` : ajouter EN (`start over`, `reset`, `new search`), AR (`ابدأ من جديد`, `عاود من الأول`, `بحث جديد`), Derja (`3awed`, `men jdid`, `be7th jdid`).
   - Retirer `قارن`, `فيها واي فاي`, `فما باركينغ`, `is there parking` de `DISCOVERY_HINTS` (s'ils y figurent) afin qu'ils routent vers leurs vrais intents `COMPARE_ACTIVITIES` / `ASK_AMENITIES`.
3. **`chatActivityCategoryClassifier.service.js`** :
   - Ajouter AR : `bien-etre` (`سبا`, `حمام`, `مساج`), `nightclub` (`سهرة`, `نادي ليلي`), `fast_food` tunisien (`برغر`, `تاكوس`, `ملوي`, `مقلوب`, `شاباتي`, `فريكاسي`), `culture` (`متحف`, `ثقافة`, `معرض`).
4. **`chatVibeAndAudienceClassifier.service.js`** :
   - Ajouter EN (`bored`, `cold`, `rain`, `study`, `girlfriend`, `boyfriend`, `party`).

### 2.2 Rééquilibrer l'anglais (Corpus sémantique & 3 variantes par clé)
- **`en/responses.Pool.json`** : porter **toutes** les clés (y compris `DETAIL_MENU`, `DETAIL_PRICE`, `DETAIL_LOCATION`, `DETAIL_CONTACT`, `PLAN_SUCCESS`, `HELP_GENERAL`, `GOODBYE`, `RESET_DONE`, `PARTNER_*`) à **3 variantes minimum** (zéro emoji).
- **`semanticIntentCorpus.json`** : enrichir les exemples anglais de `19` à **`>= 65` phrases** couvrant `HELP_GENERAL`, `THANKS`, `GOODBYE`, `REFINE_CRITERIA`, `PLAN_MULTI_STEP_OUTING`, `ASK_MENU_OR_PRICE`, `RESET_SEARCH`, `COMPARE_ACTIVITIES`, `ASK_AMENITIES`.
- **`semanticCategoryCorpus.json`** : ajouter des exemples anglais pour `fun`, `bien-etre`, `culture`.

---

## Priorité P2 — Lot 3 : RTL par Message (Mobile + Web) & Benchmarks Équilibrés par Langue

### 3.1 RTL dynamique par message (script arabe détecté)
- **Mobile** ([ChatbotMessageBubble.tsx](file:///c:/AT/activitytn/src/components/chatbot/ui/ChatbotMessageBubble.tsx)) :
  - Calculer `const isMessageRTL = isRTL || /[\u0600-\u06FF]/.test(displayText || '');` pour appliquer `textAlign: isMessageRTL ? 'right' : 'left'`, `writingDirection: isMessageRTL ? 'rtl' : 'ltr'` et la police arabe (`getAppFont('regular', false, isMessageRTL)`) même lorsque l'interface de l'app est en FR ou EN.
- **Web** ([ChatConversation.tsx](file:///c:/AT/landing/src/components/chat/ChatConversation.tsx)) :
  - Ajouter `dir={/[\u0600-\u06FF]/.test(renderedText) ? 'rtl' : 'ltr'}` sur chaque `<p className="chat-message ...">`.

### 3.2 Suite de tests multilingues équilibrée (`tests/chat-multilingual-quality.test.js`)
Tester explicitement et séparément les 6 profils :
1. **FR** (pluriels ICU, ville dynamique)
2. **EN** (`"wine bar in Tunis"` = `en`, 3 variantes/clé, pluriels ICU `1 place` / `3 places`, classifieurs EN `open now`/`saturday`/`bored`)
3. **AR-MSA** (pluriels ICU arabe, `تنجم`, `بلا مزية`, `أوقات عمل`, classifieurs AR `توا`/`السبت`/`سبا`/`قارن`)
4. **Aradarja** (activation `tunisianAradarjaDictionary.json` dans `normalizeChatText`)
5. **Derja-Arabizi** (`Bla mziya`, `Tnajjem t9olli`, `Aw9at`, `Resto dafi`, `lang === "derja"` dans `handleCompare`/`ASK_AMENITIES`, classifieurs Derja `ey`/`behi`/`ghodwa`/`9aren`)
6. **Code-switching FR + Derja** (`"Je veux une 9ahwa calme à Sfax"` → détecté `fr`, `9ahwa` normalisé en `cafe`).
