import { useNavigate } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useCallback, useDeferredValue, useMemo, useState } from "react"
import { Button, Icon, Notice, Steps } from "@/components/rh"
import { readSpreadsheet } from "@/components/app/spreadsheet-reader"
import {
  MAX_ARCHIVE_ROWS,
  guessArchiveColumns,
  missingColumns,
} from "@/domain/archive"
import { adminInstituteQuery } from "@/features/supervisors/supervisors.queries"
import { isAppError } from "@/lib/app-error"
import { startArchiveImportFn } from "./archive.functions"
import { useImportRunner } from "./archive.mutations"
import { FilePicker } from "./file-picker"
import { ImportProgress } from "./import-progress"
import { rememberChoices } from "./saved-choices"
import { checkSheet } from "./sheet-check"
import { SheetTable } from "./sheet-table"
import type { ArchiveField } from "@/domain/archive"
import type { RowEdits } from "./archive-rows"

const STEPS = ["Upload file", "Check", "Import"]
const n = (x: number) => x.toLocaleString("en-US")

type Sheet = {
  /** New for each chosen file, so the table starts fresh. */
  id: number
  fileName: string
  headers: Array<string>
  rows: Array<Array<string>>
  rowNumbers: Array<number>
  firstColumn: number
}

export function ImportWizard({ instituteId }: { instituteId: string }) {
  const { data: institute } = useSuspenseQuery(adminInstituteQuery(instituteId))
  return <ImportWizardView instituteId={instituteId} institute={institute} />
}

/**
 * Upload, check, import. The columns are read from their headings. Nothing is written until the last step.
 * The first step does not need the institute, so a skeleton can draw it without one.
 */
export function ImportWizardView({
  instituteId,
  institute,
}: {
  instituteId: string
  institute: { code: string; name: string }
}) {
  const navigate = useNavigate()
  const runner = useImportRunner()
  const [step, setStep] = useState(0)
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [mapping, setMapping] = useState<Array<ArchiveField | null>>([])
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const [starting, setStarting] = useState(false)
  /** The copy to keep of each title repeated in the file, by normalised title. */
  const [keep, setKeep] = useState<Record<string, number>>({})
  const [edits, setEdits] = useState<RowEdits>({})

  // Checking a long file can take longer than a keystroke, so typing does not wait for it.
  const checkedEdits = useDeferredValue(edits)
  const checked = useMemo(
    () =>
      sheet &&
      checkSheet(sheet, mapping, { institute, keep, edits: checkedEdits }),
    [sheet, mapping, institute, keep, checkedEdits]
  )
  const added = checked?.checked.filter((r) => r.state !== "out").length ?? 0
  const leftOut = (checked?.checked.length ?? 0) - added

  const editCell = useCallback(
    (row: number, col: number, value: string | null) =>
      setEdits((all) => {
        const { [col]: _, ...own } = all[row] ?? {}
        return {
          ...all,
          [row]: value === null ? own : { ...own, [col]: value },
        }
      }),
    []
  )
  const keepCopy = useCallback(
    (key: string, row: number) => setKeep((k) => ({ ...k, [key]: row })),
    []
  )

  async function choose(file: File | undefined) {
    if (!file) return
    setError(null)
    setReading(true)
    try {
      const s = await readSpreadsheet(file)
      if (!s.rows.length)
        return setError("This file has no rows under the headings.")
      if (s.rows.length > MAX_ARCHIVE_ROWS)
        return setError(
          `This file has ${n(s.rows.length)} rows. Import at most ${n(MAX_ARCHIVE_ROWS)} at a time: split it into smaller files.`
        )
      const columns = guessArchiveColumns(s.headers)
      const missing = missingColumns(columns)
      if (missing.length) {
        setSheet(null)
        setStep(0)
        return setError(
          `We could not find a column for ${missing.join(" or ")} in ${file.name}. Use headings such as “Research title”, “Batch” and “Author name, CNIC, registration number” in the first row, then choose the file again.`
        )
      }
      setSheet({ id: Date.now(), fileName: file.name, ...s })
      setKeep({})
      setEdits({})
      setMapping(columns)
      setStep(1)
    } catch {
      setError(
        "This file could not be read. Save it as CSV or Excel (.xlsx) and try again."
      )
    } finally {
      setReading(false)
    }
  }

  async function start() {
    if (!sheet) return
    const { rows, dropped } = checkSheet(sheet, mapping, {
      institute,
      keep,
      edits,
    })
    setError(null)
    setStarting(true)
    try {
      const { importId } = await startArchiveImportFn({
        data: {
          instituteId,
          fileName: sheet.fileName,
          rowCount: rows.length,
        },
      })
      rememberChoices(importId, {
        fileName: sheet.fileName,
        dropped,
        edits,
      })
      setStep(2)
      await runner.mutateAsync({ importId, rows, offset: 0 })
      await navigate({
        to: "/admin/archive/$importId",
        params: { importId },
      })
    } catch (err) {
      setError(
        isAppError(err)
          ? err.message
          : "The import stopped. Open it from the list to carry on."
      )
    } finally {
      setStarting(false)
    }
  }

  return (
    <>
      <Head step={step} />
      <div className="im-main">
        {error ? (
          <Notice tone="blocked" title="Something needs attention">
            {error}
          </Notice>
        ) : null}
        {step === 0 ? (
          <>
            <Drop busy={reading} onFile={(f) => void choose(f)} />
            {sheet ? (
              <div className="im-foot">
                <Button onClick={() => setStep(1)}>
                  Continue with {sheet.fileName}
                </Button>
              </div>
            ) : null}
          </>
        ) : null}
        {step === 1 && sheet && checked ? (
          <>
            <SheetTable
              key={sheet.id}
              sheet={sheet}
              mapping={mapping}
              rows={checked.checked}
              edits={edits}
              onEdit={editCell}
              onKeep={keepCopy}
            />
            <div className="im-foot">
              <Button onClick={() => setStep(0)}>Back</Button>
              <p role="status">
                {leftOut
                  ? `${n(leftOut)} ${leftOut === 1 ? "row" : "rows"} will be left out. `
                  : "Every row will be imported. "}
                You can undo an import for 24 hours.
              </p>
              <Button
                variant="primary"
                loading={starting}
                disabled={!added}
                onClick={() => void start()}
              >
                Import {n(added)} {added === 1 ? "thesis" : "theses"}
              </Button>
            </div>
          </>
        ) : null}
        {step === 2 && checked ? (
          <ImportProgress sent={runner.sent} total={checked.rows.length} />
        ) : null}
      </div>
    </>
  )
}

function Head({ step }: { step: number }) {
  return (
    <div className="rh-pagehead im-head">
      <div className="rh-pagehead__txt">
        <h1>Import past theses</h1>
        <p>
          {step === 1
            ? "Your file, as Research Hub reads it. Select any cell to correct it."
            : "Bring old records into the library so new titles are checked against them."}
        </p>
      </div>
      <Steps items={STEPS} current={step} />
    </div>
  )
}

function Drop({
  busy,
  onFile,
}: {
  busy?: boolean
  onFile?: (file: File | undefined) => void
}) {
  return (
    <div className="im-drop">
      <Icon name="upload" />
      <b>Choose a spreadsheet of past theses</b>
      <span>
        Excel or CSV, up to {n(MAX_ARCHIVE_ROWS)} rows. Each thesis needs a
        title, a year or batch, and one author’s CNIC or registration number.
        Students see their own theses by CNIC only.
      </span>
      <FilePicker
        label="Choose file"
        busy={busy}
        onFiles={([f]) => onFile?.(f)}
      />
    </div>
  )
}
