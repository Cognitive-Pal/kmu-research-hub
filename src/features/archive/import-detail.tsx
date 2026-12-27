import {
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  DataTable,
  Dialog,
  Icon,
  Notice,
  Panel,
  SkelFill,
  SkelText,
  useInSkeleton,
} from "@/components/rh"
import { readSpreadsheet } from "@/components/app/spreadsheet-reader"
import { duplicateTitles, guessArchiveColumns } from "@/domain/archive"
import { formatListDate } from "@/domain/dates"
import { isAppError } from "@/lib/app-error"
import { batchRows, droppedCopies, sheetRows } from "./archive-rows"
import {
  uploadThesisPdf,
  useImportRunner,
  useUndoImport,
} from "./archive.mutations"
import {
  archiveImportQuery,
  archiveKeys,
  archivePdfsQuery,
} from "./archive.queries"
import { FilePicker } from "./file-picker"
import { ImportProgress } from "./import-progress"
import { savedChoices } from "./saved-choices"
import type { ArchiveImport } from "./archive.queries"

const n = (x: number) => x.toLocaleString("en-US")
const message = (err: unknown, fallback: string) =>
  isAppError(err) ? err.message : fallback
const timeOf = (d: Date) =>
  d.toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" })

export function ImportDetail({ importId }: { importId: string }) {
  const { data: imp } = useSuspenseQuery(archiveImportQuery(importId))
  return <ImportDetailView imp={imp} />
}

/** A finished import, the usual case, for a skeleton. */
export function sampleImport(importId: string): ArchiveImport {
  const at = new Date(2026, 11, 5)
  return {
    id: importId,
    instituteId: "sample",
    fileName: "ipmr-theses-2015-2025.xlsx",
    status: "done",
    rowCount: 1284,
    importedCount: 1284,
    skipped: [],
    createdBy: "sample",
    createdAt: at,
    finishedAt: at,
    // Still open, so the undo button has its place.
    undoUntil: new Date(Date.now() + 86_400_000),
    undoneAt: null,
    undoneBy: null,
    processed: 1284,
  }
}

/** One import: carry on an interrupted one, add its PDFs, or undo it. */
export function ImportDetailView({ imp }: { imp: ArchiveImport }) {
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>
            <SkelText>{imp.fileName}</SkelText>
          </h1>
          <p>
            <SkelText>
              Started {formatListDate(imp.createdAt)} · {n(imp.importedCount)}{" "}
              added
              {imp.skipped.length ? ` · ${n(imp.skipped.length)} left out` : ""}
            </SkelText>
          </p>
        </div>
        {imp.status !== "undone" ? <UndoButton imp={imp} /> : null}
      </div>
      <div className="im-main">
        {imp.status === "importing" ? <Resume imp={imp} /> : null}
        {imp.status === "undone" ? (
          <Notice tone="info" title="This import was undone">
            Its records and PDFs were removed from the library
            {imp.undoneAt ? ` on ${formatListDate(imp.undoneAt)}` : ""}.
          </Notice>
        ) : null}
        {imp.status === "done" ? (
          <>
            <SkelFill block>
              <Notice
                tone="success"
                title={`${n(imp.importedCount)} theses are in the library`}
              >
                New titles are now checked against them.
                {imp.undoUntil
                  ? ` You can undo this import until ${formatListDate(imp.undoUntil)}, ${timeOf(imp.undoUntil)}.`
                  : ""}
              </Notice>
            </SkelFill>
            <AddPdfs importId={imp.id} />
          </>
        ) : null}
        {imp.skipped.length && imp.status !== "undone" ? (
          <Panel title="Rows left out">
            <DataTable
              columns={[
                { key: "row", label: "Row", width: 80, numeric: true },
                { key: "reason", label: "Why" },
              ]}
              rows={imp.skipped.map((s) => ({
                key: String(s.row),
                row: s.row,
                reason: s.reason,
              }))}
            />
          </Panel>
        ) : null}
      </div>
    </>
  )
}

/** After a reload the rows are gone from the tab: the admin chooses the same file again. */
function Resume({ imp }: { imp: ArchiveImport }) {
  const runner = useImportRunner()
  const [error, setError] = useState<string | null>(null)
  const [total, setTotal] = useState<number | null>(null)

  async function carryOn(file: File) {
    setError(null)
    try {
      const sheet = await readSpreadsheet(file)
      // Same corrections and copy choices as when the import started; without them (another tab),
      // the file as it is and the first copy of each repeated title.
      const saved = savedChoices(imp.id)
      const same = saved?.fileName === file.name
      const mapping = guessArchiveColumns(sheet.headers)
      const cells = sheetRows(sheet, mapping, same ? saved.edits : {})
      const ready = batchRows(cells).rows
      const dropped = new Set(
        same ? saved.dropped : droppedCopies(duplicateTitles(ready), {})
      )
      const rows = ready.filter((r) => !dropped.has(r.row))
      if (rows.length !== imp.rowCount)
        return setError(
          `This file has ${n(rows.length)} rows to import, but the import expects ${n(imp.rowCount)}. Choose the same file you started with.`
        )
      setTotal(rows.length)
      await runner.mutateAsync({
        importId: imp.id,
        rows,
        offset: imp.processed,
      })
    } catch (err) {
      setError(message(err, "The import stopped. Try again."))
    }
  }

  if (total !== null && runner.isPending)
    return <ImportProgress sent={runner.sent} total={total} />
  return (
    <Notice
      tone="review"
      title={`This import stopped after ${n(imp.processed)} of ${n(imp.rowCount)} rows`}
      action={
        <FilePicker
          label={`Choose ${imp.fileName}`}
          onFiles={([f]) => f && void carryOn(f)}
        />
      }
    >
      Choose the same file again to carry on from where it stopped. Rows already
      added are kept.
      {error ? (
        <span className="rec-err" role="alert">
          {error}
        </span>
      ) : null}
    </Notice>
  )
}

type FileState = { name: string; status: string; ok?: boolean }
const PARALLEL_UPLOADS = 3

/** Matches chosen PDFs to rows by file name and uploads them three at a time. */
function AddPdfs({ importId }: { importId: string }) {
  const qc = useQueryClient()
  // A page skeleton has no PDFs to list.
  const skeleton = useInSkeleton()
  const { data: missing = [] } = useQuery({
    ...archivePdfsQuery(importId),
    enabled: !skeleton,
  })
  const [files, setFiles] = useState<Array<FileState>>([])
  const [busy, setBusy] = useState(false)

  async function upload(chosen: Array<File>) {
    const byName = new Map(
      missing.map((m) => [m.pdfFileName.toLowerCase(), m.researchId])
    )
    const queue = chosen.flatMap((f) => {
      const researchId = byName.get(f.name.toLowerCase())
      return researchId ? [{ file: f, researchId }] : []
    })
    const set = (name: string, status: string, ok?: boolean) =>
      setFiles((all) =>
        all.map((x) => (x.name === name ? { name, status, ok } : x))
      )
    setFiles(
      chosen.map((f) => ({
        name: f.name,
        status: byName.has(f.name.toLowerCase())
          ? "Waiting"
          : "No row names this file",
        ok: byName.has(f.name.toLowerCase()) ? undefined : false,
      }))
    )
    setBusy(true)
    const worker = async () => {
      for (let job = queue.shift(); job; job = queue.shift()) {
        set(job.file.name, "Uploading")
        try {
          await uploadThesisPdf(job.researchId, job.file)
          set(job.file.name, "Added", true)
        } catch (err) {
          set(job.file.name, message(err, "Upload failed"), false)
        }
      }
    }
    await Promise.all(Array.from({ length: PARALLEL_UPLOADS }, worker))
    setBusy(false)
    await qc.invalidateQueries({ queryKey: archiveKeys.pdfs(importId) })
  }

  if (!missing.length && !files.length) return null
  return (
    <Panel
      title="Add thesis PDFs"
      action={
        missing.length ? (
          <FilePicker
            label="Choose PDFs"
            accept="application/pdf,.pdf"
            multiple
            busy={busy}
            onFiles={(f) => void upload(f)}
            small
          />
        ) : null
      }
    >
      <div className="im-panel">
        <p className="muted-s">
          {missing.length
            ? `${n(missing.length)} rows name a PDF that is not uploaded yet. Choose the files: each is matched to its row by file name. PDF only, up to 25 MB each.`
            : "Every PDF this import names is uploaded."}
        </p>
        {files.length ? (
          <ul className="im-files" aria-live="polite">
            {files.map((f) => (
              <li key={f.name}>
                <span>{f.name}</span>
                <span className={f.ok === undefined ? "muted" : undefined}>
                  {f.ok === true ? <Icon name="check" size={14} /> : null}{" "}
                  {f.status}
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </Panel>
  )
}

function UndoButton({ imp }: { imp: ArchiveImport }) {
  const [open, setOpen] = useState(false)
  const undo = useUndoImport()
  const late = imp.undoUntil !== null && new Date() > imp.undoUntil
  if (late) return null
  return (
    <>
      <SkelFill>
        <Button variant="danger" icon="x" onClick={() => setOpen(true)}>
          Undo import
        </Button>
      </SkelFill>
      <Dialog
        open={open}
        onOpenChange={setOpen}
        title="Undo this import?"
        actions={
          <>
            <Button variant="quiet" onClick={() => setOpen(false)}>
              Keep it
            </Button>
            <Button
              variant="danger"
              loading={undo.isPending}
              onClick={() =>
                undo.mutate(imp.id, { onSuccess: () => setOpen(false) })
              }
            >
              Undo import
            </Button>
          </>
        }
      >
        <p>
          The {n(imp.importedCount)} records from {imp.fileName} and their PDFs
          are removed from the library. This cannot be reversed.
        </p>
        {undo.error ? (
          <p className="rec-err" role="alert">
            {message(undo.error, "Could not undo. Try again.")}
          </p>
        ) : null}
      </Dialog>
    </>
  )
}
