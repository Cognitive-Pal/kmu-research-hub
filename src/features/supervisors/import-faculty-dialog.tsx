import { useState } from "react"
import {
  Button,
  ColumnMapper,
  DataTable,
  Dialog,
  Icon,
  Notice,
} from "@/components/rh"
import { AccessChoice } from "@/components/app/access-choice"
import { readSpreadsheet } from "@/components/app/spreadsheet-reader"
import { MAX_IMPORT_ROWS } from "@/domain/staff"
import { isAppError } from "@/lib/app-error"
import {
  FACULTY_FIELDS,
  SKIP,
  facultyRows,
  matchColumns,
  missingFields,
} from "./faculty-columns"
import { SlipActions } from "./slip-actions"
import { useImportFaculty } from "./supervisors.mutations"
import type { FacultyField } from "./faculty-columns"
import type { Access } from "@/domain/staff"
import type { importFacultyFn } from "./supervisors.functions"

type Sheet = {
  fileName: string
  headers: Array<string>
  rows: Array<Array<string>>
}
type Result = Awaited<ReturnType<typeof importFacultyFn>>

const FIELD_LABELS = [...FACULTY_FIELDS.map((f) => f.label), SKIP]
const labelOf = (key: FacultyField | null) =>
  FACULTY_FIELDS.find((f) => f.key === key)?.label ?? SKIP
const keyOf = (label: string) =>
  FACULTY_FIELDS.find((f) => f.label === label)?.key ?? null

/** File, column matching and access choice, then the results with any slips to print. */
export function ImportFacultyDialog({
  open,
  onOpenChange,
  instituteId,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  instituteId: string
}) {
  const [sheet, setSheet] = useState<Sheet | null>(null)
  const [mapping, setMapping] = useState<Array<FacultyField | null>>([])
  const [access, setAccess] = useState<Access>("slip")
  const [result, setResult] = useState<Result | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [reading, setReading] = useState(false)
  const importFaculty = useImportFaculty()

  function close() {
    onOpenChange(false)
    setSheet(null)
    setResult(null)
    setError(null)
    setAccess("slip")
  }

  async function choose(file: File | undefined) {
    if (!file) return
    setError(null)
    setReading(true)
    try {
      const s = await readSpreadsheet(file)
      if (!s.rows.length)
        return setError("This file has no rows under the headings.")
      if (s.rows.length > MAX_IMPORT_ROWS)
        return setError(
          `This file has ${s.rows.length} rows. Import at most ${MAX_IMPORT_ROWS} at a time: split it into smaller files.`
        )
      setSheet({ fileName: file.name, ...s })
      setMapping(matchColumns(s.headers))
    } catch {
      setError(
        "This file could not be read. Save it as CSV or Excel (.xlsx) and try again."
      )
    } finally {
      setReading(false)
    }
  }

  async function submit() {
    if (!sheet) return
    setError(null)
    try {
      setResult(
        await importFaculty.mutateAsync({
          instituteId,
          access,
          rows: facultyRows(sheet.rows, mapping),
        })
      )
    } catch (err) {
      setError(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
    }
  }

  if (result)
    return (
      <Dialog
        open={open}
        onOpenChange={(o) => !o && close()}
        title={`${result.added} supervisors added`}
        size="lg"
        actions={
          result.slips.length ? (
            <SlipActions slips={result.slips} onDone={close} />
          ) : (
            <Button variant="primary" onClick={close}>
              Done
            </Button>
          )
        }
      >
        <div className="done-h">
          <Icon name="check-circle" />
          <b>
            {result.slips.length
              ? `${result.slips.length} sign-in slips are ready to print. They are shown only now.`
              : `${result.added} invitation emails are on their way.`}
          </b>
        </div>
        {result.skipped.length ? (
          <>
            <p className="muted-s">
              <b>{result.skipped.length}</b>{" "}
              {result.skipped.length === 1 ? "row was" : "rows were"} left out:
            </p>
            <DataTable
              columns={[
                { key: "email", label: "Email" },
                { key: "reason", label: "Why" },
              ]}
              rows={result.skipped.map((s, i) => ({ key: `${i}`, ...s }))}
            />
          </>
        ) : null}
      </Dialog>
    )

  if (!sheet)
    return (
      <Dialog
        open={open}
        onOpenChange={(o) => !o && close()}
        title="Import faculty list"
        size="md"
      >
        <p className="muted-s">
          A CSV or Excel file with one row per supervisor: full name, email and
          designation, and optionally mobile and areas of expertise.
        </p>
        {error && <Notice tone="blocked">{error}</Notice>}
        <label className="drop">
          <span className="drop__ic">
            <Icon name="upload" />
          </span>
          <div>
            <b>Choose the faculty list</b>
            <span>CSV, XLSX or XLS, up to {MAX_IMPORT_ROWS} rows</span>
          </div>
          <input
            type="file"
            className="drop__input"
            accept=".csv,.xlsx,.xls"
            disabled={reading}
            onChange={(e) => choose(e.target.files?.[0])}
          />
          <span
            className="rh-btn rh-btn--secondary rh-btn--sm"
            aria-hidden="true"
          >
            {reading ? "Reading…" : "Choose file"}
          </span>
        </label>
      </Dialog>
    )

  const missing = missingFields(mapping)
  const twice = FACULTY_FIELDS.filter(
    (f) => mapping.filter((m) => m === f.key).length > 1
  ).map((f) => f.label)
  const n = sheet.rows.length
  return (
    <Dialog
      open={open}
      onOpenChange={(o) => !o && close()}
      title={`Add ${n} supervisors from the faculty list`}
      size="lg"
      actions={
        <>
          <Button onClick={() => setSheet(null)}>Back</Button>
          <Button
            variant="primary"
            icon={access === "slip" ? "printer" : "mail"}
            disabled={missing.length > 0 || twice.length > 0}
            loading={importFaculty.isPending}
            onClick={submit}
          >
            {access === "slip"
              ? `Add ${n} and print slips`
              : `Add ${n} and send invitations`}
          </Button>
        </>
      }
    >
      <div className="bulk-sum">
        <b>{n}</b>
        <span>
          rows in {sheet.fileName}. Anyone already on Research Hub is left as
          they are.
        </span>
      </div>
      <ColumnMapper
        key={sheet.fileName}
        fields={FIELD_LABELS}
        rows={sheet.headers.map((column, i) => ({
          column,
          sample: sheet.rows[0]?.[i] ?? "",
          target: labelOf(mapping[i] ?? null),
          state: mapping[i] ? "auto" : "skip",
        }))}
        onChange={(column, label) => {
          const i = sheet.headers.indexOf(column)
          setMapping(mapping.map((m, j) => (j === i ? keyOf(label) : m)))
        }}
      />
      {missing.length ? (
        <Notice tone="review">
          Choose the column for: {missing.join(", ")}.
        </Notice>
      ) : null}
      {twice.length ? (
        <Notice tone="review">
          Each field goes with one column: {twice.join(", ")} is chosen twice.
        </Notice>
      ) : null}
      {error && <Notice tone="blocked">{error}</Notice>}
      <AccessChoice
        legend="How will they get access?"
        value={access}
        onChange={setAccess}
      />
      <p className="muted-s">
        You can still send an invitation email to any one of them later from
        their row.
      </p>
    </Dialog>
  )
}
