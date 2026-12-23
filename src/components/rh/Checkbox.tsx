import { useState } from "react"
import { Icon } from "./Icon"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type CheckboxProps = {
  label: ReactNode
  name?: string
  checked?: boolean
  defaultChecked?: boolean
  onChange?: (checked: boolean) => void
  disabled?: boolean
  className?: string
}

export function Checkbox({
  label,
  name,
  checked,
  defaultChecked,
  onChange,
  disabled,
  className,
}: CheckboxProps) {
  const [own, setOwn] = useState(!!defaultChecked)
  return (
    <label className={cx("rh-check", className)}>
      <input
        type="checkbox"
        name={name}
        checked={checked ?? own}
        disabled={disabled}
        onChange={(e) => {
          setOwn(e.target.checked)
          onChange?.(e.target.checked)
        }}
      />
      <span className="rh-check__box" aria-hidden="true">
        <Icon name="check" />
      </span>
      <span>{label}</span>
    </label>
  )
}
