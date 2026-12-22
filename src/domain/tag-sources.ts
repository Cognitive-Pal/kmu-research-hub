import type { TagKind } from "./tags"

export type SourceTag = {
  kind: TagKind
  name: string
  source: "mesh" | "esco"
  sourceRef: string
}

const MESH_BRANCHES = /^[CEFGN]\d/

/** MeSH descriptors from the NLM XML file (desc20XX.xml), kept when any tree number is in a health branch. */
export function parseMesh(xml: string): Array<SourceTag> {
  const out: Array<SourceTag> = []
  for (const record of xml.split("<DescriptorRecord ").slice(1)) {
    // A record also names related descriptors; its own UI and name come first.
    const ui = /<DescriptorUI>(.+?)<\/DescriptorUI>/.exec(record)?.[1]
    const name = /<DescriptorName>\s*<String>(.+?)<\/String>/.exec(record)?.[1]
    if (!name || !ui) continue
    const keep = [...record.matchAll(/<TreeNumber>(.+?)<\/TreeNumber>/g)].some(
      ([, tree = ""]) => MESH_BRANCHES.test(tree)
    )
    if (keep)
      out.push({
        kind: "interest",
        name: name.replaceAll("&amp;", "&"),
        source: "mesh",
        sourceRef: ui,
      })
  }
  return out
}

const HEALTH_ISCO = /^(22|32)/
const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

/** ESCO skills used by health occupations (ISCO 22 and 32), plus the research skills collection. */
export function escoHealthSkills(input: {
  skills: Array<Record<string, string>>
  relations: Array<Record<string, string>>
  occupations: Array<Record<string, string>>
  research: Array<Record<string, string>>
}): Array<SourceTag> {
  const health = new Set(
    input.occupations
      .filter((o) => HEALTH_ISCO.test(o.iscoGroup ?? ""))
      .map((o) => o.conceptUri)
  )
  const wanted = new Set([
    ...input.relations
      .filter((r) => health.has(r.occupationUri))
      .map((r) => r.skillUri),
    ...input.research.map((r) => r.conceptUri),
  ])
  return (
    input.skills
      // Deleting on first use keeps a skill the file lists twice only once.
      .filter((s) => s.preferredLabel && wanted.delete(s.conceptUri))
      .map((s) => ({
        kind: "skill" as const,
        name: capitalise(s.preferredLabel!.trim()),
        source: "esco" as const,
        sourceRef: s.conceptUri!,
      }))
      .sort((a, b) => a.name.localeCompare(b.name))
  )
}
