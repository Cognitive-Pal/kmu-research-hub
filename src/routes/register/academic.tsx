import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Checkbox, Notice } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { PendingPage } from "@/components/app/route-states"
import { ReviewList } from "@/components/app/review-list"
import { hasRole } from "@/domain/authz"
import { AcademicForm } from "@/features/registration/academic-form"
import {
  checkDraft,
  clearChangedErrors,
  emptyDraft,
} from "@/features/registration/academic-draft"
import { academicRows } from "@/features/registration/academic-summary"
import { saveAcademicFn } from "@/features/registration/registration.functions"
import { registrationOptionsQuery } from "@/features/registration/registration.queries"
import {
  REGISTER_PITCH,
  RegistrationSteps,
  RegistrationTrack,
} from "@/features/registration/registration-steps"
import { isAppError } from "@/lib/app-error"
import { requireSignedIn } from "@/lib/guards"
import type { AcademicDraft } from "@/features/registration/academic-draft"

export const Route = createFileRoute("/register/academic")({
  beforeLoad: async ({ context, location }) => {
    const session = await requireSignedIn(context, location)
    if (!hasRole(session, "student")) throw redirect({ to: "/" })
    return { session }
  },
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(registrationOptionsQuery),
  head: () => ({ meta: [{ title: "Your academic details · Research Hub" }] }),
  component: RegisterAcademic,
  pendingComponent: RegisterAcademicPending,
})

function FormIntro() {
  return (
    <>
      <h1 className="auth-h">Where do you study?</h1>
      <p className="auth-sub">
        Choose from the lists so your record matches KMU's. Grey fields fill in
        by themselves.
      </p>
    </>
  )
}

/** The form starts empty, so while the lists load it is shown as it will be. */
function RegisterAcademicPending() {
  return (
    <AuthLayout
      pitch={REGISTER_PITCH}
      side={<RegistrationTrack current={1} />}
      wide
    >
      <PendingPage>
        <RegistrationSteps current={1} />
        <div className="auth-form">
          <FormIntro />
          <AcademicForm
            value={emptyDraft}
            onChange={() => {}}
            errors={{}}
            options={{ institutes: [], programs: [] }}
          />
          <div className="auth-actions">
            <span />
            <Button variant="primary" iconRight="arrow-right">
              Continue
            </Button>
          </div>
        </div>
      </PendingPage>
    </AuthLayout>
  )
}

function RegisterAcademic() {
  const { session } = Route.useRouteContext()
  const { data: options } = useSuspenseQuery(registrationOptionsQuery)
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [draft, setDraft] = useState<AcademicDraft>(emptyDraft)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [step, setStep] = useState<"form" | "confirm">("form")
  const [matches, setMatches] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  function onContinue(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const r = checkDraft(draft)
    setErrors(r.ok ? {} : r.issues)
    if (r.ok) {
      setStep("confirm")
      window.scrollTo(0, 0)
    }
  }

  async function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const r = checkDraft(draft)
    if (!r.ok) return setStep("form")
    setBusy(true)
    setNotice(null)
    try {
      const { limited } = await saveAcademicFn({ data: r.input })
      await qc.refetchQueries({ queryKey: ["session"] })
      await navigate({ to: "/register/done", search: { limited } })
    } catch (err) {
      const issues = isAppError(err) ? err.issues : {}
      if (Object.keys(issues).length) {
        setErrors(issues)
        setStep("form")
      } else
        setNotice(
          isAppError(err) ? err.message : "Something went wrong. Try again."
        )
    } finally {
      setBusy(false)
    }
  }

  const current = step === "form" ? 1 : 2
  return (
    <AuthLayout
      pitch={REGISTER_PITCH}
      side={<RegistrationTrack current={current} />}
      wide
    >
      <RegistrationSteps current={current} />
      {step === "form" ? (
        <form onSubmit={onContinue} className="auth-form" noValidate>
          <FormIntro />
          <AcademicForm
            value={draft}
            onChange={(next) => {
              setErrors(clearChangedErrors(errors, draft, next))
              setDraft(next)
            }}
            errors={errors}
            options={options}
          />
          <div className="auth-actions">
            <span />
            <Button variant="primary" type="submit" iconRight="arrow-right">
              Continue
            </Button>
          </div>
        </form>
      ) : (
        <form onSubmit={onCreate} className="auth-form" noValidate>
          <h1 className="auth-h">Check your details</h1>
          <p className="auth-sub">
            When you send your research, your supervisor checks these against
            your student card.
          </p>
          {notice && <Notice tone="blocked">{notice}</Notice>}
          <ReviewList
            title="Academic details"
            action={
              <Button variant="link" size="sm" onClick={() => setStep("form")}>
                Edit
              </Button>
            }
            rows={academicRows(draft, options)}
          />
          <ReviewList
            title="Account"
            rows={[
              ["Name", session.name],
              ["Email", session.email],
            ]}
          />
          <div className="auth-actions">
            <Checkbox
              label="These details match my student card"
              checked={matches}
              onChange={setMatches}
            />
            <Button
              variant="primary"
              type="submit"
              disabled={!matches}
              loading={busy}
            >
              Create account
            </Button>
          </div>
        </form>
      )}
    </AuthLayout>
  )
}
