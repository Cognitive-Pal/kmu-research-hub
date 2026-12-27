import { useQuery } from "@tanstack/react-query"
import { useState } from "react"
import {
  Button,
  Dialog,
  Field,
  Icon,
  Notice,
  Person,
  SearchBar,
  TextArea,
  TextInput,
} from "@/components/rh"
import { isAppError } from "@/lib/app-error"
import { submitOnCtrlEnter } from "@/lib/on-enter"
import { useFormErrors } from "@/lib/form-errors"
import {
  useAddKmuCoSupervisor,
  useRequestOutsideCoSupervisor,
} from "./cosupervisor.mutations"
import { searchCoSupervisorsQuery } from "./cosupervisor.queries"
import type { FacultyMatch } from "./cosupervisor.queries"
import type { FormEvent } from "react"

type Kind = "kmu" | "outside"
const EMPTY = {
  name: "",
  email: "",
  organisation: "",
  designation: "",
  reason: "",
}

/** KMU faculty searched by name, interest or skill, or someone from outside KMU sent to the admin for approval. */
export function AddCoSupervisorDialog({
  open,
  onOpenChange,
  researchId,
  studentName,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  researchId: string
  studentName: string
}) {
  const [kind, setKind] = useState<Kind>("kmu")
  const [query, setQuery] = useState("")
  const [picked, setPicked] = useState<FacultyMatch | null>(null)
  const [person, setPerson] = useState(EMPTY)
  const [errors, setErrors, failWith] = useFormErrors()
  const addKmu = useAddKmuCoSupervisor()
  const askOutside = useRequestOutsideCoSupervisor()
  const { data: matches, isFetching } = useQuery({
    ...searchCoSupervisorsQuery(researchId, query),
    enabled: open && kind === "kmu" && query.length >= 2,
  })

  function close() {
    setPicked(null)
    setPerson(EMPTY)
    setErrors({})
    onOpenChange(false)
  }

  async function go(e?: FormEvent) {
    e?.preventDefault()
    setErrors({})
    try {
      if (kind === "kmu" && picked)
        await addKmu.mutateAsync({ researchId, userId: picked.userId })
      if (kind === "outside")
        await askOutside.mutateAsync({ researchId, ...person })
      close()
    } catch (err) {
      // Field problems show under their fields; only other problems get the notice.
      failWith(
        !isAppError(err)
          ? { _: "Something went wrong. Try again." }
          : Object.keys(err.issues).length
            ? err.issues
            : { _: err.message }
      )
    }
  }

  const field = (k: keyof typeof EMPTY, label: string, type = "text") => (
    <Field label={label} htmlFor={`co-${k}`} error={errors[k]}>
      <TextInput
        id={`co-${k}`}
        type={type}
        value={person[k]}
        invalid={Boolean(errors[k])}
        aria-describedby={errors[k] ? `co-${k}-err` : undefined}
        onChange={(e) => setPerson({ ...person, [k]: e.target.value })}
      />
    </Field>
  )

  return (
    <Dialog
      open={open}
      onOpenChange={(o) => (o ? onOpenChange(true) : close())}
      title="Add a co-supervisor"
      size="md"
      actions={
        <>
          <Button onClick={close}>Cancel</Button>
          <Button
            variant="primary"
            loading={addKmu.isPending || askOutside.isPending}
            disabled={kind === "kmu" && !picked}
            // The outside form submits itself, so Enter in its fields works too.
            {...(kind === "outside"
              ? { type: "submit", form: "co-outside" }
              : { onClick: () => void go() })}
          >
            {kind === "outside"
              ? "Send to admin for approval"
              : picked
                ? `Add ${picked.name}`
                : "Add co-supervisor"}
          </Button>
        </>
      }
    >
      <div className="dialog-form">
        <div className="choice" role="radiogroup" aria-label="Where from">
          {(
            [
              ["kmu", "KMU faculty", "Already on Research Hub"],
              ["outside", "Outside KMU", "Hospital, other university"],
            ] as const
          ).map(([k, title, note]) => (
            <label key={k} data-on={kind === k}>
              <input
                type="radio"
                name="co-kind"
                checked={kind === k}
                onChange={() => setKind(k)}
              />
              <span className="radio" aria-hidden="true" />
              <div>
                <b>{title}</b>
                <span>{note}</span>
              </div>
            </label>
          ))}
        </div>
        {kind === "kmu" ? (
          <>
            <SearchBar
              size="md"
              label="Search faculty"
              placeholder="Search by name, interest or skill"
              value={query}
              onSearch={setQuery}
            />
            {matches?.length ? (
              <ul className="co-pick">
                {matches.map((m) => (
                  <li key={m.userId}>
                    <button
                      type="button"
                      aria-pressed={picked?.userId === m.userId}
                      onClick={() => setPicked(m)}
                    >
                      <div>
                        <Person
                          name={m.name}
                          sub={`${m.designation} · ${m.institute} · ${m.placesLeft} places left`}
                        />
                        {m.interests.length ? (
                          <div className="tags">
                            {m.interests.slice(0, 6).map((t) => (
                              <span key={t} className="rh-tag rh-tag--static">
                                {t}
                              </span>
                            ))}
                          </div>
                        ) : null}
                      </div>
                      {picked?.userId === m.userId ? (
                        <span className="ok">
                          <Icon name="check-circle" title="Selected" />
                        </span>
                      ) : (
                        <span />
                      )}
                    </button>
                  </li>
                ))}
              </ul>
            ) : query.length >= 2 && !isFetching ? (
              <p className="muted-s">
                No active KMU supervisor matches "{query}".
              </p>
            ) : (
              <p className="muted-s">
                Type at least two letters and press Enter.
              </p>
            )}
            {picked ? (
              <p className="muted-s">
                {picked.name} and {studentName} get an email. The research
                appears in {picked.name}'s Co-supervised list.
              </p>
            ) : null}
          </>
        ) : (
          <form
            id="co-outside"
            className="dialog-form"
            onSubmit={go}
            noValidate
          >
            <div className="g2">
              {field("name", "Full name")}
              {field("email", "Email", "email")}
              {field("organisation", "Organisation")}
              {field("designation", "Designation")}
            </div>
            <Field
              label="Why this person"
              htmlFor="co-reason"
              hint="At least 20 characters. The institute admin reads this."
              error={errors.reason}
            >
              <TextArea
                id="co-reason"
                value={person.reason}
                invalid={Boolean(errors.reason)}
                aria-describedby={
                  errors.reason ? "co-reason-err" : "co-reason-hint"
                }
                onKeyDown={submitOnCtrlEnter}
                onChange={(e) =>
                  setPerson({ ...person, reason: e.target.value })
                }
              />
            </Field>
            <Notice
              tone="info"
              title="The institute admin checks outside co-supervisors"
            >
              Once approved, they get an invitation email and see only this
              research.
            </Notice>
          </form>
        )}
        {errors._ ? <Notice tone="blocked">{errors._}</Notice> : null}
      </div>
    </Dialog>
  )
}
