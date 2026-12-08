import { createFileRoute } from "@tanstack/react-router"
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
import { testTitleFn } from "@/features/research/research.functions"
import { useTitleCheck } from "@/hooks/use-title-check"
import { onEnter } from "@/lib/on-enter"
import type { FormEvent } from "react"

const EMPTY =
  "Write your title, then press Check title. It is compared with every thesis KMU has."

/** The check on its own: nothing is saved except the check itself. */
export const Route = createFileRoute("/_app/_student/test-a-title")({
  staticData: { crumbs: ["Test a title"] },
  // A record page's "Check a similar idea" link prefills the title.
  validateSearch: z.object({
    title: z.string().max(400).optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Test a title · Research Hub" }] }),
  component: TestATitle,
})

function TestATitle() {
  const { title = "" } = Route.useSearch()
  const [form, setForm] = useState({ title, keywords: [] as Array<string> })
  const [titleError, setTitleError] = useState<string | null>(null)
  const check = useTitleCheck(form, (data) => testTitleFn({ data }))

  const submit = (e?: FormEvent) => {
    e?.preventDefault()
    setTitleError(check.run())
  }

  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Test a title</h1>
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
        />
      </div>
    </>
  )
}
