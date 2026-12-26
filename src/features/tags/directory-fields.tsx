import { useQueryClient } from "@tanstack/react-query"
import { useMemo } from "react"
import { Checkbox, Field, TagPicker } from "@/components/rh"
import { tagSearchQuery } from "./tags.queries"
import type { DirectoryDraft } from "./directory-draft"
import type { TagKind } from "@/domain/tags"

/** A picker's search, kept stable so the picker does not search again on every render. */
function useTagSearch(kind: TagKind) {
  const qc = useQueryClient()
  return useMemo(
    () => (q: string) => qc.fetchQuery(tagSearchQuery(kind, q)),
    [qc, kind]
  )
}

/** Research interests, skills and, on profile pages, the directory switch. */
export function DirectoryFields({
  value,
  onChange,
  errors,
  showListed = true,
}: {
  value: DirectoryDraft
  onChange: (next: DirectoryDraft) => void
  errors: Record<string, string>
  showListed?: boolean
}) {
  const searchInterests = useTagSearch("interest")
  const searchSkills = useTagSearch("skill")
  return (
    <>
      <Field
        label="Research interests"
        htmlFor="interests"
        optional
        hint="Topics you want to work on. Type your own or pick a suggestion."
        error={errors.interests}
      >
        <TagPicker
          id="interests"
          value={value.interests}
          onChange={(interests) => onChange({ ...value, interests })}
          search={searchInterests}
          invalid={!!errors.interests}
          aria-describedby={
            errors.interests ? "interests-err" : "interests-hint"
          }
        />
      </Field>
      <Field
        label="Skills"
        htmlFor="skills"
        optional
        hint="Methods and abilities you bring, such as a lab technique or a statistics tool."
        error={errors.skills}
      >
        <TagPicker
          id="skills"
          value={value.skills}
          onChange={(skills) => onChange({ ...value, skills })}
          search={searchSkills}
          invalid={!!errors.skills}
          aria-describedby={errors.skills ? "skills-err" : "skills-hint"}
        />
      </Field>
      {showListed ? (
        <Field hint="People find you here once you add an interest and a skill. When off, nobody can find or message you.">
          <Checkbox
            label="Show me in the public directory"
            checked={value.listed}
            onChange={(listed) => onChange({ ...value, listed })}
          />
        </Field>
      ) : null}
    </>
  )
}
