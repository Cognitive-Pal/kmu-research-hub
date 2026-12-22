import { describe, expect, it } from "vitest"
import { escoHealthSkills, parseMesh } from "@/domain/tag-sources"

/** One descriptor record, shaped as in NLM's desc20XX.xml, with a related descriptor after its own name. */
const record = (ui: string, name: string, trees: Array<string>) => `
<DescriptorRecord DescriptorClass = "1">
  <DescriptorUI>${ui}</DescriptorUI>
  <DescriptorName>
   <String>${name}</String>
  </DescriptorName>
  <SeeRelatedList>
   <SeeRelatedDescriptor>
    <DescriptorReferredTo>
     <DescriptorUI>D999999</DescriptorUI>
      <DescriptorName>
      <String>Related</String>
      </DescriptorName>
    </DescriptorReferredTo>
   </SeeRelatedDescriptor>
  </SeeRelatedList>
  <TreeNumberList>
${trees.map((t) => `   <TreeNumber>${t}</TreeNumber>`).join("\n")}
  </TreeNumberList>
</DescriptorRecord>`

const MESH = `<?xml version="1.0"?>
<DescriptorRecordSet LanguageCode = "eng">${[
  record("D020521", "Stroke", ["C10.228.140.300.775", "C14.907.253.855"]),
  record("D002561", "Cerebrovascular Disorders", ["C10.228.140.300"]),
  record("D009422", "Nervous System Diseases", ["C10"]),
  record("D000001", "Chemicals", ["D01"]),
].join("")}
</DescriptorRecordSet>`

describe("parseMesh", () => {
  // Chemicals is outside the branches. Stroke sits five levels down and must still be there.
  it("keeps descriptors in C, E, F, G and N at any depth", () => {
    expect(parseMesh(MESH).map((t) => t.name)).toEqual([
      "Stroke",
      "Cerebrovascular Disorders",
      "Nervous System Diseases",
    ])
  })
  it("uses the descriptor's own UI and name, unescaped", () => {
    expect(
      parseMesh(record("D000002", "Wounds &amp; Injuries", ["C26"]))
    ).toEqual([
      {
        kind: "interest",
        name: "Wounds & Injuries",
        source: "mesh",
        sourceRef: "D000002",
      },
    ])
  })
})

describe("escoHealthSkills", () => {
  const skills = [
    {
      conceptUri: "esco:s1",
      preferredLabel: "perform physiotherapy assessment",
      skillType: "skill/competence",
    },
    {
      conceptUri: "esco:s2",
      preferredLabel: "drive a forklift",
      skillType: "skill/competence",
    },
    {
      conceptUri: "esco:s3",
      preferredLabel: "conduct literature research",
      skillType: "skill/competence",
    },
  ]
  const occupations = [
    { conceptUri: "esco:o1", iscoGroup: "2264" },
    { conceptUri: "esco:o2", iscoGroup: "8344" },
  ]
  const relations = [
    {
      occupationUri: "esco:o1",
      skillUri: "esco:s1",
      relationType: "essential",
    },
    {
      occupationUri: "esco:o2",
      skillUri: "esco:s2",
      relationType: "essential",
    },
  ]
  const research = [{ conceptUri: "esco:s3" }]
  it("keeps health occupation skills and research skills, capitalised", () => {
    expect(
      escoHealthSkills({ skills, relations, occupations, research })
    ).toEqual([
      {
        kind: "skill",
        name: "Conduct literature research",
        source: "esco",
        sourceRef: "esco:s3",
      },
      {
        kind: "skill",
        name: "Perform physiotherapy assessment",
        source: "esco",
        sourceRef: "esco:s1",
      },
    ])
  })
  // ESCO v1.2.1's skills_en.csv lists some skills twice, word for word.
  it("keeps a skill listed twice in the file once", () => {
    const twice = [...skills, skills[0]!]
    expect(
      escoHealthSkills({ skills: twice, relations, occupations, research })
    ).toHaveLength(2)
  })
})
