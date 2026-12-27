import { createFileRoute, redirect, useNavigate } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Checkbox, Notice } from "@/components/rh"
import { AuthLayout, scrollAuthToTop } from "@/components/app/auth-layout"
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
import { instituteChoiceQuery } from "@/features/registration/institute-choice.queries"
import {
  REGISTER_PITCH,
  RegistrationSteps,
  RegistrationTrack,
} from "@/features/registration/registration-steps"
import {
  checkDirectoryDraft,
  clearDirectoryErrors,
  emptyDirectoryDraft,
} from "@/features/tags/directory-draft"
import { DirectoryFields } from "@/features/tags/directory-fields"
import { useSaveDirectoryProfile } from "@/features/tags/tags.mutations"
import { isAppError } from "@/lib/app-error"
import { requireSignedIn } from "@/lib/guards"
import { useFormErrors } from "@/lib/form-errors"
import type { AcademicDraft } from "@/features/registration/academic-draft"
import type { DirectoryDraft } from "@/features/tags/directory-draft"
import type { Tag } from "@/domain/tags"

export const Route = createFileRoute("/register/academic")({
  beforeLoad: async ({ context, location }) => {
    const session = await requireSignedIn(context, location)
    if (!hasRole(session, "student")) throw redirect({ to: "/" })
    return { session }
  },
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

/** The second half of the form, headed like the sections above it. */
function WorkSection({ children }: { children: React.ReactNode }) {
  return (
    <div className="sect">
      <div className="sect-h">
        <h3>What you work on</h3>
      </div>
      {children}
    </div>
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
          <AcademicForm value={emptyDraft} onChange={() => {}} errors={{}} />
          <WorkSection>
            <DirectoryFields
              value={emptyDirectoryDraft}
              onChange={() => {}}
              errors={{}}
              showListed={false}
            />
          </WorkSection>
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

const names = (tags: Array<Tag>) => tags.map((t) => t.name).join(", ")

function RegisterAcademic() {
  const { session } = Route.useRouteContext()
  const navigate = useNavigate()
  const saveDirectory = useSaveDirectoryProfile()
  const [draft, setDraft] = useState<AcademicDraft>(emptyDraft)
  const [directory, setDirectory] =
    useState<DirectoryDraft>(emptyDirectoryDraft)
  const [errors, setErrors, failWith] = useFormErrors()
  const [step, setStep] = useState<"form" | "confirm">("form")
  const [matches, setMatches] = useState(false)
  const [notice, setNotice] = useState<string | null>(null)
  const { data: choice } = useQuery(instituteChoiceQuery(draft.instituteId))
  const [busy, setBusy] = useState(false)

  function onContinue(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const r = checkDraft(draft)
    const d = checkDirectoryDraft(directory)
    if (!r.ok || !d.ok)
      return failWith({
        ...(r.ok ? {} : r.issues),
        ...(d.ok ? {} : d.issues),
      })
    setErrors({})
    setStep("confirm")
    scrollAuthToTop()
  }

  async function onCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const r = checkDraft(draft)
    const d = checkDirectoryDraft(directory)
    if (!r.ok || !d.ok) return setStep("form")
    setBusy(true)
    setNotice(null)
    try {
      const { limited } = await saveAcademicFn({ data: r.input })
      await saveDirectory(d.input)
      await navigate({ to: "/register/done", search: { limited } })
    } catch (err) {
      const issues = isAppError(err) ? err.issues : {}
      if (Object.keys(issues).length) {
        failWith(issues)
        setStep("form")
      } else {
        setNotice(
          isAppError(err) ? err.message : "Something went wrong. Try again."
        )
        failWith({})
      }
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
          />
          <WorkSection>
            <DirectoryFields
              value={directory}
              onChange={(next) => {
                setErrors(clearDirectoryErrors(errors, directory, next))
                setDirectory(next)
              }}
              errors={errors}
              showListed={false}
            />
          </WorkSection>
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
            rows={academicRows(draft, choice)}
          />
          <ReviewList
            title="What you work on"
            action={
              <Button variant="link" size="sm" onClick={() => setStep("form")}>
                Edit
              </Button>
            }
            rows={[
              ["Research interests", names(directory.interests) || "Not given"],
              ["Skills", names(directory.skills) || "Not given"],
            ]}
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
              label={
                <span data-required="">
                  These details match my student card
                </span>
              }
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
