import { createFileRoute, useNavigate } from "@tanstack/react-router"
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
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
import { PendingPage } from "@/components/app/route-states"
import { AuthLayout } from "@/components/app/auth-layout"
import { DESIGNATIONS, supervisorProfileInput } from "@/domain/staff"
import { saveSupervisorProfileFn } from "@/features/onboarding/onboarding.functions"
import {
  onboardingKeys,
  supervisorProfileQuery,
} from "@/features/onboarding/onboarding.queries"
import {
  SUPERVISOR_PITCH,
  SupervisorTrack,
} from "@/features/onboarding/supervisor-track"
import { requireRoleRoute } from "@/lib/guards"
import { isAppError } from "@/lib/app-error"

export const Route = createFileRoute("/onboarding/profile")({
  beforeLoad: ({ context, location }) =>
    requireRoleRoute(context, location, ["supervisor"]),
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(supervisorProfileQuery),
  head: () => ({ meta: [{ title: "Your profile · Research Hub" }] }),
  component: SupervisorProfile,
  pendingComponent: SupervisorProfilePending,
})

const PLACES = ["4", "6", "8", "10", "12"]

const INTRO =
  "Students read this when they choose a supervisor. You can change it later."

/** The real form, empty, with its fields and the preview drawn as placeholders. */
function SupervisorProfilePending() {
  return (
    <AuthLayout
      pitch={SUPERVISOR_PITCH}
      side={<SupervisorTrack via="invitation" current="profile" />}
      wide
    >
      <PendingPage>
        <h1 className="auth-h">Tell students about your work</h1>
        <p className="auth-sub">{INTRO}</p>
        <div className="prof">
          <div className="prof-form rh-skel-controls">
            <Field
              label="Designation"
              hint={
                <SkelText>Institute: IPMR, from the faculty list.</SkelText>
              }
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
              <SkelFill>
                <Button variant="quiet">Skip for now</Button>
              </SkelFill>
              <SkelFill>
                <Button variant="primary">Save and open requests</Button>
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
      </PendingPage>
    </AuthLayout>
  )
}

function SupervisorProfile() {
  const { data: saved } = useSuspenseQuery(supervisorProfileQuery)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState({
    designation: saved.designation,
    expertise: saved.expertise,
    placesPerSession: String(saved.placesPerSession),
    bio: saved.bio,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const designations = DESIGNATIONS.includes(form.designation)
    ? DESIGNATIONS
    : [...DESIGNATIONS, form.designation]
  const places = PLACES.includes(form.placesPerSession)
    ? PLACES
    : [...PLACES, form.placesPerSession]
  const home = () => navigate({ to: "/supervisor" })

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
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
      await home()
    } catch (err) {
      setErrors(
        isAppError(err)
          ? { ...err.issues, _: err.message }
          : { _: "Something went wrong. Try again." }
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout
      pitch={SUPERVISOR_PITCH}
      side={<SupervisorTrack via="invitation" current="profile" />}
      wide
    >
      <h1 className="auth-h">Tell students about your work</h1>
      <p className="auth-sub">{INTRO}</p>
      {errors._ && <Notice tone="blocked">{errors._}</Notice>}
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
              options={designations}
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
              options={places}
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
            <Button variant="quiet" onClick={home}>
              {saved.completed ? "Cancel" : "Skip for now"}
            </Button>
            <Button variant="primary" type="submit" loading={busy}>
              {saved.completed ? "Save profile" : "Save and open requests"}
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
    </AuthLayout>
  )
}
