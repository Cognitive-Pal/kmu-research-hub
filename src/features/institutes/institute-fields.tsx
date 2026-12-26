import { Field, Select, TextInput } from "@/components/rh"

export type InstituteForm = {
  name: string
  code: string
  status: "constituent" | "affiliated"
  city: string
  focal: { name: string; email: string; password: string }
}

export const emptyFocal: InstituteForm["focal"] = {
  name: "",
  email: "",
  password: "",
}

/** The focal person to send, or undefined when KMU left every admin field empty. */
export const filledFocal = (f: InstituteForm["focal"]) =>
  Object.values(f).some((v) => v.trim()) ? f : undefined

/** The institute and focal person fields KMU fills in, shared by the add and edit dialogs. */
export function InstituteFields({
  form,
  onChange,
  errors,
  focalPath = "focal",
  focalOptional = false,
  passwordOptional = false,
  passwordLabel,
  passwordHint,
}: {
  form: InstituteForm
  onChange: (form: InstituteForm) => void
  errors: Record<string, string>
  /** Where the server reports focal errors: `focal` for the admin, `newFocal` for a first admin. */
  focalPath?: "focal" | "newFocal"
  /** The institute has no admin yet and KMU may leave the admin fields empty. */
  focalOptional?: boolean
  /** A blank password keeps the current one. */
  passwordOptional?: boolean
  passwordLabel: string
  passwordHint: string
}) {
  const input = (
    path: string,
    value: string,
    put: (x: string) => InstituteForm
  ) => ({
    id: path,
    value,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      onChange(put(e.target.value)),
    invalid: !!errors[path],
    "aria-describedby": errors[path] ? `${path}-err` : undefined,
  })

  return (
    <>
      <Field label="Institute name" htmlFor="name" error={errors.name}>
        <TextInput
          {...input("name", form.name, (name) => ({ ...form, name }))}
        />
      </Field>
      <div className="g2">
        <Field
          label="Short code"
          htmlFor="code"
          error={errors.code}
          hint="2 to 8 capital letters or digits."
        >
          <TextInput
            mono
            {...input("code", form.code, (code) => ({
              ...form,
              code: code.toUpperCase(),
            }))}
          />
        </Field>
        <Field label="Status" htmlFor="status">
          <Select
            id="status"
            value={form.status}
            onValueChange={(v) =>
              onChange({
                ...form,
                status: v as InstituteForm["status"],
              })
            }
            options={[
              { value: "constituent", label: "Constituent" },
              { value: "affiliated", label: "Affiliated" },
            ]}
          />
        </Field>
      </div>
      <Field label="City" htmlFor="city" error={errors.city}>
        <TextInput
          {...input("city", form.city, (city) => ({ ...form, city }))}
        />
      </Field>
      <fieldset className="focal-set">
        <legend>
          Institute admin
          {focalOptional ? (
            <span className="rh-field__opt"> (optional)</span>
          ) : null}
        </legend>
        {focalOptional ? (
          <p className="muted-s">
            Leave these empty if the institute has no focal person yet. You can
            add one later from its page.
          </p>
        ) : null}
        <div className="g2">
          <Field
            label="Focal person"
            htmlFor={`${focalPath}.name`}
            optional={focalOptional}
            error={errors[`${focalPath}.name`]}
          >
            <TextInput
              {...input(`${focalPath}.name`, form.focal.name, (name) => ({
                ...form,
                focal: { ...form.focal, name },
              }))}
            />
          </Field>
          <Field
            label="Email"
            htmlFor={`${focalPath}.email`}
            optional={focalOptional}
            error={errors[`${focalPath}.email`]}
          >
            <TextInput
              type="email"
              {...input(`${focalPath}.email`, form.focal.email, (email) => ({
                ...form,
                focal: { ...form.focal, email },
              }))}
            />
          </Field>
        </div>
        <Field
          label={passwordLabel}
          htmlFor={`${focalPath}.password`}
          optional={focalOptional || passwordOptional}
          error={errors[`${focalPath}.password`]}
          hint={passwordHint}
        >
          <TextInput
            mono
            autoComplete="off"
            spellCheck={false}
            {...input(
              `${focalPath}.password`,
              form.focal.password,
              (password) => ({ ...form, focal: { ...form.focal, password } })
            )}
          />
        </Field>
      </fieldset>
    </>
  )
}
