import { useQuery } from "@tanstack/react-query"
import { Field, Notice, Select, TextInput } from "@/components/rh"
import { standingOf } from "@/domain/institute-choice"
import { PROGRAM_LEVELS, PROGRAM_LEVEL_LABELS } from "@/domain/students"
import { batchOptions } from "./academic-draft"
import { CardPhotoField } from "./card-photo-field"
import { instituteChoiceQuery } from "./institute-choice.queries"
import { InstitutePicker } from "./institute-picker"
import type { AcademicDraft } from "./academic-draft"

const OTHER = { value: "other", label: "Other, please specify" }
const STATUS_LABELS = { constituent: "Constituent", affiliated: "Affiliated" }
const SEMESTERS = Array.from({ length: 10 }, (_, i) => String(i + 1))

export type AcademicFormProps = {
  value: AcademicDraft
  onChange: (next: AcademicDraft) => void
  errors: Record<string, string>
}

/** Where the student studies and their numbers. Used by registration and the profile page. */
export function AcademicForm({
  value: v,
  onChange,
  errors,
}: AcademicFormProps) {
  const set = (patch: Partial<AcademicDraft>) => onChange({ ...v, ...patch })
  const otherInstitute = v.instituteId === "other"
  const otherProgram = v.programId === "other"
  const { data: choice } = useQuery(instituteChoiceQuery(v.instituteId))
  const institute = choice?.institute
  const programs = choice?.programs ?? []
  const program = programs.find((p) => p.id === v.programId)
  const standing = institute ? standingOf(institute.live) : null

  const text = (
    name: keyof AcademicDraft,
    label: string,
    props: {
      hint?: string
      mono?: boolean
      type?: string
      half?: boolean
      optional?: boolean
    } = {}
  ) => (
    <Field
      label={label}
      htmlFor={name}
      hint={props.hint}
      optional={props.optional}
      error={errors[name]}
      className={props.half ? "half" : undefined}
    >
      <TextInput
        id={name}
        name={name}
        type={props.type}
        mono={props.mono}
        value={v[name]}
        invalid={!!errors[name]}
        aria-describedby={errors[name] ? `${name}-err` : undefined}
        onChange={(e) => set({ [name]: e.target.value })}
      />
    </Field>
  )
  const readOnly = (id: string, label: string, value: string) => (
    <Field label={label} htmlFor={id} readOnly className="half">
      <TextInput id={id} readOnly value={value} />
    </Field>
  )

  return (
    <>
      <div className="g2">
        <Field label="University" htmlFor="university" readOnly>
          <Select
            id="university"
            value="KMU"
            disabled
            options={[{ value: "KMU", label: "Khyber Medical University" }]}
          />
        </Field>
        <Field
          label="Institute"
          htmlFor="instituteId"
          error={errors.instituteId}
        >
          <InstitutePicker
            id="instituteId"
            name="instituteId"
            value={v.instituteId}
            withOther
            invalid={!!errors.instituteId}
            aria-describedby={
              errors.instituteId ? "instituteId-err" : undefined
            }
            onChange={(instituteId) =>
              set({
                instituteId,
                programId: instituteId === "other" ? "other" : "",
              })
            }
          />
        </Field>
        {otherInstitute ? (
          <>
            {text("otherInstituteName", "Institute name", {
              hint: "The full name, as on your student card.",
            })}
            {text("otherInstituteCity", "City")}
          </>
        ) : (
          <>
            {readOnly(
              "instituteStatus",
              "Institute status",
              institute ? STATUS_LABELS[institute.status] : ""
            )}
            {readOnly("instituteCity", "Institute city", institute?.city ?? "")}
          </>
        )}
      </div>

      {standing ? (
        <Notice
          tone={institute?.live ? "success" : "review"}
          title={standing.title}
        >
          {standing.detail}
        </Notice>
      ) : null}

      <div className="g3w">
        <Field label="Program" htmlFor="programId" error={errors.programId}>
          <Select
            id="programId"
            name="programId"
            placeholder="Choose your program"
            value={v.programId}
            disabled={!v.instituteId}
            aria-invalid={errors.programId ? "true" : undefined}
            onValueChange={(programId) => set({ programId })}
            options={[
              ...programs.map((p) => ({ value: p.id, label: p.name })),
              OTHER,
            ]}
          />
        </Field>
        {otherProgram ? (
          <Field
            label="Program level"
            htmlFor="programLevel"
            error={errors.programLevel}
            className="half"
          >
            <Select
              id="programLevel"
              name="programLevel"
              placeholder="Choose"
              value={v.programLevel}
              onValueChange={(v) =>
                set({
                  programLevel: v as AcademicDraft["programLevel"],
                })
              }
              options={PROGRAM_LEVELS.map((l) => ({
                value: l,
                label: PROGRAM_LEVEL_LABELS[l],
              }))}
            />
          </Field>
        ) : (
          readOnly(
            "programLevelShown",
            "Program level",
            program ? PROGRAM_LEVEL_LABELS[program.level] : ""
          )
        )}
        <Field
          label="Semester"
          htmlFor="semester"
          optional
          error={errors.semester}
          className="half"
        >
          <Select
            id="semester"
            name="semester"
            placeholder="Choose"
            value={v.semester}
            onValueChange={(v) => set({ semester: v })}
            options={SEMESTERS}
          />
        </Field>
      </div>
      {otherProgram
        ? text("otherProgramName", "Program name", {
            hint: "As on your student card. You can still choose a program from the list above.",
          })
        : null}

      {otherInstitute ? (
        <Notice
          tone="review"
          title="Your institute has not joined Research Hub yet"
        >
          You can still create an account, search the library and check titles.
          We will let KMU know, and email you when your institute joins. Sending
          a title to a supervisor waits until then.
        </Notice>
      ) : (
        <p className="auth-small">
          Program missing but institute listed? Choose “Other, please specify”
          under Program instead. Your institute admin adds it or moves you to
          the right one.
        </p>
      )}

      <div className="g2">
        {text("enrollmentNo", "Enrollment number", {
          hint: "On your student card, for example 21-IPMR-0147.",
          optional: true,
          mono: true,
        })}
        {text("registrationNo", "Registration number", {
          hint: "On your KMU registration slip. Classmates can find you by it, and your past theses show on your dashboard by it.",
          optional: true,
          mono: true,
        })}
      </div>

      <div className="sect">
        <div className="sect-h">
          <h3>Contact and identity</h3>
        </div>
        <div className="g2">
          {text("mobile", "Mobile number", {
            hint: "For example 0312-4567890.",
            optional: true,
            mono: true,
            type: "tel",
          })}
          {text("cnic", "CNIC or B-Form number", {
            hint: "13 digits, for example 17301-1234567-1. Your past theses show on your dashboard by it.",
            optional: true,
            mono: true,
          })}
          <Field label="Batch" htmlFor="batch" optional error={errors.batch}>
            <Select
              id="batch"
              name="batch"
              placeholder="Choose your batch"
              value={v.batch}
              onValueChange={(v) => set({ batch: v })}
              options={batchOptions()}
            />
          </Field>
        </div>
        <CardPhotoField
          fileId={v.cardPhotoFileId}
          error={errors.cardPhotoFileId}
          onChange={(cardPhotoFileId) => set({ cardPhotoFileId })}
        />
      </div>
    </>
  )
}
