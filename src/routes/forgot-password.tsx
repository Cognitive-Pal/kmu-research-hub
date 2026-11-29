import { Link, createFileRoute } from "@tanstack/react-router"
import { useState } from "react"
import { Button, Field, Icon, TextInput } from "@/components/rh"
import { AuthLayout } from "@/components/app/auth-layout"
import { forgotPasswordFn } from "@/features/auth/auth.functions"
import { isAppError } from "@/lib/app-error"

export const Route = createFileRoute("/forgot-password")({
  head: () => ({ meta: [{ title: "Reset password · Research Hub" }] }),
  component: ForgotPassword,
})

function ForgotPassword() {
  const [sentTo, setSentTo] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const email = String(new FormData(e.currentTarget).get("email")).trim()
    setBusy(true)
    setError(null)
    try {
      await forgotPasswordFn({ data: { email } })
      setSentTo(email)
    } catch (err) {
      setError(
        isAppError(err)
          ? (err.issues.email ?? err.message)
          : "Something went wrong. Try again."
      )
    } finally {
      setBusy(false)
    }
  }

  return (
    <AuthLayout pitch="Every idea checked. Every thesis kept.">
      {sentTo ? (
        <>
          <span className="bigic bigic--mail">
            <Icon name="mail" />
          </span>
          <h1 className="auth-h">Check your email</h1>
          <p className="auth-sub">
            If <span className="mailbox">{sentTo}</span> has an account, a reset
            link is on its way. It works for 1 hour.
          </p>
          <Button variant="link" link={{ to: "/sign-in" }}>
            Back to sign in
          </Button>
        </>
      ) : (
        <>
          <h1 className="auth-h">Forgot your password?</h1>
          <p className="auth-sub">
            Enter your email and we will send you a link to choose a new one.
          </p>
          <form onSubmit={onSubmit} className="auth-form" noValidate>
            <Field label="Email" htmlFor="email" error={error}>
              <TextInput
                id="email"
                name="email"
                type="email"
                autoComplete="email"
                required
                invalid={!!error}
              />
            </Field>
            <Button
              variant="primary"
              size="lg"
              block
              type="submit"
              loading={busy}
            >
              Send reset link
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
