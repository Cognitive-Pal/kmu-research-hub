import { createFileRoute } from "@tanstack/react-router"
import { useSuspenseQuery } from "@tanstack/react-query"
import { useState } from "react"
import { Button, Field, Notice, Select, TextInput } from "@/components/rh"
import { profileInput } from "@/domain/institutes"
import { useUpdateProfile } from "@/features/institutes/setup.mutations"
import { setupQuery } from "@/features/institutes/setup.queries"
import { issuesByPath } from "@/features/institutes/zod-issues"
import { isAppError } from "@/lib/app-error"
import type { Setup } from "@/features/institutes/setup.queries"

export const Route = createFileRoute("/_app/admin/profile")({
  loader: ({ context }) =>
    context.queryClient.ensureQueryData(setupQuery(context.instituteId)),
  head: () => ({ meta: [{ title: "Institute profile · Research Hub" }] }),
  component: Profile,
})

function Profile() {
  const { instituteId } = Route.useRouteContext()
  const { data } = useSuspenseQuery(setupQuery(instituteId))
  return (
    <>
      <div className="rh-pagehead">
        <div className="rh-pagehead__txt">
          <h1>Institute profile</h1>
          <p>How the institute appears to students and in the library.</p>
        </div>
      </div>
      <ProfileForm key={instituteId} setup={data} />
    </>
  )
}

function ProfileForm({ setup }: { setup: Setup }) {
  const inst = setup.institute
  const [form, setForm] = useState({
    name: inst.name,
    code: inst.code,
    city: inst.city,
    status: inst.status,
  })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [notice, setNotice] = useState<string | null>(null)
  const [saved, setSaved] = useState(false)
  const update = useUpdateProfile()
  const codeEditable = !inst.codeLocked && inst.stage === "setting_up"

  async function submit(e: React.FormEvent) {
    e.preventDefault()
    setNotice(null)
    setSaved(false)
    const r = profileInput.safeParse({
      instituteId: inst.id,
      ...form,
      code: codeEditable ? form.code : undefined,
    })
    if (!r.success) return setErrors(issuesByPath(r.error))
    setErrors({})
    try {
      await update.mutateAsync(r.data)
      setSaved(true)
    } catch (err) {
      if (isAppError(err)) setErrors(err.issues)
      setNotice(
        isAppError(err) ? err.message : "Something went wrong. Try again."
      )
    }
  }

  return (
    <form className="dialog-form form-narrow" onSubmit={submit} noValidate>
      {notice && <Notice tone="blocked">{notice}</Notice>}
      {saved && <Notice tone="success">Profile saved.</Notice>}
      <Field label="Institute name" htmlFor="name" error={errors.name}>
        <TextInput
          id="name"
          value={form.name}
          invalid={!!errors.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
        />
      </Field>
      <div className="g2">
        <Field
          label="Short code"
          htmlFor="code"
          error={errors.code}
          hint={
            inst.codeLocked
              ? "Used in Research IDs, so it cannot change."
              : codeEditable
                ? "Starts every Research ID. Locks once the first ID uses it."
                : "Ask KMU to change the code after go-live."
          }
        >
          <TextInput
            id="code"
            mono
            value={form.code}
            disabled={!codeEditable}
            icon={codeEditable ? undefined : "lock"}
            invalid={!!errors.code}
            onChange={(e) =>
              setForm({ ...form, code: e.target.value.toUpperCase() })
            }
          />
        </Field>
        <Field label="City" htmlFor="city" error={errors.city}>
          <TextInput
            id="city"
            value={form.city}
            invalid={!!errors.city}
            onChange={(e) => setForm({ ...form, city: e.target.value })}
          />
        </Field>
      </div>
      <Field label="Status" htmlFor="status">
        <Select
          id="status"
          value={form.status}
          onChange={(e) =>
            setForm({
              ...form,
              status: e.target.value as typeof form.status,
            })
          }
          options={[
            { value: "constituent", label: "Constituent" },
            { value: "affiliated", label: "Affiliated" },
          ]}
        />
      </Field>
      <div>
        <Button variant="primary" type="submit" loading={update.isPending}>
          {setup.counts.profileComplete ? "Save" : "Confirm profile"}
        </Button>
      </div>
    </form>
  )
}
