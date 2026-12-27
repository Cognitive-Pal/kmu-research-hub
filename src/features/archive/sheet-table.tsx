import {
  memo,
  useCallback,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from "react"
import { Button } from "@/components/rh"
import { cx } from "@/components/rh/cx"
import { readYear, splitPeople } from "@/domain/archive"
import type { ArchiveField } from "@/domain/archive"
import type { KeyboardEvent, ReactNode } from "react"
import type { RowEdits, SheetCells } from "./archive-rows"
import type { CheckedRow } from "./sheet-check"

const ROWS_AT_A_TIME = 100
const FILTERS = [
  ["all", "All rows", ""],
  ["check", "Needs a look", "Nothing left to look at here."],
  ["out", "Left out", "No rows are left out."],
  ["edited", "Corrected", "You have not corrected any rows."],
] as const
type Filter = (typeof FILTERS)[number][0]

/** What Research Hub reads a column as, and its width. */
const FIELDS: Record<ArchiveField, [label: string, width: number]> = {
  title: ["Title", 380],
  year: ["Year", 110],
  studentNames: ["Author", 200],
  studentCnics: ["Author CNIC", 160],
  studentRegNos: ["Author reg. no.", 180],
  supervisorName: ["Supervisor", 160],
  supervisorCnics: ["Supervisor CNIC", 160],
  program: ["Program", 130],
  institute: ["Institute", 130],
  keywords: ["Keywords", 180],
  abstract: ["Abstract", 280],
  pdfFileName: ["PDF file", 150],
}
const NOT_USED = ["Not used", 90] as const
const ROW_NUMBER_WIDTH = 56

type Cell = { row: number; col: number }
type Column = { col: number; letter: string; label: string; width: number }

/** 0 is A, 26 is AA. */
const letterOf = (i: number): string =>
  (i > 25 ? letterOf(Math.floor(i / 26) - 1) : "") +
  String.fromCharCode(65 + (i % 26))
const plural = (x: number, word: string) =>
  `${x.toLocaleString("en-US")} ${word}${x === 1 ? "" : "s"}`
const dashed = (cnic: string) =>
  `${cnic.slice(0, 5)}-${cnic.slice(5, 12)}-${cnic.slice(12)}`
const isEdited = (edits: RowEdits, row: number) =>
  Object.keys(edits[row] ?? {}).length > 0

/** The chosen spreadsheet as a table, with a bar above it to correct the selected cell and see what is read from it. */
export function SheetTable({
  sheet,
  mapping,
  rows,
  edits,
  onEdit,
  onKeep,
}: {
  sheet: SheetCells & {
    fileName: string
    headers: Array<string>
    firstColumn: number
  }
  mapping: Array<ArchiveField | null>
  /** In the same order as the sheet's rows. */
  rows: Array<CheckedRow>
  edits: RowEdits
  /** Null goes back to what the file says. */
  onEdit: (row: number, col: number, value: string | null) => void
  /** Imports this row's copy of a repeated title. */
  onKeep: (copyKey: string, row: number) => void
}) {
  // Columns with neither a heading nor a value are only leftovers of the spreadsheet.
  const [columns] = useState<Array<Column>>(() =>
    sheet.headers.flatMap((h, col) => {
      if (!h.trim() && !sheet.rows.some((r) => r[col]?.trim())) return []
      const field = mapping[col]
      const [label, width] = field ? FIELDS[field] : NOT_USED
      const alike = mapping.flatMap((f, i) => (field && f === field ? [i] : []))
      return [
        {
          col,
          letter: letterOf(sheet.firstColumn + col),
          label:
            alike.length > 1 ? `${label} ${alike.indexOf(col) + 1}` : label,
          width,
        },
      ]
    })
  )
  /** Names have no numbers beside them when the numbers have their own column. */
  const numbersApart =
    mapping.includes("studentCnics") || mapping.includes("studentRegNos")

  const problems: Array<Cell> = rows.flatMap((r) =>
    columns.flatMap(({ col }) => (r.problems[col] ? [{ row: r.row, col }] : []))
  )
  /** The selected cell. A new object scrolls to it, even when it is the same cell. */
  const [at, setAt] = useState<Cell>(
    () => problems[0] ?? { row: rows[0]!.row, col: mapping.indexOf("title") }
  )
  const [filter, setFilter] = useState<Filter>("all")
  /** The rows a filter showed when it was chosen, so a row does not vanish as it is corrected. */
  const [picked, setPicked] = useState<ReadonlySet<number> | null>(null)
  const [limit, setLimit] = useState(() =>
    Math.max(
      ROWS_AT_A_TIME,
      rows.findIndex((r) => r.row === at.row) + ROWS_AT_A_TIME
    )
  )
  const scroll = useRef<HTMLDivElement>(null)
  const edit = useRef<HTMLTextAreaElement>(null)
  /** Whether the next selected cell takes the keyboard. */
  const takeFocus = useRef(false)
  /** The cell's text when its editing began, for Escape. */
  const before = useRef("")
  const id = useId()

  const matches = (r: CheckedRow, f: Filter) =>
    f === "all" || (f === "edited" ? isEdited(edits, r.row) : r.state === f)
  const matching = picked ? rows.filter((r) => picked.has(r.row)) : rows
  const shown = matching.slice(0, limit)

  const select = useCallback((cell: Cell, focus: boolean) => {
    takeFocus.current = focus
    setAt(cell)
  }, [])
  /** Selects a cell that the filter may hide or that is not drawn yet. */
  function jump(cell: Cell, focus: boolean) {
    const hidden = picked && !picked.has(cell.row)
    if (hidden) {
      setFilter("all")
      setPicked(null)
    }
    const index = (hidden ? rows : matching).findIndex(
      (r) => r.row === cell.row
    )
    if (index >= limit) setLimit(index + ROWS_AT_A_TIME)
    select(cell, focus)
  }

  function choose(f: Filter) {
    const next = rows.filter((r) => matches(r, f))
    setFilter(f)
    setPicked(f === "all" ? null : new Set(next.map((r) => r.row)))
    const index = next.findIndex((r) => r.row === at.row)
    setLimit(Math.max(0, index) + ROWS_AT_A_TIME)
    const first = next[0]
    if (!first) return
    const col = columns.find((c) => first.problems[c.col])?.col ?? at.col
    select(index < 0 ? { row: first.row, col } : { ...at }, false)
  }

  function nextProblem() {
    const place = columns.findIndex((c) => c.col === at.col)
    const to =
      problems.find(
        (p) =>
          p.row > at.row ||
          (p.row === at.row &&
            columns.findIndex((c) => c.col === p.col) > place)
      ) ?? problems[0]
    if (to) jump(to, false)
  }

  // Scrolls only the table, never the page, and keeps the cell clear of the fixed heading and row numbers.
  useLayoutEffect(() => {
    const box = scroll.current
    const cell = box?.querySelector<HTMLElement>(
      `[data-cell="${at.row}:${at.col}"]`
    )
    if (!box || !cell) return
    const c = cell.getBoundingClientRect()
    const b = box.getBoundingClientRect()
    const left = b.left + ROW_NUMBER_WIDTH
    const top = b.top + (box.querySelector("thead")?.offsetHeight ?? 0)
    if (c.left < left) box.scrollLeft -= left - c.left
    else if (c.right > b.right)
      box.scrollLeft += Math.min(c.right - b.right + 16, c.left - left)
    if (c.top < top) box.scrollTop -= top - c.top
    else if (c.bottom > b.bottom) box.scrollTop += c.bottom - b.bottom + 16
    if (takeFocus.current) cell.focus({ preventScroll: true })
    takeFocus.current = false
  }, [at])

  function onKeyDown(e: KeyboardEvent) {
    if (e.key === "Enter" || e.key === "F2") {
      e.preventDefault()
      return edit.current?.focus()
    }
    const move = {
      ArrowUp: [-1, 0],
      ArrowDown: [1, 0],
      ArrowLeft: [0, -1],
      ArrowRight: [0, 1],
    }[e.key]
    if (!move) return
    e.preventDefault()
    const row = shown[shown.findIndex((r) => r.row === at.row) + move[0]!]
    const column =
      columns[columns.findIndex((c) => c.col === at.col) + move[1]!]
    if (row && column) select({ row: row.row, col: column.col }, true)
  }

  const index = rows.findIndex((r) => r.row === at.row)
  const current = rows[index]!
  const column = columns.find((c) => c.col === at.col)!
  const original = sheet.rows[index]![at.col] ?? ""
  // From the corrections, not the checked rows: those can be a moment behind the typing.
  const value = edits[at.row]?.[at.col] ?? original
  const problem = current.problems[at.col]
  const write = (v: string) => onEdit(at.row, at.col, v === original ? null : v)

  return (
    <section className="sh" aria-label="Your spreadsheet">
      <div className="sh-bar">
        <div className="sh-file">
          <b>{sheet.fileName}</b>
          <span>
            {plural(rows.length, "row")}, {plural(columns.length, "column")}
          </span>
        </div>
        <div className="sh-filters" role="group" aria-label="Rows to show">
          {FILTERS.map(([f, label]) => (
            <button
              key={f}
              type="button"
              aria-pressed={filter === f}
              onClick={() => choose(f)}
            >
              {label}
              <b>
                {rows
                  .filter((r) => matches(r, f))
                  .length.toLocaleString("en-US")}
              </b>
            </button>
          ))}
        </div>
        <Button size="sm" disabled={!problems.length} onClick={nextProblem}>
          Next problem
        </Button>
      </div>

      <div className="sh-cell">
        <label className="sh-ref" htmlFor={`${id}-edit`}>
          <b>
            {column.letter}
            {at.row}
          </b>
          {column.label}
        </label>
        <textarea
          id={`${id}-edit`}
          ref={edit}
          className="sh-edit"
          rows={2}
          spellCheck={false}
          aria-describedby={`${id}-read`}
          value={value}
          onFocus={() => {
            before.current = value
          }}
          onChange={(e) => write(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Escape") write(before.current)
            else if (e.key !== "Enter" || e.shiftKey) return
            e.preventDefault()
            select({ ...at }, true)
          }}
        />
        <div className="sh-read" id={`${id}-read`} aria-live="polite">
          <Read
            field={mapping[at.col] ?? null}
            value={value}
            numbersApart={numbersApart}
          />
          {problem ? (
            <p className={`sh-why sh-why--${problem.out ? "out" : "check"}`}>
              {problem.text}
            </p>
          ) : null}
          {problem?.go ? (
            <LinkButton onClick={() => jump(problem.go!, true)}>
              Go to row {problem.go.row}
            </LinkButton>
          ) : null}
          {problem?.copyKey !== undefined ? (
            <LinkButton
              onClick={() => {
                onKeep(problem.copyKey!, at.row)
                select({ ...at }, true)
              }}
            >
              Import this row instead
            </LinkButton>
          ) : null}
          {value !== original ? (
            <LinkButton
              onClick={() => {
                onEdit(at.row, at.col, null)
                select({ ...at }, true)
              }}
            >
              Use the value from the file
            </LinkButton>
          ) : null}
        </div>
      </div>

      <div className="sh-scroll" ref={scroll}>
        <table
          className="sh-table"
          role="grid"
          aria-label="Rows in your file"
          style={{
            width: columns.reduce((sum, c) => sum + c.width, ROW_NUMBER_WIDTH),
          }}
        >
          <colgroup>
            <col style={{ width: ROW_NUMBER_WIDTH }} />
            {columns.map((c) => (
              <col key={c.col} style={{ width: c.width }} />
            ))}
          </colgroup>
          <thead>
            <tr>
              <th scope="col" aria-label="Row">
                #
              </th>
              {columns.map((c) => (
                <th
                  key={c.col}
                  scope="col"
                  className={mapping[c.col] ? undefined : "sh-unused"}
                >
                  {c.label}
                  <small title={sheet.headers[c.col]}>
                    {c.letter}: {sheet.headers[c.col]}
                  </small>
                </th>
              ))}
            </tr>
          </thead>
          <tbody onKeyDown={onKeyDown}>
            {shown.map((r) => (
              <SheetRow
                key={r.row}
                row={r}
                columns={columns}
                mapping={mapping}
                numbersApart={numbersApart}
                edited={edits[r.row]}
                selected={at.row === r.row ? at.col : null}
                onSelect={select}
                onOpen={() => edit.current?.focus()}
              />
            ))}
          </tbody>
        </table>
        {matching.length > limit ? (
          <div className="sh-more">
            <Button
              size="sm"
              onClick={() => setLimit((l) => l + ROWS_AT_A_TIME)}
            >
              Show more rows
            </Button>
          </div>
        ) : null}
        {matching.length ? null : (
          <p className="sh-empty">{FILTERS.find(([f]) => f === filter)![2]}</p>
        )}
      </div>

      <div className="sh-legend">
        <span>
          <i className="sh-key sh-key--out" />
          Left out
        </span>
        <span>
          <i className="sh-key sh-key--check" />
          Needs a look
        </span>
        <span>
          <i className="sh-key sh-key--edited" />
          Corrected here
        </span>
        <span className="sh-keys">
          Arrow keys move, Enter edits, Esc undoes the edit
        </span>
      </div>
    </section>
  )
}

const LinkButton = ({
  onClick,
  children,
}: {
  onClick: () => void
  children: ReactNode
}) => (
  <button type="button" className="sh-link" onClick={onClick}>
    {children}
  </button>
)

/** What Research Hub reads from the selected cell. */
function Read({
  field,
  value,
  numbersApart,
}: {
  field: ArchiveField | null
  value: string
  numbersApart: boolean
}) {
  if (!field)
    return (
      <span className="sh-none">Research Hub does not use this column.</span>
    )
  const { names, cnics, regNos } = splitPeople(value)
  const name = ["Name", names] as const
  const cnic = ["CNIC", cnics.map(dashed).join(", "), true] as const
  const lines: Array<readonly [string, string, boolean?]> | null =
    field === "year"
      ? [["Year", String(readYear(value) || "")]]
      : field === "studentNames" && !numbersApart
        ? [name, cnic, ["Reg. no.", regNos.join(", "), true]]
        : field === "studentCnics" || field === "supervisorCnics"
          ? [cnic]
          : field === "studentRegNos" && regNos.length
            ? [["Reg. no.", regNos.join(", "), true]]
            : field === "supervisorName" && cnics.length
              ? [name, cnic]
              : null
  if (!lines) return <span className="sh-none">Saved as written.</span>
  return (
    <dl>
      {lines.map(([label, found, mono]) => (
        <div key={label}>
          <dt>{label}</dt>
          <dd className={found ? (mono ? "sh-mono" : undefined) : "sh-none"}>
            {found || "not found"}
          </dd>
        </div>
      ))}
    </dl>
  )
}

const SheetRow = memo(function SheetRowView({
  row,
  columns,
  mapping,
  numbersApart,
  edited,
  selected,
  onSelect,
  onOpen,
}: {
  row: CheckedRow
  columns: Array<Column>
  mapping: Array<ArchiveField | null>
  numbersApart: boolean
  edited: RowEdits[number] | undefined
  /** The selected column, when the selected cell is in this row. */
  selected: number | null
  onSelect: (cell: Cell, focus: boolean) => void
  onOpen: () => void
}) {
  return (
    <tr className={`sh-${row.state}`}>
      <th scope="row">{row.row}</th>
      {columns.map(({ col }) => {
        const value = row.cells[col] ?? ""
        const problem = row.problems[col]
        const person =
          mapping[col] === "studentNames" && !numbersApart && value.trim()
            ? splitPeople(value)
            : null
        const cnic = person?.cnics[0]
        return (
          <td
            key={col}
            role="gridcell"
            data-cell={`${row.row}:${col}`}
            tabIndex={selected === col ? 0 : -1}
            aria-selected={selected === col}
            className={cx(
              !mapping[col] && "sh-unused",
              problem && `sh-bad-${problem.out ? "out" : "check"}`,
              edited?.[col] !== undefined && "sh-edited",
              selected === col && "sh-sel"
            )}
            onClick={() => onSelect({ row: row.row, col }, true)}
            onDoubleClick={onOpen}
          >
            {person ? (
              <>
                <div className="sh-one">{person.names}</div>
                <small>
                  {person.regNos[0] ?? (cnic ? dashed(cnic) : "no number")}
                </small>
              </>
            ) : (
              <div>{value}</div>
            )}
          </td>
        )
      })}
    </tr>
  )
})
