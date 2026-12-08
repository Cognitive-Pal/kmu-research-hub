import { useNavigate } from "@tanstack/react-router"
import { useState } from "react"
import {
  Button,
  Field,
  Icon,
  KeywordInput,
  Notice,
  Panel,
  SkelFill,
  SkelText,
  TextArea,
} from "@/components/rh"
import {
  SimilarityReport,
  SimilarityReportSkeleton,
} from "@/components/app/similarity-report"
import { useDebouncedCheck } from "@/hooks/use-debounced-check"
import { isAppError } from "@/lib/app-error"
import { checkTitleFn } from "./research.functions"
import {
  useResendAfterRevision,
  useSaveDraft,
  useSendToSupervisor,
} from "./research.mutations"
import { SupervisorPicker, SupervisorPickerSkeleton } from "./supervisor-picker"
import type { ResearchView, SupervisorOption } from "./research.queries"
import type { ClientRules } from "@/domain/rules"
import type { ReactNode } from "react"

type Check = Awaited<ReturnType<typeof checkTitleFn>>
type Form = { title: string; keywords: Array<string>; abstract: string }

const words = (s: string) => s.trim().split(/\s+/).filter(Boolean).length
const timeFmt = new Intl.DateTimeFormat("en-GB", {
  hour: "numeric",
  minute: "2-digit",
})

/**
 * The idea form with the live check beside it (below on a phone). A new or declined idea
 * goes to a chosen supervisor; a revised one goes back to the supervisor who asked.
 */
const EMPTY_CHECK =
  "Write at least 10 characters of your title. The check runs as you type and compares it with every thesis KMU has."

/** The editor while it loads. A new idea has an empty check; a draft has a report. */
export function ResearchEditorSkeleton({ mode }: { mode: "new" | "draft" }) {
  const field = (control: ReactNode) => <SkelFill block>{control}</SkelFill>
  return (
    <div className="sub-grid">
      <Panel>
        <div className="sub-form">
          <Field
            label="Proposed title"
            count={<SkelText>0 words</SkelText>}
            className="sub-title"
            hint="Name the intervention, the condition and the population."
          >
            {field(<TextArea rows={2} />)}
          </Field>
          <Field
            label="Keywords"
            count={<SkelText>0 of 6</SkelText>}
            hint={<SkelText>Add 3 to 6. Press Enter after each.</SkelText>}
          >
            {field(<KeywordInput keywords={[]} onChange={() => {}} />)}
          </Field>
          <Field
            label="Abstract"
            count={<SkelText>0 / 2,000</SkelText>}
            hint="Aim, population, study design and main outcome."
          >
            {field(<TextArea rows={6} />)}
          </Field>
          <SupervisorPickerSkeleton />
          <div className="sub-foot">
            <p>
              <SkelText>Not saved yet</SkelText>
            </p>
            <div>
              <Button>Save draft</Button>
              <SkelFill>
                <Button variant="primary" iconRight="arrow-right">
                  Send to supervisor
                </Button>
              </SkelFill>
            </div>
          </div>
        </div>
      </Panel>
      <Panel className="sub-check" flush title="Similarity check">
        {mode === "draft" ? (
          <SimilarityReportSkeleton />
        ) : (
          <p className="sub-check__empty">{EMPTY_CHECK}</p>
        )}
      </Panel>
    </div>
  )
}

export function ResearchEditor({
  mode,
  view,
  supervisors,
  rules,
}: {
  mode: "new" | "draft" | "revision"
  view?: ResearchView
  supervisors: Array<SupervisorOption>
  rules: ClientRules
}) {
  const navigate = useNavigate()
  const [form, setForm] = useState<Form>({
    title: view?.research.title ?? "",
    keywords: view?.research.keywords ?? [],
    abstract: view?.research.abstract ?? "",
  })
  const [saved, setSaved] = useState({
    researchId: view?.research.id,
    version: view?.research.version,
    at: null as Date | null,
    dirty: false,
  })
  const [supervisorId, setSupervisorId] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const save = useSaveDraft()
  const send = useSendToSupervisor()
  const resend = useResendAfterRevision()

  const check = useDebouncedCheck<Check>(
    form,
    (input) =>
      checkTitleFn({ data: { ...input, researchId: saved.researchId } }),
    { initial: view?.check ?? null }
  )
  const result = check.result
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
      setErrors(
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

  const onSend = () =>
    run(async () => {
      if (mode !== "revision" && !supervisorId) {
        setErrors({ supervisorId: "Choose a supervisor." })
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
            count={`${words(form.title)} words`}
            className="sub-title"
            hint="Name the intervention, the condition and the population."
            error={errors.title}
          >
            <TextArea
              id="title"
              rows={2}
              value={form.title}
              invalid={Boolean(errors.title)}
              onChange={(e) => change({ title: e.target.value })}
            />
          </Field>
          <Field
            label="Keywords"
            htmlFor="keywords"
            count={`${form.keywords.length} of ${rules.keywordsMax}`}
            hint={`Add ${rules.keywordsMin} to ${rules.keywordsMax}. Press Enter after each.`}
            error={errors.keywords}
          >
            <KeywordInput
              id="keywords"
              keywords={form.keywords}
              max={rules.keywordsMax}
              onChange={(keywords) => change({ keywords })}
            />
          </Field>
          <Field
            label="Abstract"
            htmlFor="abstract"
            count={`${form.abstract.length.toLocaleString("en")} / 2,000`}
            hint="Aim, population, study design and main outcome."
            error={errors.abstract}
          >
            <TextArea
              id="abstract"
              rows={6}
              value={form.abstract}
              invalid={Boolean(errors.abstract)}
              onChange={(e) => change({ abstract: e.target.value })}
            />
          </Field>
          {mode === "revision" ? null : (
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
              {saved.at
                ? `Draft saved at ${timeFmt.format(saved.at)}`
                : saved.researchId
                  ? "Draft saved"
                  : "Not saved yet"}
            </p>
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
          </div>
        </div>
      </Panel>
      <Panel
        className="sub-check"
        flush
        title="Similarity check"
        action={
          <span className="sub-check__meta" aria-live="polite">
            {check.pending ? (
              "Checking…"
            ) : result ? (
              <>
                <Icon name="check" />
                Checked
              </>
            ) : null}
          </span>
        }
      >
        {result ? (
          <SimilarityReport check={result} rules={rules} />
        ) : (
          <p className="sub-check__empty">{check.error ?? EMPTY_CHECK}</p>
        )}
      </Panel>
    </div>
  )
}
