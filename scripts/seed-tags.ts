/**
 * Loads the interest and skill catalogue. Safe to run again: it renames by source ref and
 * never adds a tag twice. DATABASE_URL picks the database. Pass one source or both:
 *   DATABASE_URL=... bun scripts/seed-tags.ts --mesh desc2026.xml --esco <folder with the ESCO CSV files>
 * Where to download both is in docs/runbook.md, "Interest and skill catalogue".
 */
import { readFileSync } from "node:fs"
import { join } from "node:path"
import { parseArgs } from "node:util"
import * as XLSX from "xlsx"
import { escoHealthSkills, parseMesh } from "@/domain/tag-sources"
import { createDb } from "@/server/db/client.server"
import { dbEnv } from "@/server/env.server"
import { upsertSourceTags } from "@/server/repos/tags.server"
import type { SourceTag } from "@/domain/tag-sources"

const { values } = parseArgs({
  options: { mesh: { type: "string" }, esco: { type: "string" } },
})
if (!values.mesh && !values.esco)
  throw new Error("Usage: --mesh <desc20XX.xml> --esco <folder>")

/** Rows of one ESCO file. A missing column stops the run, or it would quietly load no skills. */
function readCsv(folder: string, file: string, columns: Array<string>) {
  // `raw` keeps every cell as the text in the file.
  const book = XLSX.read(readFileSync(join(folder, file), "utf8"), {
    type: "string",
    raw: true,
  })
  const rows = XLSX.utils.sheet_to_json<Record<string, string>>(
    book.Sheets[book.SheetNames[0]!]!,
    { defval: "" }
  )
  const missing = columns.filter((c) => !(c in (rows[0] ?? {})))
  if (missing.length)
    throw new Error(`${file} has no column ${missing.join(", ")}.`)
  return rows
}

const readEscoSkills = (folder: string) =>
  escoHealthSkills({
    skills: readCsv(folder, "skills_en.csv", ["conceptUri", "preferredLabel"]),
    occupations: readCsv(folder, "occupations_en.csv", [
      "conceptUri",
      "iscoGroup",
    ]),
    relations: readCsv(folder, "occupationSkillRelations_en.csv", [
      "occupationUri",
      "skillUri",
    ]),
    research: readCsv(folder, "researchSkillsCollection_en.csv", [
      "conceptUri",
    ]),
  })

// Read every file before writing, so a bad one leaves the database untouched.
const sources: Array<[string, Array<SourceTag>]> = []
if (values.mesh)
  sources.push(["interests", parseMesh(readFileSync(values.mesh, "utf8"))])
if (values.esco) sources.push(["skills", readEscoSkills(values.esco)])

const { db, pool } = createDb(dbEnv().DATABASE_URL, { max: 1 })
try {
  for (const [label, rows] of sources)
    console.info(
      `${label}: ${rows.length} found, ${await upsertSourceTags(db, rows)} written`
    )
} finally {
  await pool.end()
}
