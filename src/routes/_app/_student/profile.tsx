import { createFileRoute } from "@tanstack/react-router"
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Notice, SkelText } from "@/components/rh"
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
  registrationOptionsQuery,
} from "@/features/registration/registration.queries"
import { isAppError } from "@/lib/app-error"
import type { AcademicDraft } from "@/features/registration/academic-draft"

export const Route = createFileRoute("/_app/_student/profile")({
  staticData: { crumbs: ["My details"] },
  loader: ({ context: { queryClient } }) =>
    Promise.all([
      queryClient.ensureQueryData(registrationOptionsQuery),
      queryClient.ensureQueryData(myAcademicDetailsQuery),
    ]),
  head: () => ({ meta: [{ title: "My details · Research Hub" }] }),
  component: Profile,
  pendingComponent: ProfilePending,
})

/** The real form, empty, with its fields drawn as placeholders. */
function ProfilePending() {
  return (
    <PendingPage>
      <div className="auth-form app-page__narrow">
        <h1 className="auth-h">My details</h1>
        <p className="auth-sub">
          <SkelText>
            Your supervisor checks these against your student card.
          </SkelText>
        </p>
        <fieldset className="app-fieldset rh-skel-controls">
          <AcademicForm
            value={emptyDraft}
            onChange={() => {}}
            errors={{}}
            options={{ institutes: [], programs: [] }}
          />
        </fieldset>
        <div className="auth-actions">
          <span />
          <Button variant="primary">Save details</Button>
        </div>
      </div>
    </PendingPage>
  )
}

function Profile() {
  const { data: options } = useSuspenseQuery(registrationOptionsQuery)
  const { data: mine } = useSuspenseQuery(myAcademicDetailsQuery)
  const qc = useQueryClient()
  const [draft, setDraft] = useState<AcademicDraft>(
    mine.details ? draftFrom(mine.details) : emptyDraft
  )
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<{
    tone: "success" | "blocked"
    text: string
  } | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSave(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const r = checkDraft(draft)
    setNotice(null)
    if (!r.ok) return setErrors(r.issues)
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
      if (isAppError(err)) setErrors(err.issues)
      setNotice({
        tone: "blocked",
        text: isAppError(err)
          ? err.message
          : "Something went wrong. Try again.",
      })
    } finally {
      setBusy(false)
    }
  }

  return (
    <form onSubmit={onSave} className="auth-form app-page__narrow" noValidate>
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
          options={options}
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
