import { loadFastPathCatalogs } from "../fastPath/loaders/fastPathCatalog.loader.js";
import { LLM_CLASSIFIER_CONFIG } from "./config/llmClassifier.config.js";
import { buildClassifierPrompt } from "./prompts/intentClassificationPrompt.builder.js";
import { callGeminiClassifier } from "./providers/geminiFlashClassifier.provider.js";
import { callGroqClassifier } from "./providers/groqLlamaClassifier.provider.js";
import { sanitizeClassifiedPayload } from "./validators/llmIntentOutput.validator.js";

const circuitState = {
  gemini: { failures: 0, openUntil: 0 },
  groq: { failures: 0, openUntil: 0 },
};

function isCircuitOpen(provider) {
  return Date.now() < circuitState[provider].openUntil;
}

function recordSuccess(provider) {
  circuitState[provider].failures = 0;
  circuitState[provider].openUntil = 0;
}

function recordFailure(provider, err) {
  const s = circuitState[provider];
  s.failures += 1;
  if (s.failures >= 3) {
    s.openUntil = Date.now() + 60_000;
  }
  console.warn(`[chatLlmIntentClassifier] ${provider} failed (${s.failures}):`, err?.message || err);
}

/**
 * Classifieur d'intention LLM (Étape 4 — dernier recours isolé).
 * Gemini Flash en priorité pour la Derja tunisienne, Groq Llama en secours.
 * Ne génère JAMAIS la réponse finale au client : retourne uniquement l'intent et les contraintes.
 */
export async function classifyIntentWithLlm({
  text = "",
  context = {},
  env = process.env,
  fetchImpl = globalThis.fetch,
  timeoutMs = LLM_CLASSIFIER_CONFIG.DEFAULT_TIMEOUT_MS,
} = {}) {
  const geminiKey = env.GEMINI_API_KEY || env.GOOGLE_API_KEY;
  const groqKey = env.GROQ_API_KEY;
  if ((!geminiKey && !groqKey) || !fetchImpl || !String(text).trim()) {
    return null;
  }

  const { supportedIntents } = loadFastPathCatalogs();
  const prompt = buildClassifierPrompt(text, [...supportedIntents], context);

  const runWithTimeout = async (provider, fn) => {
    if (isCircuitOpen(provider)) return null;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);
    try {
      const result = await fn(controller.signal);
      if (result) recordSuccess(provider);
      return result;
    } catch (err) {
      recordFailure(provider, err);
      return null;
    } finally {
      clearTimeout(timer);
    }
  };

  try {
    let raw = null;
    let usedModel = null;
    if (geminiKey) {
      const model = env.CHATBOT_GEMINI_INTENT_MODEL || LLM_CLASSIFIER_CONFIG.DEFAULT_GEMINI_MODEL;
      raw = await runWithTimeout("gemini", (signal) =>
        callGeminiClassifier({ prompt, apiKey: geminiKey, model, fetchImpl, signal })
      );
      if (raw) usedModel = model;
    }
    if (!raw && groqKey) {
      const model = env.CHATBOT_GROQ_INTENT_MODEL || LLM_CLASSIFIER_CONFIG.DEFAULT_GROQ_MODEL;
      raw = await runWithTimeout("groq", (signal) =>
        callGroqClassifier({ prompt, apiKey: groqKey, model, fetchImpl, signal })
      );
      if (raw) usedModel = model;
    }
    const sanitized = sanitizeClassifiedPayload(raw, supportedIntents);
    return sanitized ? { ...sanitized, model: usedModel } : null;
  } catch (err) {
    console.warn("[chatLlmIntentClassifier] unexpected error:", err?.message || err);
    return null;
  }
}
