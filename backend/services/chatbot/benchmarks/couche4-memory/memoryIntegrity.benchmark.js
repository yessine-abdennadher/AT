import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { deepMergeConstraints } from "../../memory/conversation/chatConstraintMerger.service.js";

const dir = dirname(fileURLToPath(import.meta.url));
const dataset = JSON.parse(readFileSync(join(dir, "datasets", "multiTurnDeepMerge.dataset.json"), "utf8"));

export async function runMemoryBenchmark() {
  const start = performance.now();
  let passed = 0;
  const failures = [];

  for (const item of dataset) {
    const afterTurn1 = deepMergeConstraints(null, item.turn1);
    const afterTurn2 = deepMergeConstraints(afterTurn1, item.turn2);

    const exp = item.expectedAfterTurn2;
    const checks = [
      exp.city === undefined || afterTurn2.city === exp.city,
      exp.category === undefined || afterTurn2.category === exp.category,
      exp.amenities === undefined || exp.amenities.every((a) => afterTurn2.amenities.includes(a)),
      !exp.excludedAmenities || exp.excludedAmenities.every((a) => afterTurn2.excluded?.amenities?.includes(a)),
      exp.sportType === undefined || afterTurn2.sportType === exp.sportType,
      exp.dishQuery === undefined || afterTurn2.dishQuery === exp.dishQuery,
      exp.hasLoyalty === undefined || afterTurn2.hasLoyalty === exp.hasLoyalty,
      exp.districtSlug === undefined || afterTurn2.districtSlug === exp.districtSlug,
      exp.maxDurationMinutes === undefined || afterTurn2.maxDurationMinutes === exp.maxDurationMinutes,
      exp.hasPromo === undefined || afterTurn2.hasPromo === exp.hasPromo,
      exp.hasEvent === undefined || afterTurn2.hasEvent === exp.hasEvent,
      exp.eventDateScope === undefined || afterTurn2.eventDateScope === exp.eventDateScope,
      exp.maxBudget === undefined || afterTurn2.maxBudget === exp.maxBudget,
      exp.budgetLevel === undefined || afterTurn2.budgetLevel === exp.budgetLevel,
      exp.budgetMax === undefined || afterTurn2.budgetMax === exp.budgetMax,
      exp.neighborhood === undefined || afterTurn2.neighborhood === exp.neighborhood,
      exp.neighborhoods === undefined || JSON.stringify(afterTurn2.neighborhoods) === JSON.stringify(exp.neighborhoods),
      exp.group === undefined || afterTurn2.group === exp.group,
    ];

    if (checks.every(Boolean)) {
      passed += 1;
    } else {
      failures.push({ name: item.name, expected: exp, got: afterTurn2 });
    }
  }

  const durationMs = performance.now() - start;
  return {
    layer: "Couche 4 - Mémoire & Deep Merge Multi-Tours",
    passed,
    total: dataset.length,
    accuracy: Number(((passed / dataset.length) * 100).toFixed(1)),
    durationMs: Number(durationMs.toFixed(2)),
    failures,
  };
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const res = await runMemoryBenchmark();
  console.log(JSON.stringify(res, null, 2));
}
