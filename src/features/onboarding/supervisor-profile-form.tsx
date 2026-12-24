import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Field,
  Notice,
  Person,
  PersonSkeleton,
  SAMPLE,
  Select,
  SkelFill,
  SkelText,
  TextArea,
  TextInput,
} from "@/components/rh"
import { DESIGNATIONS, supervisorProfileInput } from "@/domain/staff"
import { saveSupervisorProfileFn } from "@/features/onboarding/onboarding.functions"
import { onboardingKeys } from "@/features/onboarding/onboarding.queries"
import {
  checkDirectoryDraft,
  clearDirectoryErrors,
  emptyDirectoryDraft,
} from "@/features/tags/directory-draft"
import { DirectoryFields } from "@/features/tags/directory-fields"
import { useSaveDirectoryProfile } from "@/features/tags/tags.mutations"
import { formError } from "@/lib/form-error"
import type { SupervisorProfile } from "@/features/onboarding/onboarding.queries"
import type { DirectoryDraft } from "@/features/tags/directory-draft"
import type { MyDirectoryProfile } from "@/features/tags/tags.queries"

export const SUPERVISOR_PROFILE_INTRO =
  "Students read this when they choose a supervisor. You can change it later."

/** Keeps a saved value that is not in the fixed list selectable. */
function withValue(list: ReadonlyArray<string>, value: string): Array<string> {
  return list.includes(value) ? [...list] : [...list, value]
}

/**
 * The supervisor's profile form beside the card students see.
 * Used by onboarding and by the profile page in the supervisor area.
 */
export function SupervisorProfileForm({
  saved,
  savedDirectory,
  secondary,
  submitLabel,
  onSaved,
}: {
  saved: SupervisorProfile
  savedDirectory: MyDirectoryProfile
  secondary?: React.ReactNode
  submitLabel: string
  onSaved: () => void | Promise<void>
}) {
  const qc = useQueryClient()
  const saveDirectory = useSaveDirectoryProfile()
  const [form, setForm] = useState({
    designation: saved.designation,
    placesPerSession: String(saved.placesPerSession),
    bio: saved.bio,
  })
  const [directory, setDirectory] = useState<DirectoryDraft>(savedDirectory)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice(null)
    const r = supervisorProfileInput.safeParse(form)
    const d = checkDirectoryDraft(directory)
    if (!r.success || !d.ok) {
      const issues: Record<string, string> = d.ok ? {} : { ...d.issues }
      for (const i of r.error?.issues ?? [])
        issues[String(i.path[0])] ??= i.message
      return setErrors(issues)
    }
    setErrors({})
    setBusy(true)
    try {
      await saveSupervisorProfileFn({ data: r.data })
      await saveDirectory(d.input)
      await qc.invalidateQueries({ queryKey: onboardingKeys.supervisorProfile })
      await onSaved()
    } catch (err) {
      const failed = formError(err)
      setErrors(failed.issues)
      setNotice(failed.notice)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
      {notice && <Notice tone="blocked">{notice}</Notice>}
      <div className="prof">
        <form onSubmit={onSubmit} className="prof-form" noValidate>
          <Field
            label="Designation"
            htmlFor="designation"
            hint={`Institute: ${saved.instituteCode}.`}
            error={errors.designation}
          >
            <Select
              id="designation"
              value={form.designation}
              options={withValue(DESIGNATIONS, form.designation)}
              onValueChange={(v) => setForm({ ...form, designation: v })}
            />
          </Field>
          <DirectoryFields
            value={directory}
            onChange={(next) => {
              setErrors(clearDirectoryErrors(errors, directory, next))
              setDirectory(next)
            }}
            errors={errors}
          />
          <Field
            label="Students per session"
            htmlFor="places"
            hint="When full, you are greyed out in the list."
            error={errors.placesPerSession}
          >
            <TextInput
              id="places"
              inputMode="numeric"
              autoComplete="off"
              value={form.placesPerSession}
              invalid={!!errors.placesPerSession}
              aria-describedby={
                errors.placesPerSession ? "places-err" : undefined
              }
              onChange={(e) => {
                setForm({ ...form, placesPerSession: e.target.value })
                setErrors({ ...errors, placesPerSession: "" })
              }}
            />
          </Field>
          <Field
            label="A line about your research"
            htmlFor="bio"
            optional
            error={errors.bio}
          >
            <TextArea
              id="bio"
              rows={2}
              maxLength={200}
              value={form.bio}
              onChange={(e) => setForm({ ...form, bio: e.target.value })}
            />
          </Field>
          <div className="auth-actions">
            {secondary ?? <span />}
            <Button variant="primary" type="submit" loading={busy}>
              {submitLabel}
            </Button>
          </div>
        </form>
        <div className="seen">
          <span className="rh-overline">How students see you</span>
          <div className="seen-card">
            <Person
              name={saved.name}
              sub={`${form.designation} · ${saved.instituteCode}`}
            />
            {directory.interests.length ? (
              <div className="exp">
                {directory.interests.map((t) => (
                  <span key={t.id} className="rh-tag rh-tag--static">
                    {t.name}
                  </span>
                ))}
              </div>
            ) : null}
            {form.bio ? <p className="seen-bio">{form.bio}</p> : null}
            <div className="places">
              <span>Places this session</span>
              <b className="tnum">
                {form.placesPerSession || 0} of {form.placesPerSession || 0}{" "}
                open
              </b>
            </div>
          </div>
        </div>
      </div>
    </>
  )
}

/** The form, empty, with its fields and the preview drawn as placeholders. */
export function SupervisorProfileSkeleton({
  secondary,
  submitLabel,
}: {
  secondary?: string
  submitLabel: string
}) {
  return (
    <div className="prof">
      <div className="prof-form rh-skel-controls">
        <Field label="Designation" hint={<SkelText>Institute: IPMR.</SkelText>}>
          <Select options={[]} value="" />
        </Field>
        <DirectoryFields
          value={emptyDirectoryDraft}
          onChange={() => {}}
          errors={{}}
        />
        <Field
          label="Students per session"
          hint="When full, you are greyed out in the list."
        >
          <TextInput />
        </Field>
        <Field label="A line about your research" optional>
          <TextArea rows={2} />
        </Field>
        <div className="auth-actions">
          {secondary ? (
            <SkelFill>
              <Button variant="quiet">{secondary}</Button>
            </SkelFill>
          ) : (
            <span />
          )}
          <SkelFill>
            <Button variant="primary">{submitLabel}</Button>
          </SkelFill>
        </div>
      </div>
      <div className="seen">
        <span className="rh-overline">How students see you</span>
        <div className="seen-card">
          <PersonSkeleton
            name={SAMPLE.supervisor}
            sub="Assistant Professor · IPMR"
          />
          <div className="places">
            <span>Places this session</span>
            <b className="tnum">
              <SkelText>8 of 8 open</SkelText>
            </b>
          </div>
        </div>
      </div>
    </div>
  )
}
