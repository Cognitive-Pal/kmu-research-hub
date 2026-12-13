import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Field,
  KeywordInput,
  Notice,
  Person,
  PersonSkeleton,
  SAMPLE,
  Select,
  SkelFill,
  SkelText,
  TextArea,
} from "@/components/rh"
import { DESIGNATIONS, supervisorProfileInput } from "@/domain/staff"
import { saveSupervisorProfileFn } from "@/features/onboarding/onboarding.functions"
import { onboardingKeys } from "@/features/onboarding/onboarding.queries"
import { formError } from "@/lib/form-error"
import type { SupervisorProfile } from "@/features/onboarding/onboarding.queries"

const PLACES = ["4", "6", "8", "10", "12"]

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
  secondary,
  submitLabel,
  onSaved,
}: {
  saved: SupervisorProfile
  secondary?: React.ReactNode
  submitLabel: string
  onSaved: () => void | Promise<void>
}) {
  const qc = useQueryClient()
  const [form, setForm] = useState({
    designation: saved.designation,
    expertise: saved.expertise,
    placesPerSession: String(saved.placesPerSession),
    bio: saved.bio,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice(null)
    const r = supervisorProfileInput.safeParse(form)
    if (!r.success) {
      const issues: Record<string, string> = {}
      for (const i of r.error.issues) issues[String(i.path[0])] ??= i.message
      return setErrors(issues)
    }
    setErrors({})
    setBusy(true)
    try {
      await saveSupervisorProfileFn({ data: r.data })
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
            hint={`Institute: ${saved.instituteCode}, from the faculty list.`}
            error={errors.designation}
          >
            <Select
              id="designation"
              value={form.designation}
              options={withValue(DESIGNATIONS, form.designation)}
              onValueChange={(v) => setForm({ ...form, designation: v })}
            />
          </Field>
          <Field
            label="Areas of expertise"
            htmlFor="expertise"
            count={`${form.expertise.length} of 6`}
            hint="Students search supervisors by these. Press Enter after each."
            error={errors.expertise}
          >
            <KeywordInput
              id="expertise"
              keywords={form.expertise}
              placeholder="Type an area, press Enter"
              onChange={(expertise) => setForm({ ...form, expertise })}
            />
          </Field>
          <Field
            label="Students per session"
            htmlFor="places"
            hint="When full, you are greyed out in the list."
          >
            <Select
              id="places"
              value={form.placesPerSession}
              options={withValue(PLACES, form.placesPerSession)}
              onValueChange={(v) => setForm({ ...form, placesPerSession: v })}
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
            {form.expertise.length ? (
              <div className="exp">
                {form.expertise.map((k) => (
                  <span key={k} className="rh-tag rh-tag--static">
                    {k}
                  </span>
                ))}
              </div>
            ) : null}
            {form.bio ? <p className="seen-bio">{form.bio}</p> : null}
            <div className="places">
              <span>Places this session</span>
              <b className="tnum">
                {form.placesPerSession} of {form.placesPerSession} open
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
        <Field
          label="Designation"
          hint={<SkelText>Institute: IPMR, from the faculty list.</SkelText>}
        >
          <Select options={[]} value="" />
        </Field>
        <Field
          label="Areas of expertise"
          count={<SkelText>0 of 6</SkelText>}
          hint="Students search supervisors by these. Press Enter after each."
        >
          <KeywordInput keywords={[]} onChange={() => {}} />
        </Field>
        <Field
          label="Students per session"
          hint="When full, you are greyed out in the list."
        >
          <Select options={[]} value="" />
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
