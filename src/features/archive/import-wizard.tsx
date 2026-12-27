import { useNavigate } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useMemo, useState } from "react"
import {
  Button,
  ColumnMapper,
  Icon,
  Notice,
  Panel,
  Steps,
} from "@/components/rh"
import { readSpreadsheet } from "@/components/app/spreadsheet-reader"
import {
  FIRST_DATA_ROW,
  MAX_ARCHIVE_ROWS,
  fileChecks,
  guessArchiveColumn,
  guessArchiveColumns,
} from "@/domain/archive"
import { programsQuery } from "@/features/institutes/setup.queries"
import { adminInstituteQuery } from "@/features/supervisors/supervisors.queries"
import { isAppError } from "@/lib/app-error"
import { batchRows, droppedCopies, sheetRows } from "./archive-rows"
import { startArchiveImportFn } from "./archive.functions"
import { useImportRunner } from "./archive.mutations"
import { FilePicker } from "./file-picker"
import { ImportProgress } from "./import-progress"
import { rememberMapping } from "./saved-mapping"
import type { ProgramRow } from "@/features/institutes/setup.queries"
import type { ArchiveField } from "@/domain/archive"

export const FIELD_LABELS: Record<ArchiveField, string> = {
  title: "Title",
  year: "Year",
  studentNames: "Student name",
  studentCnics: "Student CNIC",
  supervisorName: "Supervisor name",
  supervisorCnics: "Supervisor CNIC",
  program: "Program",
  institute: "Institute",
  keywords: "Keywords",
  abstract: "Abstract",
  pdfFileName: "PDF file name",
}
const SKIP = "Leave this column out"
const FIELDS = Object.keys(FIELD_LABELS) as Array<ArchiveField>
const STEPS = ["Upload file", "Match columns", "Check", "Import"]
const n = (x: number) => x.toLocaleString("en-US")
const plural = (x: number, word: string) =>
  `${n(x)} ${x === 1 ? word : `${word}s`}`

type Sheet = {
  fileName: string
  headers: Array<string>
  rows: Array<Array<string>>
}

export function ImportWizard({ instituteId }: { instituteId: string }) {
  const { data: programs } = useSuspenseQuery(programsQuery(instituteId))
  const { data: institute } = useSuspenseQuery(adminInstituteQuery(instituteId))
  return (
    <ImportWizardView
      instituteId={instituteId}
      programs={programs}
      institute={institute}
    />
  )
}

/**
 * Upload, match columns, check, import. Nothing is written until the last step.
 * The first step needs neither programs nor the institute, so a skeleton can draw it without them.
 */
export function ImportWizardView({
  instituteId,
  programs,
  institute,
}: {
  instituteId: string
  programs: Array<ProgramRow>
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

  const prepared = useMemo(() => {
    if (!sheet) return null
    const cells = sheetRows(sheet.rows, mapping)
    const checks = fileChecks(cells, { programs, institute })
    const dropped = droppedCopies(checks.duplicateTitles, keep)
    const { rows, invalid } = batchRows(cells)
    const sent = rows.filter((r) => !dropped.has(r.row))
    const other = new Set(checks.otherInstitute)
    return {
      cells,
      checks,
      invalid,
      dropped: [...dropped],
      rows: sent,
      added: sent.filter((r) => !other.has(r.row)).length,
    }
  }, [sheet, mapping, programs, institute, keep])
  const missing = (["title", "year"] as const).filter(
    (f) => !mapping.includes(f)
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
      setSheet({ fileName: file.name, ...s })
      setKeep({})
      setMapping(guessArchiveColumns(s.headers))
      setStep(1)
    } catch {
      setError(
        "This file could not be read. Save it as CSV or Excel (.xlsx) and try again."
      )
    } finally {
      setReading(false)
    }
  }

  function assign(column: number, label: string) {
    const field = FIELDS.find((f) => FIELD_LABELS[f] === label) ?? null
    setMapping((m) =>
      m.map((f, i) => (i === column ? field : f === field ? null : f))
    )
  }

  async function start() {
    if (!sheet || !prepared) return
    setError(null)
    setStarting(true)
    try {
      const { importId } = await startArchiveImportFn({
        data: {
          instituteId,
          fileName: sheet.fileName,
          rowCount: prepared.rows.length,
        },
      })
      rememberMapping(importId, {
        fileName: sheet.fileName,
        mapping,
        dropped: prepared.dropped,
      })
      setStep(3)
      await runner.mutateAsync({ importId, rows: prepared.rows, offset: 0 })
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

  const fileCard = sheet ? (
    <div className="im-file">
      <div className="im-file__l">
        <span className="im-file__ic">
          <Icon name="table" />
        </span>
        <div>
          <b>{sheet.fileName}</b>
          <span>
            {n(sheet.rows.length)} rows · {sheet.headers.length} columns
          </span>
        </div>
      </div>
      {step < 3 ? (
        <FilePicker
          label="Choose another file"
          busy={reading}
          onFiles={([f]) => void choose(f)}
          small
        />
      ) : null}
    </div>
  ) : null

  return (
    <>
      <Head step={step} />
      <div className="im-grid">
        <div className="im-main">
          {error ? (
            <Notice tone="blocked" title="Something needs attention">
              {error}
            </Notice>
          ) : null}
          {step === 0 ? (
            <Drop busy={reading} onFile={(f) => void choose(f)} />
          ) : null}
          {fileCard}
          {step === 1 && sheet ? (
            <>
              <ColumnMapper
                key={sheet.fileName}
                fields={[...FIELDS.map((f) => FIELD_LABELS[f]), SKIP]}
                rows={sheet.headers.map((h, i) => {
                  const field = mapping[i]
                  return {
                    column: h || `Column ${i + 1}`,
                    sample: sample(sheet.rows, i),
                    target: field ? FIELD_LABELS[field] : "",
                    state: field
                      ? "auto"
                      : guessArchiveColumn(h).hint
                        ? "choose"
                        : "skip",
                  }
                })}
                onChange={(column, label) =>
                  assign(
                    sheet.headers.findIndex(
                      (h, i) => (h || `Column ${i + 1}`) === column
                    ),
                    label
                  )
                }
              />
              <div className="im-foot">
                <Button icon="arrow-left" onClick={() => setStep(0)}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  iconRight="arrow-right"
                  disabled={missing.length > 0}
                  onClick={() => setStep(2)}
                >
                  Continue to check
                </Button>
              </div>
            </>
          ) : null}
          {step === 2 && prepared ? (
            <>
              <Panel title="Before you import">
                <ul className="im-checks">
                  <CheckLine
                    ok
                    title={`${plural(prepared.rows.length, "row")} ready to import`}
                    note="Each gets a library record and is compared with new titles."
                  />
                  {prepared.invalid.length ? (
                    <CheckLine
                      title={`${plural(prepared.invalid.length, "row")} will be left out`}
                      note={`They have no title, a title under 5 characters, or no year from 1990 to this year. Spreadsheet ${prepared.invalid.length === 1 ? "row" : "rows"} ${rowList(prepared.invalid)}.`}
                    />
                  ) : null}
                  {prepared.checks.duplicateTitles.map((d) => (
                    <li key={d.key}>
                      <Icon name="alert" className="warn" />
                      <fieldset className="im-copies">
                        <legend>
                          “{d.title}” appears {d.rows.length} times
                        </legend>
                        <small>Choose the copy to import.</small>
                        {d.rows.map((row) => {
                          const c = prepared.cells[row - FIRST_DATA_ROW]
                          return (
                            <label key={row}>
                              <input
                                type="radio"
                                name={`keep-${d.key}`}
                                checked={(keep[d.key] ?? d.rows[0]) === row}
                                onChange={() =>
                                  setKeep((k) => ({ ...k, [d.key]: row }))
                                }
                              />
                              Row {row}
                              {[c?.year, c?.studentNames, c?.supervisorName]
                                .filter(Boolean)
                                .map((x) => ` · ${x}`)
                                .join("")}
                            </label>
                          )
                        })}
                      </fieldset>
                    </li>
                  ))}
                  {prepared.checks.badCnic.length ? (
                    <CheckLine
                      title={`${plural(prepared.checks.badCnic.length, "row")} with a CNIC that cannot be read`}
                      note={`Spreadsheet ${prepared.checks.badCnic.length === 1 ? "row" : "rows"} ${rowList(prepared.checks.badCnic)}. The thesis is imported, but it will not show for that person. A CNIC needs 13 digits; in Excel, format the column as Text.`}
                    />
                  ) : null}
                  {prepared.checks.otherInstitute.length ? (
                    <CheckLine
                      title={`${plural(prepared.checks.otherInstitute.length, "row")} ${prepared.checks.otherInstitute.length === 1 ? "names" : "name"} another institute`}
                      note={`Spreadsheet ${prepared.checks.otherInstitute.length === 1 ? "row" : "rows"} ${rowList(prepared.checks.otherInstitute)}. They are left out, because this import is for ${institute.code} only.`}
                    />
                  ) : null}
                  {prepared.checks.unknownPrograms.length ? (
                    <CheckLine
                      title={`${plural(prepared.checks.unknownPrograms.length, "program")} not in your program list`}
                      note={`${prepared.checks.unknownPrograms.join(", ")}. They are kept as written and shown in the library under that name.`}
                    />
                  ) : null}
                </ul>
              </Panel>
              <div className="im-foot">
                <Button icon="arrow-left" onClick={() => setStep(1)}>
                  Back
                </Button>
                <Button
                  variant="primary"
                  icon="upload"
                  loading={starting}
                  disabled={!prepared.added}
                  onClick={() => void start()}
                >
                  Import {n(prepared.added)}{" "}
                  {prepared.added === 1 ? "thesis" : "theses"}
                </Button>
              </div>
            </>
          ) : null}
          {step === 3 && prepared ? (
            <ImportProgress sent={runner.sent} total={prepared.rows.length} />
          ) : null}
        </div>
        <aside className="im-side">
          {prepared ? (
            <Panel title="What will be imported">
              <div className="im-panel">
                <div>
                  <p className="im-big">{n(prepared.added)}</p>
                  <p>
                    of {n(sheet?.rows.length ?? 0)} rows will be added to the
                    library
                  </p>
                </div>
                <ul className="im-checks">
                  <CheckLine
                    ok
                    title={`${plural(mapping.filter(Boolean).length, "column")} matched`}
                    note="Title and Year are the only required fields. CNICs stay private: they show each thesis to its students and supervisors when they sign in."
                  />
                  {missing.map((f) => (
                    <CheckLine
                      key={f}
                      title={`Match a column to ${FIELD_LABELS[f]}`}
                      note="The import cannot start without it."
                    />
                  ))}
                  {sheet?.headers.flatMap((h, i) => {
                    const hint = guessArchiveColumn(h).hint
                    return hint && !mapping[i]
                      ? [
                          <CheckLine
                            key={i}
                            title={`“${h}” needs a field`}
                            note={hint}
                          />,
                        ]
                      : []
                  })}
                </ul>
              </div>
            </Panel>
          ) : null}
          <SavedNotice />
        </aside>
      </div>
    </>
  )
}

function Head({ step }: { step: number }) {
  return (
    <div className="rh-pagehead">
      <div className="rh-pagehead__txt">
        <h1>Import past theses</h1>
        <p>
          Bring old records into the library so new titles are checked against
          them.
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
        Excel (.xlsx) or CSV, with one thesis per row and headings in the first
        row. Up to {n(MAX_ARCHIVE_ROWS)} rows.
      </span>
      <FilePicker
        label="Choose file"
        busy={busy}
        onFiles={([f]) => onFile?.(f)}
      />
    </div>
  )
}

function SavedNotice() {
  return (
    <Notice tone="info" title="Nothing is saved yet">
      Records are added only when you press Import on the last step. You can
      undo an import for 24 hours.
    </Notice>
  )
}

function CheckLine({
  ok,
  title,
  note,
}: {
  ok?: boolean
  title: string
  note: string
}) {
  return (
    <li>
      <Icon
        name={ok ? "check-circle" : "alert"}
        className={ok ? "ok" : "warn"}
      />
      <div>
        {title}
        <small>{note}</small>
      </div>
    </li>
  )
}

const sample = (rows: Array<Array<string>>, i: number) =>
  [...new Set(rows.map((r) => r[i]?.trim()).filter(Boolean))]
    .slice(0, 3)
    .join(", ")
    .slice(0, 60)

/** "2, 5, 9 and 4 more" */
function rowList(rows: Array<number>) {
  const shown = rows.slice(0, 8).join(", ")
  return rows.length > 8 ? `${shown} and ${rows.length - 8} more` : shown
}
