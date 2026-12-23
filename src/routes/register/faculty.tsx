import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import {
  useQuery,
  useQueryClient,
  useSuspenseQuery,
} from "@tanstack/react-query"
import { useRef, useState } from "react"
import { z } from "zod"
import {
  Button,
  Combobox,
  Field,
  Notice,
  Select,
  TextInput,
} from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { PasswordInput } from "@/components/app/password-input"
import { PasswordRules } from "@/components/app/password-rules"
import { PendingPage } from "@/components/app/route-states"
import { Turnstile } from "@/components/app/turnstile"
import { facultyDetails } from "@/domain/faculty"
import { DESIGNATIONS } from "@/domain/staff"
import { accountInput } from "@/domain/students"
import {
  loadTurnstileKey,
  turnstileSiteKeyQuery,
} from "@/features/auth/auth.queries"
import {
  SUPERVISOR_PITCH,
  SupervisorTrack,
} from "@/features/onboarding/supervisor-track"
import { registerFacultyFn } from "@/features/registration/faculty.functions"
import { facultyOptionsQuery } from "@/features/registration/faculty.queries"
import { RegisterAs } from "@/features/registration/register-as"
import { formError } from "@/lib/form-error"
import type { TurnstileHandle } from "@/components/app/turnstile"

export const Route = createFileRoute("/register/faculty")({
  loader: ({ context }) =>
    Promise.all([
      loadTurnstileKey(context.queryClient),
      context.queryClient.ensureQueryData(facultyOptionsQuery),
    ]),
  head: () => ({ meta: [{ title: "Register as faculty · Research Hub" }] }),
  component: RegisterFaculty,
  pendingComponent: () => (
    <PendingPage>
      <Layout />
    </PendingPage>
  ),
})

const formInput = z.intersection(accountInput, facultyDetails)

const empty = {
  fullName: "",
  email: "",
  password: "",
  instituteId: "",
  designation: "",
  cnic: "",
  mobile: "",
}
type Form = typeof empty

function Layout({ children }: { children?: React.ReactNode }) {
  return (
    <AuthLayout
      pitch={SUPERVISOR_PITCH}
      side={<SupervisorTrack current="account" />}
    >
      <RegisterAs current="faculty" />
      <h1 className="auth-h">Register as faculty</h1>
      <p className="auth-sub">
        Students can choose you as soon as you register. Your institute admin
        checks your details and can deactivate an account that is not theirs.
      </p>
      {children}
    </AuthLayout>
  )
}

function RegisterFaculty() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const { data: options } = useSuspenseQuery(facultyOptionsQuery)
  const { data: siteKey } = useQuery(turnstileSiteKeyQuery)
  const [form, setForm] = useState(empty)
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [token, setToken] = useState<string | null>(null)
  const turnstile = useRef<TurnstileHandle>(null)
  const pw = form.password.toLowerCase()

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice(null)
    const r = formInput.safeParse(form)
    if (!r.success) {
      const issues: Record<string, string> = {}
      for (const i of r.error.issues) issues[String(i.path[0])] ??= i.message
      return setErrors(issues)
    }
    setErrors({})
    if (!token)
      return setNotice("Wait for the check to finish, then try again.")
    setBusy(true)
    try {
      await registerFacultyFn({ data: { ...r.data, turnstileToken: token } })
      await qc.refetchQueries({ queryKey: ["session"] })
      await navigate({ to: "/onboarding/profile" })
    } catch (err) {
      const { issues, notice } = formError(
        err,
        "We could not create the account. Try again."
      )
      setErrors(issues)
      setNotice(notice)
      turnstile.current?.reset()
    } finally {
      setBusy(false)
    }
  }

  const set = (name: keyof Form, value: string) => {
    setForm({ ...form, [name]: value })
    setErrors({ ...errors, [name]: "" })
  }
  const inputProps = (name: keyof Form) => ({
    id: name,
    name,
    value: form[name],
    invalid: !!errors[name],
    "aria-describedby": errors[name] ? `${name}-err` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      set(name, e.target.value),
  })
  const selectProps = (name: keyof Form) => ({
    id: name,
    value: form[name],
    onValueChange: (v: string) => set(name, v),
    "aria-invalid": !!errors[name],
    "aria-describedby": errors[name] ? `${name}-err` : undefined,
  })

  return (
    <Layout>
      {notice && <Notice tone="blocked">{notice}</Notice>}
      {options.institutes.length ? null : (
        <Notice tone="info" title="No institute has joined yet">
          Faculty can register once KMU adds their institute.
        </Notice>
      )}
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        <Field label="Full name" htmlFor="fullName" error={errors.fullName}>
          <TextInput {...inputProps("fullName")} autoComplete="name" />
        </Field>
        <Field
          label="Email"
          htmlFor="email"
          error={errors.email}
          hint="Use an email you check. Password reset links go here."
        >
          <TextInput
            {...inputProps("email")}
            type="email"
            autoComplete="email"
          />
        </Field>
        <Field label="Password" htmlFor="password" error={errors.password}>
          <PasswordInput
            {...inputProps("password")}
            autoComplete="new-password"
          />
        </Field>
        <PasswordRules
          rules={[
            { label: "8 or more characters", ok: form.password.length >= 8 },
            {
              label: "Not your email or name",
              ok:
                pw.length > 0 &&
                pw !== form.email.trim().toLowerCase() &&
                pw !== form.fullName.trim().toLowerCase(),
            },
          ]}
        />
        <Field
          label="Institute"
          htmlFor="instituteId"
          error={errors.instituteId}
        >
          <Combobox
            {...selectProps("instituteId")}
            placeholder="Type your institute's name or code"
            empty="No institute matches. Try part of the name, the city or the code."
            options={options.institutes.map((i) => ({
              value: i.id,
              label: `${i.name} (${i.code})`,
              keywords: i.city,
            }))}
          />
        </Field>
        <Field
          label="Designation"
          htmlFor="designation"
          error={errors.designation}
        >
          <Select
            {...selectProps("designation")}
            placeholder="Choose your designation"
            options={DESIGNATIONS}
          />
        </Field>
        <div className="g2">
          <Field
            label="CNIC"
            htmlFor="cnic"
            error={errors.cnic}
            hint="13 digits. One account per CNIC."
          >
            <TextInput
              {...inputProps("cnic")}
              mono
              inputMode="numeric"
              placeholder="17301-1234567-1"
            />
          </Field>
          <Field
            label="Mobile"
            htmlFor="mobile"
            error={errors.mobile}
            hint="Your institute admin may call to check."
          >
            <TextInput
              {...inputProps("mobile")}
              type="tel"
              autoComplete="tel"
              placeholder="0333-9182736"
            />
          </Field>
        </div>
        <Turnstile ref={turnstile} siteKey={siteKey} onToken={setToken} />
        <div className="auth-actions">
          <span className="auth-small">
            Already registered?{" "}
            <Link to="/sign-in" search={{ as: "supervisor" }}>
              Sign in
            </Link>
          </span>
          <Button
            variant="primary"
            type="submit"
            iconRight="arrow-right"
            loading={busy}
          >
            Continue
          </Button>
        </div>
      </form>
    </Layout>
  )
}
