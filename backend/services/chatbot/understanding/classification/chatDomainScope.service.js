import { stripDiacritics } from "../../shared/textUtils.js";

const GREEN_DOMAIN_REGEX =
  /\b(cafe|cafes|9ahwa|kahwa|coffee|resto|restaurant|restaurants|sortie|sorties|kharja|kharjet|blasa|blayes|sfax|tunis|sousse|marsa|gremda|chihia|sakiet|djerba|hammamet|nabeul|monastir|bizerte|menu|prix|tarif|horaire|horaires|adresse|itineraire|maps|gps|whatsapp|telephone|favori|favoris|fidelite|tampon|promo|promotion|event|evenement|match|padel|karting|bowling|billard|plage|piscine|parc|terrasse|wifi|clim|climatisation|generateur|courant|dhaw|exam|examen|reviser|revision|anniversaire|copine|copain|couple|famille|enfants|sghar|faddit|stresse|tfarhida|kharjabot)\b|قهوة|مطعم|خرجة|خروجات|صفاقس|تونس|سوسة|قريب|منيو|أسعار|أوقات|مفضل|وفاء|ماتش|ضو|امتحان|عيد ميلاد|فديت/iu;

const RED_OUT_OF_SCOPE_PATTERNS = [
  // Code & Dev
  /\b(python|javascript|typescript|react|node\.?js|java|c\+\+|html|css|sql|docker|kubernetes|algorithme|script\s+python|ecris[- ]moi\s+un\s+(?:script|code|programme)|corrige\s+ce\s+code|ektebli\s+code)\b/i,
  // Maths & Devoirs scolaires
  /\b(resous\s+(?:cette\s+)?equation|equation\s+\d|derivee|integrale|theoreme\s+de\s+pythagore|exercice\s+de\s+maths|fait\s+mon\s+devoir|fais\s+mon\s+devoir|redige\s+une\s+dissertation|calculer\s+la\s+limite)\b/i,
  // Santé & Médical
  /\b(ordonnance|posologie|symptomes|diagnostic\s+medical|quel\s+medicament|antibiotique|douleur\s+poitrine|paracetamol)\b|دواء\s+ل|علاج\s+ل/iu,
  // Politique & Géopolitique
  /\b(elections?\s+presidentielles?|parti\s+politique|gouvernement|parlement|geopolitique)\b|سياسة|انتخابات\s+رئاسية/iu,
  // Droit, Finance & Culture G pure
  /\b(article\s+de\s+loi|impots|crypto|bitcoin|capitale\s+de\s+la?|qui\s+a\s+invente|en\s+quelle\s+annee|traduis\s+ce\s+texte|ecris\s+un\s+poeme)\b|ما\s+هي\s+عاصمة/iu,
];

/**
 * Zone Orange : faux hors-sujet (contexte du quotidien / humeur) converti en critères de sortie.
 */
export function detectOrangeZonePivots(rawText = "") {
  const text = stripDiacritics(rawText);
  const pivots = {
    category: null,
    group: null,
    mood: null,
    situation: null,
    isEvening: false,
    amenities: [],
  };

  if (/\b(exam|examen|concours|soutenance|reviser|revision|imti7an)\b|امتحان|مراجعة/iu.test(text)) {
    pivots.category = "cafe";
    pivots.amenities.push("coworking");
  }
  if (/\b(anniversaire\s+de\s+ma\s+copine|anniversaire\s+de\s+mon\s+copain|saint\s+valentin|demande\s+en\s+mariage|3id\s+miled)\b|عيد\s+ميلاد/iu.test(text)) {
    pivots.group = "couple";
    pivots.situation = "night";
  }
  if (/\b(il\s+fait\s+trop\s+chaud|canicule|skhana)\b|سخانة|حر\s+برشا/iu.test(text)) {
    pivots.amenities.push("climatisation");
  }
  if (/\b(coupure\s+de\s+courant|steg|9ass\s+el\s+dhaw|ma\s+famech\s+dhaw)\b|قص\s+الضو|انقطاع\s+الكهرباء/iu.test(text)) {
    pivots.amenities.push("power_backup");
  }
  if (/\b(il\s+y\s+a\s+un\s+match|fama\s+match|match\s+ce\s+soir)\b|ماتش\s+الليلة/iu.test(text)) {
    pivots.amenities.push("sports_broadcast");
    pivots.isEvening = true;
  }
  if (/\b(je\s+suis\s+stresse|faddit|fadit|m9alla9)\b|فديت|مقلق/iu.test(text)) {
    pivots.mood = "boredom_relief";
  }

  return pivots;
}

/**
 * Zone Rouge : vrai hors-sujet (0 appel LLM/RAG).
 * Ne déclenche jamais si un signal Zone Verte ou Zone Orange est présent.
 */
export function detectOutOfScope(candidates = []) {
  const list = Array.isArray(candidates) ? candidates : [candidates];
  const joined = list.map((c) => stripDiacritics(c || "")).join(" | ");
  if (!joined.trim()) return false;
  if (GREEN_DOMAIN_REGEX.test(joined)) return false;
  return RED_OUT_OF_SCOPE_PATTERNS.some((rx) => rx.test(joined));
}
