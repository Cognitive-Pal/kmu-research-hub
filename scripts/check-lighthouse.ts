/**
 * Fails when a Lighthouse report scores under the mobile performance budget (0.85).
 *   bun scripts/check-lighthouse.ts lh-library.json lh-register.json
 */
import { readFileSync } from "node:fs"

const BUDGET = 0.85
const reports = process.argv.slice(2)
if (!reports.length)
  throw new Error("Pass one or more Lighthouse JSON reports.")

let failed = false
for (const file of reports) {
  const report = JSON.parse(readFileSync(file, "utf8")) as {
    finalDisplayedUrl: string
    categories: { performance: { score: number | null } }
  }
  const score = report.categories.performance.score ?? 0
  const ok = score >= BUDGET
  failed ||= !ok
  console.info(
    `${ok ? "ok  " : "FAIL"} ${Math.round(score * 100)} ${report.finalDisplayedUrl}`
  )
}
if (failed) {
  console.error(`Mobile performance must be at least ${BUDGET * 100}.`)
  process.exit(1)
}
