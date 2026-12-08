import { Link, createFileRoute, useNavigate } from "@tanstack/react-router"
import { useQueryClient } from "@tanstack/react-query"
import { useState } from "react"
import { z } from "zod"
import { Button, Field, Notice, TextInput } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { PasswordInput } from "@/components/app/password-input"
import { signInFn } from "@/features/auth/auth.functions"
import { rememberOneTimePassword } from "@/features/auth/one-time-password"
import { signInFields } from "@/domain/auth"
import { isAppError } from "@/lib/app-error"
import { issuesByPath } from "@/lib/zod-issues"

export const Route = createFileRoute("/sign-in")({
  validateSearch: z.object({ next: z.string().optional().catch(undefined) }),
  head: () => ({ meta: [{ title: "Sign in · Research Hub" }] }),
  component: SignIn,
})

function SignIn() {
  const { next } = Route.useSearch()
  const navigate = useNavigate()
  const qc = useQueryClient()
  // Field problems under their field; a refused sign-in or a limit in the notice.
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setNotice(null)
    const parsed = signInFields.safeParse({
      email: String(f.get("email") ?? ""),
      password: String(f.get("password") ?? ""),
    })
    if (!parsed.success) return setErrors(issuesByPath(parsed.error))
    setErrors({})
    setBusy(true)
    try {
      const r = await signInFn({ data: { ...parsed.data, next } })
      if (r.to === "/first-sign-in")
        rememberOneTimePassword(parsed.data.password)
      await qc.refetchQueries({ queryKey: ["session"] })
      await navigate({ href: r.to })
    } catch (err) {
      if (isAppError(err) && Object.keys(err.issues).length)
        setErrors(err.issues)
      else
        setNotice(
          isAppError(err)
            ? err.message
            : "We could not reach Research Hub. Check your connection, then try again."
        )
    } finally {
      setBusy(false)
    }
  }
  const clear = (k: string) => () => setErrors(({ [k]: _, ...rest }) => rest)

  return (
    <AuthLayout pitch="Every idea checked. Every thesis kept.">
      <h1 className="auth-h">Sign in</h1>
      <p className="auth-sub">
        Use the email you registered or were invited with.
      </p>
      {notice && <Notice tone="blocked">{notice}</Notice>}
      <form onSubmit={onSubmit} className="auth-form" noValidate>
        <Field label="Email" htmlFor="email" error={errors.email}>
          <TextInput
            id="email"
            name="email"
            type="email"
            autoComplete="username"
            required
            invalid={!!errors.email}
            aria-describedby={errors.email ? "email-err" : undefined}
            onChange={clear("email")}
          />
        </Field>
        <Field error={errors.password} htmlFor="password">
          <div className="rh-field__top">
            <label className="rh-field__label" htmlFor="password">
              Password
            </label>
            <Link to="/forgot-password" className="auth-link">
              Forgot password?
            </Link>
          </div>
          <PasswordInput
            id="password"
            name="password"
            autoComplete="current-password"
            required
            invalid={!!errors.password}
            aria-describedby={errors.password ? "password-err" : undefined}
            onChange={clear("password")}
          />
        </Field>
        <Button variant="primary" size="lg" block type="submit" loading={busy}>
          Sign in
        </Button>
      </form>
      <div className="auth-or">or</div>
      <p className="auth-small">
        New student? <Link to="/register">Create an account</Link>. Supervisors
        and admins get their account from their institute.
      </p>
      <Notice tone="info" icon="library">
        You can search the library without signing in.
      </Notice>
    </AuthLayout>
  )
}
