import { Link, createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { z } from "zod"
import { Button, Field, Icon } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { PasswordInput } from "@/components/app/password-input"
import { PasswordRules } from "@/components/app/password-rules"
import { resetPasswordFn } from "@/features/auth/auth.functions"
import { isAppError } from "@/lib/app-error"

/** The auth service sends people here with `token`, or with `error` when the link is no longer valid. */
export const Route = createFileRoute("/reset-password")({
  validateSearch: z.object({
    token: z.string().optional().catch(undefined),
    error: z.string().optional().catch(undefined),
  }),
  head: () => ({ meta: [{ title: "Choose a new password · Research Hub" }] }),
  component: ResetPassword,
})

const EXPIRED = "This link has expired. Ask for a new one."

function ResetPassword() {
  const { token, error: linkError } = Route.useSearch()
  const [password, setPassword] = useState("")
  const [error, setError] = useState<string | null>(null)
  const [done, setDone] = useState(false)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (!token) return
    if (password.length < 8) return setError("Use at least 8 characters.")
    if (password.length > 128) return setError("Use at most 128 characters.")
    setBusy(true)
    setError(null)
    try {
      await resetPasswordFn({ data: { token, password } })
      setDone(true)
    } catch (err) {
      setError(
        isAppError(err)
          ? (err.issues.password ?? err.message)
          : "Something went wrong. Try again."
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout pitch="Every idea checked. Every thesis kept.">
      {done ? (
        <>
          <span className="bigic bigic--ok">
            <Icon name="check" />
          </span>
          <h1 className="auth-h">Your password is changed</h1>
          <p className="auth-sub">Sign in with your new password.</p>
          <Button variant="primary" size="lg" link={{ to: "/sign-in" }}>
            Sign in
          </Button>
        </>
      ) : !token || linkError ? (
        <>
          <span className="bigic bigic--wait">
            <Icon name="clock" />
          </span>
          <h1 className="auth-h">This link does not work any more</h1>
          <p className="auth-sub">{EXPIRED}</p>
          <Button variant="primary" link={{ to: "/forgot-password" }}>
            Send a new link
          </Button>
        </>
      ) : (
        <>
          <h1 className="auth-h">Choose a new password</h1>
          <form onSubmit={onSubmit} className="auth-form" noValidate>
            <Field label="New password" htmlFor="password" error={error}>
              <PasswordInput
                id="password"
                name="password"
                autoComplete="new-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                invalid={!!error}
                required
              />
            </Field>
            <PasswordRules
              rules={[
                { label: "8 or more characters", ok: password.length >= 8 },
              ]}
            />
            <Button
              variant="primary"
              size="lg"
              block
              type="submit"
              loading={busy}
            >
              Save new password
            </Button>
          </form>
          <p className="auth-small">
            <Link to="/sign-in">Back to sign in</Link>
          </p>
        </>
      )}
    </AuthLayout>
  )
}
