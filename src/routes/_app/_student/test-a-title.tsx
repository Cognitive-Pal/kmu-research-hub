import { createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { z } from "zod"
import { Field, KeywordInput, Panel, TextArea } from "@/components/rh"
import { SimilarityReport } from "@/components/app/similarity-report"
import { testTitleFn } from "@/features/research/research.functions"
import { useDebouncedCheck } from "@/hooks/use-debounced-check"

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
  const check = useDebouncedCheck(form, (data) => testTitleFn({ data }))
  const result = check.result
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
      <div className="sub-grid">
        <Panel>
          <div className="sub-form">
            <Field label="Title" htmlFor="title" className="sub-title">
              <TextArea
                id="title"
                rows={2}
                value={form.title}
                onChange={(e) =>
                  setForm((f) => ({ ...f, title: e.target.value }))
                }
              />
            </Field>
            <Field label="Keywords" htmlFor="keywords" optional>
              <KeywordInput
                id="keywords"
                onChange={(keywords) => setForm((f) => ({ ...f, keywords }))}
              />
            </Field>
          </div>
        </Panel>
        <Panel
          className="sub-check"
          flush
          title="Similarity check"
          action={
            check.pending ? (
              <span className="sub-check__meta">Checking…</span>
            ) : null
          }
        >
          {result ? (
            <SimilarityReport check={result} rules={result.rules} />
          ) : (
            <p className="sub-check__empty">
              {check.error ?? "Write at least 10 characters of your title."}
            </p>
          )}
        </Panel>
      </div>
    </>
  )
}
