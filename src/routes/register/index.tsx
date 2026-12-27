import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { useRef, useState } from "react"
import { Button, Field, Notice, TextInput } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { PasswordInput } from "@/components/app/password-input"
import { PasswordRules } from "@/components/app/password-rules"
import { Turnstile } from "@/components/app/turnstile"
import { accountInput } from "@/domain/students"
import {
  loadTurnstileKey,
  turnstileSiteKeyQuery,
} from "@/features/auth/auth.queries"
import { registerFn } from "@/features/registration/registration.functions"
import { RegisterAs } from "@/features/registration/register-as"
import {
  REGISTER_PITCH,
  RegistrationSteps,
  RegistrationTrack,
} from "@/features/registration/registration-steps"
import { formError } from "@/lib/form-error"
import { useFormErrors } from "@/lib/form-errors"
import type { TurnstileHandle } from "@/components/app/turnstile"

export const Route = createFileRoute("/register/")({
  loader: ({ context }) => loadTurnstileKey(context.queryClient),
  head: () => ({ meta: [{ title: "Create your account · Research Hub" }] }),
  component: RegisterAccount,
})

function RegisterAccount() {
  const navigate = useNavigate()
  const qc = useQueryClient()
  const [form, setForm] = useState({ fullName: "", email: "", password: "" })
  const [errors, setErrors, failWith] = useFormErrors()
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const { data: siteKey } = useQuery(turnstileSiteKeyQuery)
  const [token, setToken] = useState<string | null>(null)
  const turnstile = useRef<TurnstileHandle>(null)
  const pw = form.password.toLowerCase()

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setNotice(null)
    const r = accountInput.safeParse(form)
    if (!r.success) {
      const issues: Record<string, string> = {}
      for (const i of r.error.issues) issues[String(i.path[0])] ??= i.message
      return failWith(issues)
    }
    setErrors({})
    if (!token) {
      setNotice("Wait for the check to finish, then try again.")
      return failWith({})
    }
    setBusy(true)
    try {
      await registerFn({ data: { ...r.data, turnstileToken: token } })
      await qc.refetchQueries({ queryKey: ["session"] })
      await navigate({ to: "/register/academic" })
    } catch (err) {
      const { issues, notice } = formError(
        err,
        "We could not create the account. Try again."
      )
      failWith(issues)
      setNotice(notice)
      turnstile.current?.reset()
    } finally {
      setBusy(false)
    }
  }

  const field = (
    name: keyof typeof form,
    label: string,
    input: React.ReactNode,
    hint?: string
  ) => (
    <Field label={label} htmlFor={name} hint={hint} error={errors[name]}>
      {input}
    </Field>
  )
  const inputProps = (name: keyof typeof form) => ({
    id: name,
    name,
    value: form[name],
    invalid: !!errors[name],
    "aria-describedby": errors[name] ? `${name}-err` : undefined,
    onChange: (e: React.ChangeEvent<HTMLInputElement>) =>
      setForm({ ...form, [name]: e.target.value }),
  })

  return (
    <AuthLayout pitch={REGISTER_PITCH} side={<RegistrationTrack current={0} />}>
      <RegisterAs current="student" />
      <RegistrationSteps current={0} />
      <h1 className="auth-h">Create your student account</h1>
      <p className="auth-sub">
        Institute admins get their account from KMU instead.
      </p>
      {notice && <Notice tone="blocked">{notice}</Notice>}
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        {field(
          "fullName",
          "Full name",
          <TextInput {...inputProps("fullName")} autoComplete="name" />,
          "As it appears on your student card."
        )}
        {field(
          "email",
          "Email",
          <TextInput
            {...inputProps("email")}
            type="email"
            autoComplete="email"
          />,
          "Use an email you check. Password reset links go here."
        )}
        {field(
          "password",
          "Password",
          <PasswordInput
            {...inputProps("password")}
            autoComplete="new-password"
          />
        )}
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
        <Turnstile ref={turnstile} siteKey={siteKey} onToken={setToken} />
        <div className="auth-actions">
          <span className="auth-small">
            Already registered? <Link to="/sign-in">Sign in</Link>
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
    </AuthLayout>
  )
}
