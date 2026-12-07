import { loadNormalizationCatalogs } from "./loaders/normalizationCatalog.loader.js";
import { normalizeArabicText, stripArabicProclitics } from "./arabicMorphology.service.js";
import { weightedDamerauLevenshtein } from "./fuzzy/weightedDamerauLevenshtein.js";

const ARABIC_SCRIPT_REGEX = /[\u0600-\u06FF]/;
const ARABIZI_TOKEN_REGEX = /\b(?!(?:\d+(?:dt|tnd|km|min|h|m)\b))(?:(?:[a-z]+[235789][a-z0-9]*|[235789][a-z]+[a-z0-9]*)|aslema|slm|salem|sbe7|sbah|lebas|labes|3aychek|aaychek|ya3tik|sa7a|saha|nheb|n7eb|nlawej|nchouf|kharja|5arja|nokhrej|nokhrjou|nkharej|netfarhed|kahwa|9ahwa|9ahoua|mekla|ftour|3cha|net3acha|mahloul|ma7loul|msaker|msakker|wa9tech|waktech|waqt|wa9t|rkhis|r5is|ghali|ghaliya|blassa|blasa|blayes|behia|behya|mzyena|mezyana|barcha|chwaya|choufi|fama|famma|famech|chnowa|chnoua|win|chkoun|kifech|kifeh|brabi|brabbi|aychek|haka|tawa|taw|twa|njm|najem|najjem|n5rej|no5rej|nekhrej|nekherj|o5ra|okhra|m3a|mte3|noumrou|noumro|b7ar|bhar|m7ayer|suggestli|chrayek|rayek)\b/i;
const ARABIZI_TOKEN_GLOBAL_REGEX = new RegExp(ARABIZI_TOKEN_REGEX.source, "gi");
const ARABIZI_DIGIT_WORD_REGEX = /\b(?:[a-z]+[235789][a-z0-9]*|[235789][a-z]+[a-z0-9]*)\b/gi;
const FRENCH_HINT_REGEX = /\b(je|tu|il|elle|on|nous|vous|un|une|des|les|dans|avec|pour|bonjour|salut|quel|quelle|quels|quelles|est-ce|ou|mais|pas|plus|moins|tres|trop|veux|cherche|cafe|restaurant|sortie)\b/gi;
const ENGLISH_HINT_REGEX = /\b(hello|hi|where|what|which|looking|for|coffee|cheap|cheapest|open|hours|recommend|suggest|give|find|place|places|near|family|prefer|usually|today|want|only|have|can|does|is|are|there|best|top|compare|pick|surprise|based|outing|outings|activity|activities|friends|girlfriend|partner|quiet|nice|good|eat|seafood|dinars|free|outdoor|beach|sunset|picnic|nature|photos|peaceful|lively|classy|crowded|sunday|late|promotions|deals|discount|student|manager|book|table|bored|raining|hot|something|thanks|perfect|pretend|fake|forget|bar)\b/gi;

function collapseRepeatedChars(text) {
  return text.replace(/(.)\1{2,}/gu, "$1");
}

export function detectLanguage(rawText = "") {
  const trimmed = String(rawText || "").trim();
  if (!trimmed) return "fr";
  if (ARABIC_SCRIPT_REGEX.test(trimmed)) return "ar";

  const clean = trimmed.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  const arabiziMatches = clean.match(ARABIZI_TOKEN_GLOBAL_REGEX) || [];
  const arabiziDigitMatches = clean.match(ARABIZI_DIGIT_WORD_REGEX) || [];
  const frMatches = clean.match(FRENCH_HINT_REGEX) || [];
  const enMatches = clean.match(ENGLISH_HINT_REGEX) || [];

  if (arabiziMatches.length > 0) {
    // Code-switching : si l'utilisateur écrit majoritairement en français (ex: "Je veux une 9ahwa calme à Sfax"), garder "fr"
    if (frMatches.length >= 3 && frMatches.length > arabiziMatches.length) {
      return "fr";
    }
    if (arabiziDigitMatches.length > 0 || arabiziMatches.length >= frMatches.length) {
      return "derja";
    }
  }
  if (enMatches.length > 0 && frMatches.length === 0) {
    return "en";
  }
  if (enMatches.length > frMatches.length + 1) {
    return "en";
  }
  return "fr";
}

export function detectAradarja(normalizedArabicText = "", catalogs = null) {
  if (!ARABIC_SCRIPT_REGEX.test(normalizedArabicText)) return false;
  const cats = catalogs || loadNormalizationCatalogs();
  const aradarjaDict = cats.aradarja || { tokens: {}, phrases: {} };
  const tokens = normalizedArabicText.split(/\s+/);
  for (const t of tokens) {
    if (aradarjaDict.tokens && aradarjaDict.tokens[t]) return true;
  }
  for (const phrase of Object.keys(aradarjaDict.phrases || {})) {
    if (normalizedArabicText.includes(phrase)) return true;
  }
  return false;
}

export function normalizeChatText(rawText = "") {
  const catalogs = loadNormalizationCatalogs();
  const originalText = String(rawText || "").trim();
  const detectedLanguage = detectLanguage(originalText);

  let text = originalText;

  // Prétraitement de la morphologie arabe (MSA & Aradarja) si texte contenant des caractères arabes
  if (detectedLanguage === "ar") {
    text = normalizeArabicText(text);
  } else {
    text = text
      .normalize("NFC")
      .toLowerCase()
      .replace(/['’`]/g, " ")
      .replace(/[^\p{L}\p{N}\s\-€$]/gu, " ");
  }

  text = collapseRepeatedChars(text).replace(/\s+/g, " ").trim();

  const appliedCorrections = [];
  const aradarjaAliases = [];

  // 0. Enrichissement Aradarja multi-mots (sans écraser les tokens arabes attendus en aval)
  if (detectedLanguage === "ar" && catalogs.aradarja?.phrases) {
    for (const [phrase, alias] of Object.entries(catalogs.aradarja.phrases)) {
      if (text.includes(phrase)) {
        aradarjaAliases.push(alias);
        appliedCorrections.push({ from: phrase, to: alias, type: "aradarja_phrase" });
      }
    }
  }

  // 1. Remplacement des expressions multi-mots en priorité (ex: "mouch 8ali", "en ws 7abi", "t9s berd")
  for (const [phrase, alias] of Object.entries(catalogs.fr.phraseAliases)) {
    if (text.includes(phrase)) {
      text = text.replaceAll(phrase, alias);
      appliedCorrections.push({ from: phrase, to: alias, type: "phrase_alias_pre" });
    }
  }

  const rawTokens = text ? text.split(" ") : [];

  const normalizedTokens = rawTokens.map((rawToken) => {
    let token = rawToken;

    if (detectedLanguage === "ar") {
      token = stripArabicProclitics(token);
      if (catalogs.aradarja?.tokens?.[token]) {
        const replacement = catalogs.aradarja.tokens[token];
        aradarjaAliases.push(replacement);
        appliedCorrections.push({ from: token, to: replacement, type: "aradarja_token" });
      }
    }

    if (catalogs.shared.immutableTokens.has(token)) {
      return token;
    }
    if (catalogs.arabizi.dictionary[token]) {
      const replacement = catalogs.arabizi.dictionary[token];
      appliedCorrections.push({ from: token, to: replacement, type: "arabizi" });
      return replacement;
    }
    if (catalogs.fr.typos[token]) {
      const replacement = catalogs.fr.typos[token];
      if (replacement !== token) {
        appliedCorrections.push({ from: token, to: replacement, type: "typo_fr" });
      }
      return replacement;
    }
    if (catalogs.en.typos[token]) {
      const replacement = catalogs.en.typos[token];
      appliedCorrections.push({ from: token, to: replacement, type: "typo_en" });
      return replacement;
    }

    // Réduction générique des lettres répétées ("9hwaa" -> "9hwa", "s7bii" -> "s7bi")
    const collapsed = token.replace(/(.)\1+/gu, "$1");
    if (collapsed !== token) {
      if (catalogs.arabizi.dictionary[collapsed]) {
        const replacement = catalogs.arabizi.dictionary[collapsed];
        appliedCorrections.push({ from: token, to: replacement, type: "arabizi_elongated" });
        return replacement;
      }
      if (catalogs.fr.whitelist.has(collapsed)) {
        appliedCorrections.push({ from: token, to: collapsed, type: "elongated_whitelist" });
        return collapsed;
      }
    }

    // Correction floue pondérée par l'adjacence du clavier (restreinte aux tours détectés "fr")
    if (detectedLanguage === "fr" && token.length >= 4 && !ARABIC_SCRIPT_REGEX.test(token) && !catalogs.fr.whitelist.has(token)) {
      for (const keyword of catalogs.fr.whitelist) {
        if (Math.abs(keyword.length - token.length) <= 1) {
          const dist = weightedDamerauLevenshtein(token, keyword);
          if (dist <= 1.0) {
            appliedCorrections.push({ from: token, to: keyword, type: "fuzzy_keyboard_domain", dist });
            return keyword;
          }
        }
      }
    }
    return token;
  });

  let normalizedText = [...normalizedTokens, ...aradarjaAliases].join(" ").replace(/\s+/g, " ").trim();

  for (const [phrase, alias] of Object.entries(catalogs.fr.phraseAliases)) {
    if (normalizedText.includes(phrase)) {
      normalizedText = normalizedText.replaceAll(phrase, alias);
      appliedCorrections.push({ from: phrase, to: alias, type: "phrase_alias" });
    }
  }

  const isAradarja = detectAradarja(normalizedText, catalogs);

  const cleanOriginal = normalizeArabicText(originalText)
    .toLowerCase()
    .replace(/[^\p{Script=Arabic}\p{L}\p{N}\s\-]/gu, " ")
    .replace(/\s+/g, " ")
    .trim();

  const detectedCities = [];
  const sortedCityAliases = Object.entries(catalogs.geo.citiesAliases).sort((a, b) => b[0].length - a[0].length);
  for (const [alias, canonicalCity] of sortedCityAliases) {
    const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, "i");
    if (regex.test(normalizedText) || regex.test(cleanOriginal)) {
      if (!detectedCities.includes(canonicalCity)) {
        detectedCities.push(canonicalCity);
      }
    }
  }

  const neighborhoodMatches = [];
  if (catalogs.geo.sfaxNeighborhoods) {
    for (const entry of Object.values(catalogs.geo.sfaxNeighborhoods)) {
      let bestPos = -1;
      for (const alias of entry.aliases || []) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, "i");
        const m1 = regex.exec(normalizedText);
        const m2 = regex.exec(cleanOriginal);
        const pos = m1 ? m1.index : (m2 ? m2.index : -1);
        if (pos !== -1 && (bestPos === -1 || pos < bestPos)) {
          bestPos = pos;
        }
      }
      if (bestPos !== -1) {
        neighborhoodMatches.push({ canonical: entry.canonical, pos: bestPos });
        if (!detectedCities.includes("Sfax")) {
          detectedCities.push("Sfax");
        }
      }
    }
  }
  if (catalogs.geo.tunisiaNeighborhoods) {
    for (const entry of Object.values(catalogs.geo.tunisiaNeighborhoods)) {
      let bestPos = -1;
      for (const alias of entry.aliases || []) {
        const escaped = alias.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
        const regex = new RegExp(`(^|\\s)${escaped}(?=\\s|$)`, "i");
        const m1 = regex.exec(normalizedText);
        const m2 = regex.exec(cleanOriginal);
        const pos = m1 ? m1.index : (m2 ? m2.index : -1);
        if (pos !== -1 && (bestPos === -1 || pos < bestPos)) {
          bestPos = pos;
        }
      }
      if (bestPos !== -1) {
        neighborhoodMatches.push({ canonical: entry.canonical, pos: bestPos });
        if (entry.city && !detectedCities.includes(entry.city)) {
          detectedCities.push(entry.city);
        }
      }
    }
  }
  const detectedNeighborhoods = neighborhoodMatches
    .sort((a, b) => a.pos - b.pos)
    .map((m) => m.canonical);

  return {
    originalText,
    normalizedText,
    tokens: normalizedText ? normalizedText.split(" ") : [],
    detectedLanguage,
    isAradarja,
    detectedCities,
    detectedNeighborhoods,
    appliedCorrections,
  };
}
