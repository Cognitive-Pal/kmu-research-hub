import { useState } from "react"
import { TextInput } from "@/components/rh"
import type { TextInputProps } from "@/components/rh"

/** Password field with a Show/Hide toggle. */
export function PasswordInput(props: Omit<TextInputProps, "type">) {
  const [shown, setShown] = useState(false)
  return (
    <div className="pw">
      <TextInput {...props} type={shown ? "text" : "password"} />
      <button
        type="button"
        aria-pressed={shown}
        aria-label={shown ? "Hide password" : "Show password"}
        onClick={() => setShown((s) => !s)}
      >
        {shown ? "Hide" : "Show"}
      </button>
    </div>
  )
}
