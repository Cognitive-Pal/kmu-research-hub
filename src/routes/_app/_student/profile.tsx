import { createFileRoute } from "@tanstack/react-router"
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Notice, Panel } from "@/components/rh"
import { PendingPage } from "@/components/app/route-states"
import { AcademicForm } from "@/features/registration/academic-form"
import {
  checkDraft,
  clearChangedErrors,
  draftFrom,
  emptyDraft,
} from "@/features/registration/academic-draft"
import { saveAcademicFn } from "@/features/registration/registration.functions"
import {
  myAcademicDetailsQuery,
  registrationKeys,
} from "@/features/registration/registration.queries"
import { DirectoryForm } from "@/features/tags/directory-form"
import {
  EMPTY_DIRECTORY_PROFILE,
  myDirectoryProfileQuery,
} from "@/features/tags/tags.queries"
import { formError } from "@/lib/form-error"
import { useFormErrors } from "@/lib/form-errors"
import type { MyDirectoryProfile } from "@/features/tags/tags.queries"
import type { AcademicDraft } from "@/features/registration/academic-draft"
import type { AcademicDetails } from "@/features/registration/registration.queries"

export const Route = createFileRoute("/_app/_student/profile")({
  staticData: { crumbs: ["My details"] },
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(myAcademicDetailsQuery),
      queryClient.ensureQueryData(myDirectoryProfileQuery),
    ]),
  head: () => ({ meta: [{ title: "My details · Research Hub" }] }),
  component: ProfilePage,
  pendingComponent: ProfilePending,
})

const DIRECTORY_TITLE = "Research interests and skills"

/** The real forms, empty, with their fields drawn as placeholders. */
function ProfilePending() {
  return (
    <PendingPage>
      <ProfileView
        mine={{ details: null, locked: false }}
        directory={EMPTY_DIRECTORY_PROFILE}
      />
    </PendingPage>
  )
}

function ProfilePage() {
  const { data: mine } = useSuspenseQuery(myAcademicDetailsQuery)
  const { data: directory } = useSuspenseQuery(myDirectoryProfileQuery)
  return <ProfileView mine={mine} directory={directory} />
}

/** Two forms with their own save: a supervisor's check locks the first and never the second. */
function ProfileView({
  mine,
  directory,
}: {
  mine: AcademicDetails
  directory: MyDirectoryProfile
}) {
  return (
    <div className="app-page__narrow profile-stack">
      <AcademicDetailsForm mine={mine} />
      <Panel title={DIRECTORY_TITLE}>
        <DirectoryForm saved={directory} submitLabel="Save" />
      </Panel>
    </div>
  )
}

function AcademicDetailsForm({ mine }: { mine: AcademicDetails }) {
  const qc = useQueryClient()
  const [draft, setDraft] = useState<AcademicDraft>(
    mine.details ? draftFrom(mine.details) : emptyDraft
  )
  const [errors, setErrors, failWith] = useFormErrors()
  const [notice, setNotice] = useState<{
    tone: "success" | "blocked"
    text: string
  } | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const r = checkDraft(draft)
    setNotice(null)
    if (!r.ok) return failWith(r.issues)
    setErrors({})
    setBusy(true)
    try {
      await saveAcademicFn({ data: r.input })
      await Promise.all([
        qc.refetchQueries({ queryKey: ["session"] }),
        qc.invalidateQueries({ queryKey: registrationKeys.myDetails }),
        qc.invalidateQueries({ queryKey: registrationKeys.home }),
      ])
      setNotice({ tone: "success", text: "Your details are saved." })
    } catch (err) {
      const { issues, notice } = formError(err)
      failWith(issues)
      setNotice(notice ? { tone: "blocked", text: notice } : null)
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSave} className="auth-form" noValidate>
      <h1 className="auth-h">My details</h1>
      {mine.locked ? (
        <Notice tone="info" icon="lock">
          A supervisor has confirmed your details. Ask your institute admin to
          change them.
        </Notice>
      ) : (
        <p className="auth-sub">
          Your supervisor checks these against your student card.
        </p>
      )}
      {notice && <Notice tone={notice.tone}>{notice.text}</Notice>}
      <fieldset disabled={mine.locked} className="app-fieldset">
        <AcademicForm
          value={draft}
          onChange={(next) => {
            setErrors(clearChangedErrors(errors, draft, next))
            setDraft(next)
          }}
          errors={errors}
        />
      </fieldset>
      {!mine.locked && (
        <div className="auth-actions">
          <span />
          <Button variant="primary" type="submit" loading={busy}>
            Save details
          </Button>
        </div>
      )}
    </form>
  )
}
