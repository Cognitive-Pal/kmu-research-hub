import { Icon } from "./Icon"
import { cx } from "./cx"
import type { ComponentProps } from "react"

export type SelectProps = Omit<
  ComponentProps<"select">,
  "value" | "defaultValue"
> & {
  options: Array<string | { value: string; label: string }>
  placeholder?: string
  value?: string
  defaultValue?: string
}

export function Select({
  options,
  placeholder,
  value,
  defaultValue,
  className,
  ...rest
}: SelectProps) {
  const state =
    value !== undefined
      ? { value }
      : { defaultValue: defaultValue ?? (placeholder ? "" : undefined) }
  return (
    <div className={cx("rh-select", className)}>
      <select {...state} {...rest}>
        {placeholder ? (
          <option value="" disabled>
            {placeholder}
          </option>
        ) : null}
        {options.map((o) => {
          const opt = typeof o === "string" ? { value: o, label: o } : o
          return (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          )
        })}
      </select>
      <Icon name="chevron-down" />
    </div>
  )
}
