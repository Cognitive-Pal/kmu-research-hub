import { useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import {
  Button,
  Field,
  KeywordInput,
  Notice,
  Panel,
  SkelText,
  TextArea,
} from "@/components/rh"
import { CheckPanel } from "@/components/app/check-panel"
import { CoAuthorsField } from "@/features/team/co-authors-field"
import { useInviteCoAuthors } from "@/features/team/team.mutations"
import { useTitleCheck } from "@/hooks/use-title-check"
import { researchInput } from "@/domain/research"
import { isAppError, toAppError } from "@/lib/app-error"
import { onEnter } from "@/lib/on-enter"
import { useFormErrors } from "@/lib/form-errors"
import { checkTitleFn } from "./research.functions"
import {
  useResendAfterRevision,
  useSaveDraft,
  useSendToSupervisor,
} from "./research.mutations"
import { SupervisorPicker } from "./supervisor-picker"
import type { FoundStudent } from "@/features/team/team.queries"
import type { ResearchView, SupervisorOption } from "./research.queries"
import type { ClientRules } from "@/domain/rules"

type Check = Awaited<ReturnType<typeof checkTitleFn>>
type Form = { title: string; keywords: Array<string>; abstract: string }

const wordCount = (s: string) => {
  const n = s.trim().split(/\s+/).filter(Boolean).length
  return `${n} ${n === 1 ? "word" : "words"}`
}
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
})

const EMPTY_CHECK =
  "Write your title, then press Check title. It is compared with every thesis KMU has."

/**
 * The idea form with the live check beside it (below on a phone). A new or declined idea
 * goes to a chosen supervisor; a revised one goes back to the supervisor who asked.
 */
export function ResearchEditor({
  mode,
  view,
  start,
  supervisors,
  rules,
}: {
  mode: "new" | "draft" | "revision"
  view?: ResearchView
  /** What a new idea opens with, such as a title that was just tested. */
  start?: { title?: string; keywords?: Array<string> }
  supervisors: Array<SupervisorOption>
  rules: ClientRules
}) {
  const navigate = useNavigate()
  const [form, setForm] = useState<Form>({
    title: view?.research.title ?? start?.title ?? "",
    keywords: view?.research.keywords ?? start?.keywords ?? [],
    abstract: view?.research.abstract ?? "",
  })
  const [saved, setSaved] = useState({
    researchId: view?.research.id,
    version: view?.research.version,
    at: null as Date | null,
    dirty: false,
  })
  const [supervisorId, setSupervisorId] = useState<string | null>(null)
  // Students to invite once the new research is saved.
  const [coAuthors, setCoAuthors] = useState<Array<FoundStudent>>([])
  const toInvite = coAuthors.length
  const inviting = toInvite > 0
  const [errors, setErrors, failWith] = useFormErrors()
  const [busy, setBusy] = useState(false)
  const save = useSaveDraft()
  const send = useSendToSupervisor()
  const resend = useResendAfterRevision()
  const invite = useInviteCoAuthors()

  const check = useTitleCheck<Check>(
    form,
    (input) =>
      checkTitleFn({ data: { ...input, researchId: saved.researchId } }),
    { initial: view?.check ?? null }
  )
  const result = check.result
  const runCheck = () => {
    const tooShort = check.run()
    if (tooShort) failWith({ ...errors, title: tooShort })
  }
  const blocked = result?.band === "blocked"
  const chosen = supervisors.find((s) => s.userId === supervisorId)
  const target =
    mode === "revision" ? view?.supervisorName : (chosen?.name ?? null)

  const change = (patch: Partial<Form>) => {
    setForm((f) => ({ ...f, ...patch }))
    setSaved((s) => ({ ...s, dirty: true }))
    setErrors((e) => {
      const next = { ...e }
      for (const k of Object.keys(patch)) delete next[k]
      return next
    })
  }

  async function persist() {
    if (saved.researchId && !saved.dirty) return saved.researchId
    const r = await save.mutateAsync({
      ...form,
      researchId: saved.researchId,
      expectedVersion: saved.version,
    })
    setSaved({ ...r, at: new Date(), dirty: false })
    return r.researchId
  }

  async function run(action: () => Promise<void>) {
    setBusy(true)
    setErrors({})
    try {
      await action()
    } catch (err) {
      failWith(
        isAppError(err)
          ? { _: err.message, ...err.issues }
          : { _: "Something went wrong. Try again." }
      )
    } finally {
      setBusy(false)
    }
  }

  const onSave = () =>
    run(async () => {
      await persist()
    })

  /** A group sends once every co-author has answered, so saving invites them and opens the research. */
  const onInvite = () =>
    run(async () => {
      const researchId = await persist()
      await invite.mutateAsync({
        researchId,
        userIds: coAuthors.map((s) => s.userId),
      })
      await navigate({ to: "/my-research/$id", params: { id: researchId } })
    })

  const onSend = () =>
    run(async () => {
      // Show every missing field at once, before anything is saved or sent.
      const parsed = researchInput(rules).safeParse(form)
      const missing: Record<string, string> = parsed.success
        ? {}
        : toAppError(parsed.error).issues
      if (mode !== "revision" && !supervisorId)
        missing.supervisorId = "Choose a supervisor."
      if (Object.keys(missing).length) {
        failWith(missing)
        return
      }
      const researchId = await persist()
      if (mode === "revision") await resend.mutateAsync({ researchId })
      else await send.mutateAsync({ researchId, supervisorId: supervisorId! })
      await navigate({ to: "/my-research/$id", params: { id: researchId } })
    })

  const sendLabel = !target
    ? "Send to supervisor"
    : blocked
      ? `Ask ${target} for permission`
      : mode === "revision"
        ? `Send the revised title to ${target}`
        : `Send to ${target}`
  const top = result?.matches[0]

  return (
    <div className="sub-grid">
      <Panel>
        <div className="sub-form">
          {mode === "revision" && view?.research.revisionNote ? (
            <Notice
              tone="review"
              title={`${target ?? "Your supervisor"} asks for a revision`}
            >
              {view.research.revisionNote}
            </Notice>
          ) : null}
          {view?.declineReason ? (
            <Notice
              tone="info"
              title={`${view.declineReason.by} declined the request`}
            >
              {view.declineReason.reason} Choose another supervisor, or change
              the idea and send it again.
            </Notice>
          ) : null}
          <Field
            label="Proposed title"
            htmlFor="title"
            count={wordCount(form.title)}
            className="sub-title"
            hint="Name the intervention, the condition and the population."
            error={errors.title}
          >
            <TextArea
              id="title"
              rows={2}
              value={form.title}
              maxLength={300}
              invalid={Boolean(errors.title)}
              aria-describedby={errors.title ? "title-err" : "title-hint"}
              onKeyDown={onEnter(runCheck)}
              onChange={(e) => change({ title: e.target.value })}
            />
          </Field>
          <Field
            label="Keywords"
            htmlFor="keywords"
            count={`${form.keywords.length} of ${rules.keywordsMax}`}
            optional={!rules.keywordsMin}
            hint={
              rules.keywordsMin
                ? `Add ${rules.keywordsMin} to ${rules.keywordsMax}. Press Enter after each.`
                : `Add up to ${rules.keywordsMax}. Press Enter after each.`
            }
            error={errors.keywords}
          >
            <KeywordInput
              id="keywords"
              keywords={form.keywords}
              max={rules.keywordsMax}
              onChange={(keywords) => change({ keywords })}
            />
          </Field>
          <div className="sub-actions sub-actions--start">
            <Button icon="search" onClick={runCheck} loading={check.pending}>
              {check.pending ? "Checking…" : "Check title"}
            </Button>
          </div>
          <Field
            label="Abstract"
            htmlFor="abstract"
            optional
            count={`${form.abstract.length.toLocaleString("en")} / 2,000`}
            hint="Aim, population, study design and main outcome."
            error={errors.abstract}
          >
            <TextArea
              id="abstract"
              rows={6}
              value={form.abstract}
              maxLength={2000}
              invalid={Boolean(errors.abstract)}
              aria-describedby={
                errors.abstract ? "abstract-err" : "abstract-hint"
              }
              onChange={(e) => change({ abstract: e.target.value })}
            />
          </Field>
          {mode === "new" ? (
            <CoAuthorsField
              placesLeft={rules.maxStudents - 1}
              chosen={coAuthors}
              onChange={setCoAuthors}
              hint="Working in a group? Search by registration number or full 13-digit CNIC. They get an invitation when you save."
            />
          ) : null}
          {inviting ? (
            <Notice tone="info" title="Send after your co-authors answer">
              Saving invites{" "}
              {toInvite === 1 ? "your co-author" : `${toInvite} co-authors`} by
              email. Once each has joined or declined, choose your supervisor
              and send.
            </Notice>
          ) : mode === "revision" ? null : (
            <SupervisorPicker
              options={supervisors}
              value={supervisorId}
              onChange={(id) => {
                setSupervisorId(id)
                setErrors(({ supervisorId: _, ...rest }) => rest)
              }}
              error={errors.supervisorId}
            />
          )}
          {result?.band === "review" && top ? (
            <Notice tone="review" title="Similar research exists">
              Your idea is {result.overall}% similar to{" "}
              {top.year ? `a ${top.year} thesis` : "a past thesis"}. You can
              still send it. Say in your abstract what is different, such as the
              population, setting or follow-up.
            </Notice>
          ) : null}
          {blocked ? (
            <Notice tone="blocked" title="Very similar research exists">
              Your supervisor must give permission before this title can be
              approved. Say in your abstract what is different.
            </Notice>
          ) : null}
          {errors._ ? <Notice tone="blocked">{errors._}</Notice> : null}
          <div className="sub-foot">
            <p>
              <SkelText>
                {saved.at
                  ? `Draft saved at ${timeFmt.format(saved.at)}`
                  : saved.researchId
                    ? "Draft saved"
                    : "Not saved yet"}
              </SkelText>
            </p>
            {inviting ? (
              <div>
                <Button
                  variant="primary"
                  iconRight="arrow-right"
                  onClick={onInvite}
                  loading={busy}
                >
                  {toInvite === 1
                    ? "Save and invite your co-author"
                    : `Save and invite ${toInvite} co-authors`}
                </Button>
              </div>
            ) : (
              <div>
                <Button onClick={onSave} loading={busy && save.isPending}>
                  Save draft
                </Button>
                <Button
                  variant="primary"
                  iconRight="arrow-right"
                  onClick={onSend}
                  loading={busy && !save.isPending}
                  disabled={busy}
                >
                  {sendLabel}
                </Button>
              </div>
            )}
          </div>
        </div>
      </Panel>
      <CheckPanel
        check={check}
        rules={rules}
        empty={EMPTY_CHECK}
        onRetry={runCheck}
      />
    </div>
  )
}
