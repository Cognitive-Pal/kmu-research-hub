import { Field, Select, TextInput } from "@/components/rh"

export type InstituteForm = {
  name: string
  code: string
  status: "constituent" | "affiliated"
  city: string
  focal: { name: string; email: string; password: string }
}

/** The institute and focal person fields KMU fills in, shared by the add and edit dialogs. */
export function InstituteFields({
  form,
  onChange,
  errors,
  withFocal = true,
  passwordLabel,
  passwordHint,
}: {
  form: InstituteForm
  onChange: (form: InstituteForm) => void
  errors: Record<string, string>
  /** False when the institute has no admin yet: only the institute's own fields show. */
  withFocal?: boolean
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
      {withFocal ? (
        <>
          <div className="g2">
            <Field
              label="Focal person"
              htmlFor="focal.name"
              error={errors["focal.name"]}
            >
              <TextInput
                {...input("focal.name", form.focal.name, (name) => ({
                  ...form,
                  focal: { ...form.focal, name },
                }))}
              />
            </Field>
            <Field
              label="Email"
              htmlFor="focal.email"
              error={errors["focal.email"]}
            >
              <TextInput
                type="email"
                {...input("focal.email", form.focal.email, (email) => ({
                  ...form,
                  focal: { ...form.focal, email },
                }))}
              />
            </Field>
          </div>
          <Field
            label={passwordLabel}
            htmlFor="focal.password"
            error={errors["focal.password"]}
            hint={passwordHint}
          >
            <TextInput
              mono
              autoComplete="off"
              spellCheck={false}
              {...input("focal.password", form.focal.password, (password) => ({
                ...form,
                focal: { ...form.focal, password },
              }))}
            />
          </Field>
        </>
      ) : null}
    </>
  )
}
