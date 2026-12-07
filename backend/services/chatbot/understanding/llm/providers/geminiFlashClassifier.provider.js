import { LLM_CLASSIFIER_CONFIG } from "../config/llmClassifier.config.js";

function parseLlmJson(rawText) {
  if (!rawText) return null;
  const cleaned = String(rawText).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  return JSON.parse(cleaned);
}

/**
 * Adaptateur primaire : Google Gemini Flash (meilleure couverture de la Derja tunisienne).
 * Retourne l'objet JSON brut renvoyé par le modèle, ou null en cas d'échec.
 */
export async function callGeminiClassifier({ prompt, apiKey, model, fetchImpl, signal }) {
  const systemText = typeof prompt === "object" ? prompt.systemPrompt : undefined;
  const userText = typeof prompt === "object" ? prompt.userPrompt : prompt;
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`;
  const res = await fetchImpl(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": apiKey,
    },
    signal,
    body: JSON.stringify({
      ...(systemText ? { systemInstruction: { parts: [{ text: systemText }] } } : {}),
      contents: [{ parts: [{ text: userText }] }],
      generationConfig: {
        responseMimeType: "application/json",
        temperature: 0,
        maxOutputTokens: LLM_CLASSIFIER_CONFIG.MAX_OUTPUT_TOKENS,
        thinkingConfig: { thinkingBudget: 0 },
      },
    }),
  });
  if (!res.ok) {
    throw new Error(`Gemini HTTP ${res.status}`);
  }
  const data = await res.json();
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  return text ? parseLlmJson(text) : null;
}

