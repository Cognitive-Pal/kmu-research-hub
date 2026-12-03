/**
 * Calibrates the meaning layer's floor and ceiling against hand-labelled title pairs.
 *   CF_ACCOUNT_ID=... CF_AI_TOKEN=... bun scripts/calibrate-meaning.ts [docs/calibration/pairs.csv]
 * Embeds both sides with Workers AI bge-m3 (the same model the Worker uses), then prints the
 * confusion table, the best constants and the rule change to make on /kmu/rules.
 * See docs/calibration/README.md.
 */
import { readFileSync } from "node:fs"
import { fileURLToPath } from "node:url"
import * as XLSX from "xlsx"
import { DEFAULT_RULES } from "@/domain/rules"
import { meaningScore } from "@/domain/scoring"
import { bandFor } from "@/domain/similarity-bands"
import { EMBEDDING_MODEL, unit } from "@/server/ai/workers-ai.server"
import { embeddingText } from "@/server/repos/similarity.server"
import type { Band } from "@/domain/similarity-bands"
import type { UniversityRules } from "@/domain/rules"

export type Label = "same" | "similar" | "different"
export type LabelledPair = { cos: number; label: Label }
type BandRules = Pick<UniversityRules, "warnAt" | "blockAt">

const LABELS: Array<Label> = ["same", "similar", "different"]
const BANDS: Array<Band> = ["blocked", "review", "original"]
/** Where each label's meaning score should land. */
const EXPECTED_BAND: Record<Label, Band> = {
  same: "blocked",
  similar: "review",
  different: "original",
}

const bandAt = (cos: number, floor: number, ceil: number, rules: BandRules) =>
  bandFor(meaningScore(cos, floor, ceil), rules)

/** Per label, how many pairs land in each band. */
export function confusion(
  pairs: Array<LabelledPair>,
  floor: number,
  ceil: number,
  rules: BandRules = DEFAULT_RULES
): Record<Label, Record<Band, number>> {
  const table = Object.fromEntries(
    LABELS.map((l) => [l, { blocked: 0, review: 0, original: 0 }])
  ) as Record<Label, Record<Band, number>>
  for (const p of pairs) table[p.label][bandAt(p.cos, floor, ceil, rules)]++
  return table
}

/** Searches a 0.01 grid (floor 0.30–0.80, ceiling floor+0.05–0.99) for the most pairs in their expected band. */
export function bestThresholds(
  pairs: Array<LabelledPair>,
  rules: BandRules = DEFAULT_RULES
): { floor: number; ceil: number; accuracy: number } {
  let best = { floor: 0, ceil: 0, accuracy: -1 }
  // Whole hundredths, so the grid has no floating-point drift.
  for (let f = 30; f <= 80; f++)
    for (let c = f + 5; c <= 99; c++) {
      const floor = f / 100
      const ceil = c / 100
      const right = pairs.filter(
        (p) => bandAt(p.cos, floor, ceil, rules) === EXPECTED_BAND[p.label]
      ).length
      const accuracy = pairs.length ? right / pairs.length : 0
      if (accuracy > best.accuracy) best = { floor, ceil, accuracy }
    }
  return best
}

type PairRow = {
  title_a: string
  keywords_a: string
  title_b: string
  keywords_b: string
  label: string
}

function readPairs(path: string) {
  const book = XLSX.read(readFileSync(path, "utf8"), { type: "string" })
  const rows = XLSX.utils.sheet_to_json<PairRow>(
    book.Sheets[book.SheetNames[0]!]!,
    { defval: "", raw: false }
  )
  const keywords = (s: string) =>
    s
      .split(";")
      .map((k) => k.trim())
      .filter(Boolean)
  return rows.map((r, i) => {
    const label = r.label.trim().toLowerCase() as Label
    if (!LABELS.includes(label))
      throw new Error(
        `Row ${i + 2}: label must be same, similar or different, got "${r.label}".`
      )
    return {
      a: embeddingText(r.title_a, keywords(r.keywords_a)),
      b: embeddingText(r.title_b, keywords(r.keywords_b)),
      label,
    }
  })
}

/** Workers AI over its REST API, in batches, as unit vectors. */
async function embedAll(texts: Array<string>): Promise<Array<Array<number>>> {
  const account = process.env.CF_ACCOUNT_ID
  const token = process.env.CF_AI_TOKEN
  if (!account || !token)
    throw new Error("Set CF_ACCOUNT_ID and CF_AI_TOKEN (Workers AI read).")
  const url = `https://api.cloudflare.com/client/v4/accounts/${account}/ai/run/${EMBEDDING_MODEL}`
  const out: Array<Array<number>> = []
  for (let i = 0; i < texts.length; i += 50) {
    const batch = texts.slice(i, i + 50)
    const res = await fetch(url, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({ text: batch }),
    })
    if (!res.ok)
      throw new Error(`Workers AI ${res.status}: ${await res.text()}`)
    const body = await res.json<{ result: { data: Array<Array<number>> } }>()
    out.push(...body.result.data.map(unit))
  }
  return out
}

const dot = (a: Array<number>, b: Array<number>) =>
  a.reduce((sum, x, i) => sum + x * b[i]!, 0)

async function main(path: string) {
  const rows = readPairs(path)
  const vectors = await embedAll(rows.flatMap((r) => [r.a, r.b]))
  const pairs = rows.map((r, i) => ({
    cos: dot(vectors[2 * i]!, vectors[2 * i + 1]!),
    label: r.label,
  }))
  const best = bestThresholds(pairs)
  const percent = Math.round(best.accuracy * 100)
  const table = confusion(pairs, best.floor, best.ceil)
  console.info(
    `\n${pairs.length} pairs, floor ${best.floor}, ceiling ${best.ceil}, accuracy ${percent}%\n`
  )
  console.table(
    Object.fromEntries(
      LABELS.map((l) => [
        l,
        Object.fromEntries(BANDS.map((b) => [b, table[l][b]])),
      ])
    )
  )
  const date = new Date().toISOString().slice(0, 10)
  console.info(
    `\nOn /kmu/rules set meaningFloor to ${best.floor} and meaningCeil to ${best.ceil}, with the note:\n` +
      `  "Calibrated on ${date} with ${pairs.length} pairs, accuracy ${percent}%"\n`
  )
}

if (process.argv[1] === fileURLToPath(import.meta.url))
  await main(process.argv[2] ?? "docs/calibration/pairs.csv")
