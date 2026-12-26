import { useRef, useState } from "react"
import {
  Button,
  Checkbox,
  Field,
  Notice,
  Select,
  TextInput,
} from "@/components/rh"
import { instituteRequestInput } from "@/domain/institutes"
import { PROGRAM_LEVELS, PROGRAM_LEVEL_LABELS } from "@/domain/students"
import { formError } from "@/lib/form-error"
import { Turnstile } from "@/components/app/turnstile"
import { issuesByPath } from "@/lib/zod-issues"
import { LetterField } from "./letter-field"
import type { TurnstileHandle } from "@/components/app/turnstile"
import type { InstituteRequestInput } from "@/domain/institutes"
import type { ProgramLevel } from "@/domain/students"

export type RequestFormValues = Omit<
  InstituteRequestInput,
  "turnstileToken" | "affiliationNumber"
> & { affiliationNumber: string }

const blankProgram = () => ({
  name: "",
  code: "",
  level: "undergraduate" as ProgramLevel,
})
export const emptyRequest: RequestFormValues = {
  name: "",
  code: "",
  status: "affiliated",
  city: "",
  affiliationNumber: "",
  head: { name: "", designation: "" },
  focal: { name: "", email: "", mobile: "" },
  programs: [blankProgram()],
  letterFileId: "",
}
const LEVELS = PROGRAM_LEVELS.map((l) => ({
  value: l,
  label: PROGRAM_LEVEL_LABELS[l],
}))

/** The public request form, also reopened prefilled when KMU asks for changes. */
export function RequestForm({
  initial = emptyRequest,
  letterName = null,
  siteKey,
  submitLabel,
  onSubmit,
}: {
  initial?: RequestFormValues
  letterName?: string | null
  siteKey: string | undefined
  submitLabel: string
  onSubmit: (input: InstituteRequestInput) => Promise<void>
}) {
  const [v, setV] = useState(initial)
  const [fileName, setFileName] = useState(letterName)
  const [confirmed, setConfirmed] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const turnstile = useRef<TurnstileHandle>(null)
  const top = useRef<HTMLDivElement>(null)
  const showNotice = (message: string) => {
    setNotice(message)
    top.current?.scrollIntoView({ behavior: "smooth", block: "start" })
  }

  const bind = (
    path: string,
    get: (s: RequestFormValues) => string,
    put: (s: RequestFormValues, x: string) => RequestFormValues
  ) => ({
    id: path,
    value: get(v),
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setV(put(v, e.target.value)),
    invalid: !!errors[path],
    "aria-describedby": errors[path] ? `${path}-err` : undefined,
  })
  const setProgram = (
    i: number,
    patch: Partial<RequestFormValues["programs"][number]>
  ) =>
    setV({
      ...v,
      programs: v.programs.map((p, j) => (j === i ? { ...p, ...patch } : p)),
    })

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setNotice(null)
    const r = instituteRequestInput.safeParse({
      ...v,
      affiliationNumber:
        v.status === "affiliated" && v.affiliationNumber
          ? v.affiliationNumber
          : undefined,
      turnstileToken: token ?? "",
    })
    const issues = r.success ? {} : issuesByPath(r.error)
    if (!confirmed) issues.confirmed = "Tick to confirm before sending."
    if (!r.success || !confirmed) {
      setErrors(issues)
      showNotice(
        issues.turnstileToken && Object.keys(issues).length === 1
          ? "Wait for the check to finish, then send again."
          : "Check the highlighted fields."
      )
      return
    }
    setErrors({})
    setBusy(true)
    try {
      await onSubmit(r.data)
    } catch (err) {
      const { issues, notice } = formError(err)
      setErrors(issues)
      // A long form: the summary up top leads to the field further down.
      showNotice(notice ?? "Check the highlighted fields.")
      turnstile.current?.reset()
    } finally {
      setBusy(false)
    }
  }

  return (
    <form className="form" onSubmit={submit} noValidate>
      <div ref={top} />
      {notice && (
        <Notice tone="blocked" className="form-notice">
          {notice}
        </Notice>
      )}
      <section className="fsec">
        <header>
          <h3>Institute</h3>
          <p>As written in KMU records.</p>
        </header>
        <div>
          <Field label="Institute name" htmlFor="name" error={errors.name}>
            <TextInput
              {...bind(
                "name",
                (s) => s.name,
                (s, x) => ({ ...s, name: x })
              )}
            />
          </Field>
          <div className="g2">
            <Field
              label="Short code"
              htmlFor="code"
              error={errors.code}
              hint="2 to 8 capital letters or digits. Starts every Research ID."
            >
              <TextInput
                mono
                autoCapitalize="characters"
                {...bind(
                  "code",
                  (s) => s.code,
                  (s, x) => ({ ...s, code: x.toUpperCase() })
                )}
              />
            </Field>
            <Field label="City" htmlFor="city" error={errors.city}>
              <TextInput
                {...bind(
                  "city",
                  (s) => s.city,
                  (s, x) => ({ ...s, city: x })
                )}
              />
            </Field>
          </div>
          <div className="g2">
            <Field label="Status" htmlFor="status">
              <Select
                id="status"
                value={v.status}
                onValueChange={(status) =>
                  setV({
                    ...v,
                    status: status as RequestFormValues["status"],
                  })
                }
                options={[
                  { value: "constituent", label: "Constituent" },
                  { value: "affiliated", label: "Affiliated" },
                ]}
              />
            </Field>
            {v.status === "affiliated" && (
              <Field
                label="KMU affiliation notification number"
                htmlFor="affiliationNumber"
                error={errors.affiliationNumber}
                hint="On your affiliation letter from KMU."
              >
                <TextInput
                  mono
                  placeholder="KMU/AFF/2019/112"
                  {...bind(
                    "affiliationNumber",
                    (s) => s.affiliationNumber,
                    (s, x) => ({ ...s, affiliationNumber: x })
                  )}
                />
              </Field>
            )}
          </div>
        </div>
      </section>

      <section className="fsec">
        <header>
          <h3>Head of institute</h3>
          <p>The person who signs the authorisation letter.</p>
        </header>
        <div className="g2">
          <Field label="Name" htmlFor="head.name" error={errors["head.name"]}>
            <TextInput
              {...bind(
                "head.name",
                (s) => s.head.name,
                (s, x) => ({ ...s, head: { ...s.head, name: x } })
              )}
            />
          </Field>
          <Field
            label="Designation"
            htmlFor="head.designation"
            error={errors["head.designation"]}
          >
            <TextInput
              placeholder="Principal"
              {...bind(
                "head.designation",
                (s) => s.head.designation,
                (s, x) => ({ ...s, head: { ...s.head, designation: x } })
              )}
            />
          </Field>
        </div>
      </section>

      <section className="fsec">
        <header>
          <h3>Focal person</h3>
          <p>Becomes the institute admin. Adds supervisors and programs.</p>
        </header>
        <div>
          <Field label="Name" htmlFor="focal.name" error={errors["focal.name"]}>
            <TextInput
              {...bind(
                "focal.name",
                (s) => s.focal.name,
                (s, x) => ({ ...s, focal: { ...s.focal, name: x } })
              )}
            />
          </Field>
          <div className="g2">
            <Field
              label="Email"
              htmlFor="focal.email"
              error={errors["focal.email"]}
              hint="The invitation goes here."
            >
              <TextInput
                type="email"
                autoComplete="email"
                {...bind(
                  "focal.email",
                  (s) => s.focal.email,
                  (s, x) => ({ ...s, focal: { ...s.focal, email: x } })
                )}
              />
            </Field>
            <Field
              label="Mobile number"
              htmlFor="focal.mobile"
              error={errors["focal.mobile"]}
            >
              <TextInput
                type="tel"
                mono
                placeholder="0300-1234567"
                {...bind(
                  "focal.mobile",
                  (s) => s.focal.mobile,
                  (s, x) => ({ ...s, focal: { ...s.focal, mobile: x } })
                )}
              />
            </Field>
          </div>
        </div>
      </section>

      <section className="fsec">
        <header>
          <h3 data-required="">Programs</h3>
          <p>
            Programs whose students write a thesis. You can add more after
            approval.
          </p>
        </header>
        <div>
          <div className="progs">
            {v.programs.map((p, i) => (
              <div className="progrow" key={i}>
                <Field error={errors[`programs.${i}.name`]}>
                  <TextInput
                    aria-label={`Program ${i + 1} name`}
                    placeholder="Doctor of Physical Therapy"
                    value={p.name}
                    invalid={!!errors[`programs.${i}.name`]}
                    onChange={(e) => setProgram(i, { name: e.target.value })}
                  />
                </Field>
                <Field error={errors[`programs.${i}.code`]}>
                  <TextInput
                    aria-label={`Program ${i + 1} code`}
                    placeholder="DPT"
                    mono
                    value={p.code}
                    invalid={!!errors[`programs.${i}.code`]}
                    onChange={(e) =>
                      setProgram(i, { code: e.target.value.toUpperCase() })
                    }
                  />
                </Field>
                <Select
                  aria-label={`Program ${i + 1} level`}
                  value={p.level}
                  options={LEVELS}
                  onValueChange={(v) =>
                    setProgram(i, { level: v as ProgramLevel })
                  }
                />
                <Button
                  variant="quiet"
                  size="sm"
                  icon="x"
                  iconOnly
                  disabled={v.programs.length === 1}
                  onClick={() =>
                    setV({
                      ...v,
                      programs: v.programs.filter((_, j) => j !== i),
                    })
                  }
                >
                  Remove program {i + 1}
                </Button>
              </div>
            ))}
          </div>
          {errors.programs && (
            <p className="rh-field__error">{errors.programs}</p>
          )}
          {v.programs.length < 30 && (
            <Button
              variant="link"
              icon="plus"
              className="self-start"
              onClick={() =>
                setV({ ...v, programs: [...v.programs, blankProgram()] })
              }
            >
              Add a program
            </Button>
          )}
        </div>
      </section>

      <section className="fsec">
        <header>
          <h3>Authorisation</h3>
          <p>
            A letter on your letterhead, signed by the head, naming the focal
            person.
          </p>
        </header>
        <div>
          <LetterField
            fileId={v.letterFileId}
            fileName={fileName}
            token={token}
            error={errors.letterFileId}
            onUploaded={(letterFileId, name) => {
              setV({ ...v, letterFileId })
              setFileName(name)
            }}
            onTokenUsed={() => turnstile.current?.reset()}
          />
          <Field error={errors.confirmed}>
            <Checkbox
              label={
                <span data-required="">
                  I confirm this information is correct and I am allowed to send
                  it for my institute.
                </span>
              }
              checked={confirmed}
              onChange={setConfirmed}
            />
          </Field>
          <Turnstile ref={turnstile} siteKey={siteKey} onToken={setToken} />
        </div>
      </section>

      <div className="formfoot">
        <p>
          KMU may contact the head of institute to confirm. Nothing is public
          until KMU approves.
        </p>
        <Button variant="primary" size="lg" type="submit" loading={busy}>
          {submitLabel}
        </Button>
      </div>
    </form>
  )
}
