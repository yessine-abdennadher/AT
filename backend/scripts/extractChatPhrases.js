import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import dotenv from "dotenv";
import mongoose from "mongoose";
import { connectDB } from "../config/db.js";
import { extractUserTrainingPhrases } from "../services/chatbot/analytics/phraseExtractor.service.js";

dotenv.config();

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function parseArgValue(prefix, fallback) {
  const found = process.argv.find((arg) => arg.startsWith(prefix));
  return found ? found.slice(prefix.length) : fallback;
}

async function main() {
  const days = Number.parseInt(parseArgValue("--days=", "30"), 10) || 30;
  const limit = Number.parseInt(parseArgValue("--limit=", "100"), 10) || 100;
  const hardOnly = process.argv.includes("--hard-only");
  const outDir = path.join(__dirname, "..", "services", "chatbot", "benchmarks", "reports");
  const outFile = path.join(outDir, "extracted-phrases.json");

  await connectDB();
  try {
    const result = await extractUserTrainingPhrases({ days, limit, hardOnly });
    await fs.mkdir(outDir, { recursive: true });
    await fs.writeFile(outFile, JSON.stringify({ generatedAt: new Date().toISOString(), days, hardOnly, ...result }, null, 2), "utf8");
    console.log(`[ChatExtractor] ${result.phrases.length} phrases extraites (${result.summary.totalHardCases} hard cases) -> ${outFile}`);
  } finally {
    await mongoose.disconnect();
  }
}

main().catch((err) => {
  console.error("[ChatExtractor] Erreur :", err.message);
  process.exitCode = 1;
});
