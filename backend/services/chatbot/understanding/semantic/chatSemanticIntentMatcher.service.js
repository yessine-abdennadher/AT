import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stripDiacritics } from "../../shared/textUtils.js";
import { computeSubwordEmbedding, cosineDense } from "./chatMiniLmEmbedder.service.js";

const BASE_DIR = dirname(fileURLToPath(import.meta.url));
const CORPUS_PATH = join(BASE_DIR, "corpus", "semanticIntentCorpus.json");
const CATEGORY_CORPUS_PATH = join(BASE_DIR, "corpus", "semanticCategoryCorpus.json");

const STOPWORDS = new Set([
  "bot", "ya", "svp", "stp", "please", "pls", "de", "du", "des", "la", "le", "les",
  "el", "al", "fi", "men", "min", "mn", "et", "and", "au", "aux", "un", "une",
  "eyy", "ey", "pour", "the", "to", "in", "is", "are", "for", "of", "on", "at",
]);

let index = null;
let categoryIndex = null;

const rawTokenize = (text) => stripDiacritics(text).split(/[^\p{L}\p{N}_]+/u).filter((t) => t.length > 1);

const tokenize = (text) => {
  const tokens = rawTokenize(text);
  const filtered = tokens.filter((t) => !STOPWORDS.has(t));
  return filtered.length ? filtered : tokens;
};

function normalizeVector(vec) {
  let norm = 0;
  for (let i = 0; i < vec.length; i += 1) norm += vec[i] * vec[i];
  norm = Math.sqrt(norm);
  if (norm > 0) {
    for (let i = 0; i < vec.length; i += 1) vec[i] /= norm;
  }
  return vec;
}

function buildCentroid(vectors) {
  if (!vectors.length) return null;
  const dim = vectors[0].length;
  const sum = new Float32Array(dim);
  for (const v of vectors) {
    for (let i = 0; i < dim; i += 1) sum[i] += v[i];
  }
  return normalizeVector(sum);
}

function buildIndex() {
  const corpus = JSON.parse(readFileSync(CORPUS_PATH, "utf8"));
  const docs = [];
  const df = new Map();
  const intentVecs = new Map();

  for (const [intent, phrases] of Object.entries(corpus)) {
    const vecs = [];
    for (const phrase of phrases) {
      const tokens = tokenize(phrase);
      const denseVec = computeSubwordEmbedding(phrase);
      docs.push({ intent, phrase, tokens, denseVec });
      vecs.push(denseVec);
      new Set(tokens).forEach((t) => df.set(t, (df.get(t) || 0) + 1));
    }
    intentVecs.set(intent, buildCentroid(vecs));
  }

  const idx = { docs, df, total: docs.length, intentCentroids: intentVecs };
  for (const doc of docs) {
    doc.tfidfVec = vectorizeTfIdf(doc.tokens, idx);
  }
  return idx;
}

function buildCategoryIndex() {
  const corpus = JSON.parse(readFileSync(CATEGORY_CORPUS_PATH, "utf8"));
  const categories = {};
  for (const [cat, phrases] of Object.entries(corpus.categories || {})) {
    const docs = phrases.map((phrase) => ({ phrase, denseVec: computeSubwordEmbedding(phrase) }));
    categories[cat] = {
      docs,
      centroid: buildCentroid(docs.map((d) => d.denseVec)),
    };
  }
  const nearMeDocs = (corpus.nearMe || []).map((phrase) => ({
    phrase,
    denseVec: computeSubwordEmbedding(phrase),
  }));
  return {
    categories,
    nearMe: {
      docs: nearMeDocs,
      centroid: buildCentroid(nearMeDocs.map((d) => d.denseVec)),
    },
  };
}

function vectorizeTfIdf(tokens, idx) {
  const vector = new Map();
  for (const token of tokens) {
    const idf = Math.log(1 + idx.total / (1 + (idx.df.get(token) || 0)));
    vector.set(token, (vector.get(token) || 0) + idf);
  }
  return vector;
}

function cosineSparse(a, b) {
  let dot = 0;
  let na = 0;
  let nb = 0;
  for (const [k, v] of a) {
    na += v * v;
    if (b.has(k)) dot += v * b.get(k);
  }
  for (const v of b.values()) nb += v * v;
  return na && nb ? dot / Math.sqrt(na * nb) : 0;
}

/**
 * Infère sémantiquement la catégorie d'activité et la contrainte de proximité
 * à partir des prototypes MiniLM (subword + squelette phonétique Arabizi).
 */
export function matchSemanticConstraints(text = "") {
  categoryIndex ||= buildCategoryIndex();
  const queryDense = computeSubwordEmbedding(text);

  const rankedCategories = [];
  for (const [cat, entry] of Object.entries(categoryIndex.categories)) {
    let maxDoc = 0;
    for (const doc of entry.docs) {
      const s = cosineDense(queryDense, doc.denseVec);
      if (s > maxDoc) maxDoc = s;
    }
    const centroidScore = entry.centroid ? cosineDense(queryDense, entry.centroid) : 0;
    const score = maxDoc * 0.7 + centroidScore * 0.3;
    rankedCategories.push({ category: cat, score });
  }
  rankedCategories.sort((a, b) => b.score - a.score);

  const topCat = rankedCategories[0];
  const secondCat = rankedCategories[1];
  const margin = topCat && secondCat ? topCat.score - secondCat.score : 0;
  const inferredCategory =
    topCat && topCat.score >= 0.54 && margin >= 0.05 ? topCat.category : null;

  let maxNear = 0;
  for (const doc of categoryIndex.nearMe.docs) {
    const s = cosineDense(queryDense, doc.denseVec);
    if (s > maxNear) maxNear = s;
  }
  const nearCentroid = categoryIndex.nearMe.centroid
    ? cosineDense(queryDense, categoryIndex.nearMe.centroid)
    : 0;
  const nearMeScore = maxNear * 0.75 + nearCentroid * 0.25;

  return {
    inferredCategory,
    inferredCategoryScore: topCat ? Number(topCat.score.toFixed(3)) : 0,
    inferredNearMe: nearMeScore >= 0.45,
    inferredNearMeScore: Number(nearMeScore.toFixed(3)),
  };
}

/**
 * Couche Sémantique Hybride (MiniLM Subword + Squelette Phonétique + Centroïde + TF-IDF).
 * Retourne l'intention la plus proche ainsi que la catégorie/proximité inférées sémantiquement.
 */
export function matchSemanticIntent(text = "") {
  index ||= buildIndex();
  const queryTokens = tokenize(text);
  const querySparse = vectorizeTfIdf(queryTokens, index);
  const queryDense = computeSubwordEmbedding(text);

  let best = { intent: null, score: 0, matchedPhrase: null };
  for (const doc of index.docs) {
    const sparseScore = cosineSparse(querySparse, doc.tfidfVec);
    const denseScore = cosineDense(queryDense, doc.denseVec);
    const centroidVec = index.intentCentroids.get(doc.intent);
    const centroidScore = centroidVec ? cosineDense(queryDense, centroidVec) : 0;
    const hybridScore = denseScore * 0.5 + centroidScore * 0.15 + sparseScore * 0.35;
    if (hybridScore > best.score) {
      best = { intent: doc.intent, score: hybridScore, matchedPhrase: doc.phrase };
    }
  }

  const semanticConstraints = matchSemanticConstraints(text);

  return {
    intent: best.intent,
    confidence: Number(best.score.toFixed(3)),
    matchedPhrase: best.matchedPhrase,
    source: "semantic_minilm",
    ...semanticConstraints,
  };
}
