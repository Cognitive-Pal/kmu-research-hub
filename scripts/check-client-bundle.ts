import { readFileSync, readdirSync } from "node:fs"
import { join } from "node:path"
import { gzipSync } from "node:zlib"

/** Fails the build when server code or secrets reach the browser, or the first page load gets too heavy (spec §12). */
const dir = "dist/client/assets"
const budget = 200 * 1024
const forbidden = [
  /drizzle-orm/,
  /from"pg"/,
  /DATABASE_URL/,
  /SUPABASE_SECRET_KEY/,
  /RESEND_API_KEY/,
  /TOKEN_PEPPER/,
  /BETTER_AUTH_SECRET/,
]

const files = readdirSync(dir).filter((f) => f.endsWith(".js"))
const read = (f: string) => readFileSync(join(dir, f))
let failed = false

for (const f of files) {
  const src = read(f).toString("utf8")
  for (const re of forbidden)
    if (re.test(src)) {
      console.error(`[bundle] ${f} contains ${re}`)
      failed = true
    }
}

const entry = files.filter((f) => /^(index|main)-/.test(f))
if (!entry.length) {
  console.error("[bundle] no entry chunk found in", dir)
  failed = true
}
const gz = entry.reduce((sum, f) => sum + gzipSync(read(f)).length, 0)
console.info(`[bundle] initial JS ${(gz / 1024).toFixed(1)} KiB gzip`)
if (gz > budget) {
  console.error(`[bundle] initial JS over ${budget / 1024} KiB gzip`)
  failed = true
}

if (failed) process.exit(1)
