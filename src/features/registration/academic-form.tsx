import { Combobox, Field, Notice, Select, TextInput } from "@/components/rh"
import { PROGRAM_LEVELS, PROGRAM_LEVEL_LABELS } from "@/domain/students"
import { batchOptions } from "./academic-draft"
import { CardPhotoField } from "./card-photo-field"
import type { AcademicDraft } from "./academic-draft"
import type { RegistrationOptions } from "./registration.queries"

const OTHER = { value: "other", label: "Other, please specify" }
const STATUS_LABELS = { constituent: "Constituent", affiliated: "Affiliated" }
const SEMESTERS = Array.from({ length: 10 }, (_, i) => String(i + 1))

export type AcademicFormProps = {
  value: AcademicDraft
  onChange: (next: AcademicDraft) => void
  errors: Record<string, string>
  options: RegistrationOptions
}

/** Where the student studies and their numbers. Used by registration and the profile page. */
export function AcademicForm({
  value: v,
  onChange,
  errors,
  options,
}: AcademicFormProps) {
  const set = (patch: Partial<AcademicDraft>) => onChange({ ...v, ...patch })
  const otherInstitute = v.instituteId === "other"
  const otherProgram = v.programId === "other"
  const institute = options.institutes.find((i) => i.id === v.instituteId)
  const programs = options.programs.filter(
    (p) => p.instituteId === v.instituteId
  )
  const program = programs.find((p) => p.id === v.programId)

  const text = (
    name: keyof AcademicDraft,
    label: string,
    props: { hint?: string; mono?: boolean; type?: string; half?: boolean } = {}
  ) => (
    <Field
      label={label}
      htmlFor={name}
      hint={props.hint}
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
    <Field label={label} htmlFor={id} className="half">
      <TextInput id={id} readOnly value={value} />
    </Field>
  )

  return (
    <>
      <div className="g2">
        <Field label="University" htmlFor="university">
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
          <Combobox
            id="instituteId"
            name="instituteId"
            placeholder="Type your institute's name or code"
            empty="No institute matches. Not listed? Clear the search and choose “Other, please specify” at the end."
            value={v.instituteId}
            aria-invalid={errors.instituteId ? "true" : undefined}
            onValueChange={(v) => {
              const instituteId = v
              set({
                instituteId,
                programId: instituteId === "other" ? "other" : "",
              })
            }}
            options={[
              ...options.institutes.map((i) => ({
                value: i.id,
                label: `${i.name} (${i.code})`,
                keywords: i.city,
              })),
              OTHER,
            ]}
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

      <div className={otherProgram ? "g3o" : "g3w"}>
        {otherProgram ? (
          text("otherProgramName", "Program name")
        ) : (
          <Field label="Program" htmlFor="programId" error={errors.programId}>
            <Select
              id="programId"
              name="programId"
              placeholder="Choose your program"
              value={v.programId}
              disabled={!v.instituteId}
              aria-invalid={errors.programId ? "true" : undefined}
              onValueChange={(v) => set({ programId: v })}
              options={[
                ...programs.map((p) => ({ value: p.id, label: p.name })),
                OTHER,
              ]}
            />
          </Field>
        )}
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

      {otherInstitute ? (
        <Notice
          tone="review"
          title="Your institute has not joined Research Hub yet"
        >
          You can still create an account, search the library and test titles.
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
          mono: true,
        })}
        {text("registrationNo", "Registration number", {
          hint: "On your KMU registration slip.",
          mono: true,
        })}
      </div>

      <div className="sect">
        <div className="sect-h">
          <h3>Contact and identity</h3>
          <span>Required</span>
        </div>
        <div className="g2">
          {text("mobile", "Mobile number", {
            hint: "For example 0312-4567890.",
            mono: true,
            type: "tel",
          })}
          {text("cnic", "CNIC or B-Form number", {
            hint: "13 digits, for example 17301-1234567-1.",
            mono: true,
          })}
          <Field label="Batch" htmlFor="batch" error={errors.batch}>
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
