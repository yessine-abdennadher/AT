import { LLM_CLASSIFIER_CONFIG } from "../config/llmClassifier.config.js";

function parseLlmJson(rawText) {
  if (!rawText) return null;
  const cleaned = String(rawText).replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
  return JSON.parse(cleaned);
}

/**
 * Adaptateur secondaire de secours : Groq (Llama 3.3).
 * Retourne l'objet JSON brut renvoyé par le modèle, ou null en cas d'échec.
 */
export async function callGroqClassifier({ prompt, apiKey, model, fetchImpl, signal }) {
  const messages =
    typeof prompt === "object"
      ? [
          { role: "system", content: prompt.systemPrompt },
          { role: "user", content: prompt.userPrompt },
        ]
      : [{ role: "user", content: prompt }];

  const res = await fetchImpl("https://api.groq.com/openai/v1/chat/completions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${apiKey}`,
    },
    signal,
    body: JSON.stringify({
      model,
      temperature: 0,
      max_tokens: LLM_CLASSIFIER_CONFIG.MAX_OUTPUT_TOKENS,
      response_format: { type: "json_object" },
      messages,
    }),
  });
  if (!res.ok) {
    throw new Error(`Groq HTTP ${res.status}`);
  }
  const data = await res.json();
  const text = data?.choices?.[0]?.message?.content;
  return text ? parseLlmJson(text) : null;
}

