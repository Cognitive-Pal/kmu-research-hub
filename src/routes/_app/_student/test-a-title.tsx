import { createFileRoute } from "@tanstack/react-router"
import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import {
  Button,
  DEFAULT_BAND_RULES,
  Field,
  KeywordInput,
  Panel,
  TextArea,
} from "@/components/rh"
import { CheckPanel } from "@/components/app/check-panel"
import { newResearchOptionsQuery } from "@/features/research/research.queries"
import { testTitleFn } from "@/features/research/research.functions"
import { useTitleCheck } from "@/hooks/use-title-check"
import { useShowFirstError } from "@/lib/form-errors"
import { onEnter } from "@/lib/on-enter"
import type { FormEvent } from "react"

const EMPTY =
  "Write your title, then press Check title. It is compared with every thesis KMU has."

/** The check on its own: nothing is saved except the check itself. */
export const Route = createFileRoute("/_app/_student/test-a-title")({
  staticData: { crumbs: ["Test title similarity"] },
  // A record page's "Check a similar idea" link prefills the title.
  validateSearch: z.object({
    title: z.string().max(400).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Test title similarity · Research Hub" }] }),
  component: TestATitle,
})

function TestATitle() {
  const { title = "" } = Route.useSearch()
  const [form, setForm] = useState({ title, keywords: [] as Array<string> })
  const [titleError, setTitleError] = useState<string | null>(null)
  const showFirstError = useShowFirstError()
  const check = useTitleCheck(form, (data) => testTitleFn({ data }))

  const { data: options } = useQuery(newResearchOptionsQuery)
  // Submitting needs a title that passed as it now stands, and no research already open.
  const canSubmit =
    check.result !== null &&
    check.result.band !== "blocked" &&
    !check.stale &&
    !check.pending &&
    !check.error &&
    options?.activeResearchId === null

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    const problem = check.run()
    setTitleError(problem)
    if (problem) showFirstError()
  }

  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Test title similarity</h1>
          <p>
            See how close an idea is to research KMU already has. Nothing is
            sent to anyone.
          </p>
        </div>
      </div>
      <div className="sub-grid sub-grid--sticky">
        <Panel>
          <form className="sub-form" onSubmit={submit} noValidate>
            <Field
              label="Title"
              htmlFor="title"
              className="sub-title"
              hint="Press Enter or Check title to run the check."
              error={titleError}
            >
              <TextArea
                id="title"
                rows={2}
                maxLength={300}
                value={form.title}
                invalid={Boolean(titleError)}
                aria-describedby={titleError ? "title-err" : "title-hint"}
                onKeyDown={onEnter(() => submit())}
                onChange={(e) => {
                  setTitleError(null)
                  setForm((f) => ({ ...f, title: e.target.value }))
                }}
              />
            </Field>
            <Field
              label="Keywords"
              htmlFor="keywords"
              optional
              hint="Press Enter after each keyword."
            >
              <KeywordInput
                id="keywords"
                onChange={(keywords) => setForm((f) => ({ ...f, keywords }))}
              />
            </Field>
            <div className="sub-actions">
              <Button
                type="submit"
                variant="primary"
                icon="search"
                loading={check.pending}
              >
                {check.pending ? "Checking…" : "Check title"}
              </Button>
            </div>
          </form>
        </Panel>
        <CheckPanel
          check={check}
          rules={check.result?.rules ?? DEFAULT_BAND_RULES}
          empty={EMPTY}
          onRetry={() => submit()}
          footer={
            canSubmit ? (
              <Button
                variant="primary"
                iconRight="arrow-right"
                link={{
                  to: "/my-research/new",
                  search: {
                    title: form.title.trim(),
                    keywords: form.keywords.length ? form.keywords : undefined,
                  },
                }}
              >
                Submit this title
              </Button>
            ) : null
          }
        />
      </div>
    </>
  )
}
