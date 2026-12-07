import fs from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { runNormalizationBenchmark } from "./couche0-normalization/normalization.benchmark.js";
import { runFastPathBenchmark } from "./couche1-fastpath/fastPath.benchmark.js";
import { runClassificationBenchmark } from "./couche2-classification/classification.benchmark.js";
import { runSemanticBenchmark } from "./couche3-semantic/semanticMatcher.benchmark.js";
import { runMemoryBenchmark } from "./couche4-memory/memoryIntegrity.benchmark.js";
import { runActionPlanningBenchmark } from "./couche5-action-planning/actionPlanning.benchmark.js";
import { runResponsesBenchmark } from "./couche5-responses/responses.benchmark.js";
import { runSafetyAndGuardsBenchmark } from "./couche6-safety-guards/safetyAndGuards.benchmark.js";
import { runComprehensiveScenariosBenchmark } from "./couche7-scenarios-complets/comprehensiveScenarios.benchmark.js";
import { runArchitectureCheck } from "./architectureCheck.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPORTS_DIR = path.join(__dirname, "reports");
const LATEST_REPORT_PATH = path.join(REPORTS_DIR, "latest.json");

async function readPreviousReport() {
  try {
    const raw = await fs.readFile(LATEST_REPORT_PATH, "utf8");
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

async function runAll() {
  const args = new Set(process.argv.slice(2));
  const shouldSaveSnapshot = args.has("--save");
  const skipReport = args.has("--no-report");

  console.log("\n========================================================");
  console.log("   TFARHIDA AI / KHARJABOT — BENCHMARK GLOBAL COMPLET   ");
  console.log("========================================================\n");

  const started = performance.now();
  const results = [
    await runArchitectureCheck(),
    await runNormalizationBenchmark(),
    await runFastPathBenchmark(),
    await runClassificationBenchmark(),
    await runSemanticBenchmark(),
    await runMemoryBenchmark(),
    await runActionPlanningBenchmark(),
    await runResponsesBenchmark(),
    await runSafetyAndGuardsBenchmark(),
    await runComprehensiveScenariosBenchmark(),
  ];

  const totalPassed = results.reduce((acc, r) => acc + r.passed, 0);
  const totalCases = results.reduce((acc, r) => acc + r.total, 0);
  const globalAccuracy = totalCases > 0 ? Number(((totalPassed / totalCases) * 100).toFixed(1)) : 0;
  const totalDurationMs = Number((performance.now() - started).toFixed(1));

  const previous = skipReport ? null : await readPreviousReport();
  const prevByLayer = new Map((previous?.layers || []).map((l) => [l.layer, l]));

  console.table(
    results.map((r) => {
      const prevLayer = prevByLayer.get(r.layer);
      const delta = prevLayer ? Number((Number(r.accuracy) - Number(prevLayer.accuracy)).toFixed(1)) : null;
      const deltaLabel = delta === null ? "-" : delta > 0 ? `+${delta}%` : `${delta}%`;
      return {
        Couche: r.layer,
        "Succès": `${r.passed}/${r.total}`,
        Précision: `${r.accuracy}%`,
        Delta: deltaLabel,
        Durée: `${r.durationMs} ms`,
        Statut: r.passed === r.total ? "OK" : "ÉCHEC",
      };
    })
  );

  console.log(`\nRapport Global : ${totalPassed}/${totalCases} tests validés (${globalAccuracy}%) en ${totalDurationMs} ms.`);

  if (!skipReport) {
    const report = {
      timestamp: new Date().toISOString(),
      totalPassed,
      totalCases,
      globalAccuracy,
      totalDurationMs,
      layers: results.map((r) => ({
        layer: r.layer,
        passed: r.passed,
        total: r.total,
        accuracy: Number(r.accuracy),
        durationMs: Number(r.durationMs),
        failures: r.failures || [],
      })),
    };

    await fs.mkdir(REPORTS_DIR, { recursive: true });
    await fs.writeFile(LATEST_REPORT_PATH, JSON.stringify(report, null, 2), "utf8");
    if (shouldSaveSnapshot) {
      const stamp = new Date().toISOString().replace(/[:.]/g, "-");
      await fs.writeFile(path.join(REPORTS_DIR, `benchmark-${stamp}.json`), JSON.stringify(report, null, 2), "utf8");
    }
    console.log(`Rapport JSON enregistré : ${LATEST_REPORT_PATH}`);
  }

  const hasFailures = results.some((r) => r.failures.length > 0);
  if (hasFailures) {
    console.error("\nDétail des échecs constatés :");
    results.filter((r) => r.failures.length > 0).forEach((r) => {
      console.error(`\n[${r.layer}] :`, JSON.stringify(r.failures, null, 2));
    });
    process.exitCode = 1;
  } else {
    console.log("\n100% des benchmarks de toutes les couches sont validés avec succès !");
    process.exitCode = 0;
  }
}

runAll();
