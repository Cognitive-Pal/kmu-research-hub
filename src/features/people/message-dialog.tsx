import { useQuery } from "@tanstack/react-query"
import { useRef, useState } from "react"
import {
  Button,
  Dialog,
  Field,
  Notice,
  TextArea,
  TextInput,
} from "@/components/rh"
import { Turnstile } from "@/components/app/turnstile"
import { MESSAGE_MAX, contactInput } from "@/domain/directory"
import {
  sessionQuery,
  turnstileSiteKeyQuery,
} from "@/features/auth/auth.queries"
import { toAppError } from "@/lib/app-error"
import { formError } from "@/lib/form-error"
import { submitOnCtrlEnter } from "@/lib/on-enter"
import { useFormErrors } from "@/lib/form-errors"
import { useSendMessage } from "./people.mutations"
import type { ChangeEvent, FormEvent } from "react"
import type { TurnstileHandle } from "@/components/app/turnstile"
import type { PersonCard } from "@/domain/directory"

/** Writes to a listed person. The browser only knows their id; the server looks up the address. */
export function MessageDialog({
  person,
  onClose,
}: {
  person: PersonCard
  onClose: () => void
}) {
  const { data: session } = useQuery(sessionQuery)
  const { data: siteKey } = useQuery(turnstileSiteKeyQuery)
  const [form, setForm] = useState({
    senderName: session?.name ?? "",
    senderEmail: session?.email ?? "",
    subject: "",
    message: "",
  })
  const [errors, setErrors, failWith] = useFormErrors()
  const [notice, setNotice] = useState<string | null>(null)
  const [token, setToken] = useState<string | null>(null)
  const turnstile = useRef<TurnstileHandle>(null)
  const send = useSendMessage()

  async function onSubmit(e: FormEvent) {
    e.preventDefault()
    if (send.isPending) return
    setNotice(null)
    const r = contactInput
      .omit({ turnstileToken: true })
      .safeParse({ ...form, recipientId: person.id })
    if (!r.success) return failWith(toAppError(r.error).issues)
    setErrors({})
    if (!token) {
      setNotice("Wait for the check to finish, then try again.")
      return failWith({})
    }
    try {
      await send.mutateAsync({ ...r.data, turnstileToken: token })
    } catch (err) {
      const failed = formError(err)
      failWith(failed.issues)
      setNotice(failed.notice)
      turnstile.current?.reset()
    }
  }

  const control = (name: keyof typeof form, hint = false) => ({
    id: `msg-${name}`,
    value: form[name],
    invalid: !!errors[name],
    "aria-describedby": errors[name]
      ? `msg-${name}-err`
      : hint
        ? `msg-${name}-hint`
        : undefined,
    onChange: (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setForm({ ...form, [name]: e.target.value }),
  })

  return (
    <Dialog
      open
      onOpenChange={(open) => !open && onClose()}
      title={`Message ${person.name}`}
      size="md"
      actions={
        send.isSuccess ? (
          <Button variant="primary" onClick={onClose}>
            Close
          </Button>
        ) : (
          <>
            <Button onClick={onClose}>Cancel</Button>
            <Button
              variant="primary"
              type="submit"
              form="message-form"
              loading={send.isPending}
            >
              Send message
            </Button>
          </>
        )
      }
    >
      {send.isSuccess ? (
        <Notice tone="success">
          Message sent. They will reply to your email if they wish.
        </Notice>
      ) : (
        <form
          id="message-form"
          className="dialog-form"
          onSubmit={(e) => void onSubmit(e)}
          noValidate
        >
          <div className="g2">
            <Field
              label="Your name"
              htmlFor="msg-senderName"
              error={errors.senderName}
            >
              <TextInput {...control("senderName")} autoComplete="name" />
            </Field>
            <Field
              label="Your email"
              htmlFor="msg-senderEmail"
              hint="They reply to this address."
              error={errors.senderEmail}
            >
              <TextInput
                {...control("senderEmail", true)}
                type="email"
                autoComplete="email"
              />
            </Field>
          </div>
          <Field label="Subject" htmlFor="msg-subject" error={errors.subject}>
            <TextInput {...control("subject")} />
          </Field>
          <Field
            label="Message"
            htmlFor="msg-message"
            count={`${form.message.trim().length.toLocaleString("en-US")} of ${MESSAGE_MAX.toLocaleString("en-US")}`}
            error={errors.message}
          >
            <TextArea
              {...control("message")}
              rows={6}
              onKeyDown={submitOnCtrlEnter}
            />
          </Field>
          <Turnstile ref={turnstile} siteKey={siteKey} onToken={setToken} />
          {notice ? <Notice tone="blocked">{notice}</Notice> : null}
        </form>
      )}
    </Dialog>
  )
}
