import { Icon } from "./Icon"
import { cx } from "./cx"
import type { ComponentProps } from "react"
import type { IconName } from "./icon-paths"

export type TextInputProps = ComponentProps<"input"> & {
  icon?: IconName
  invalid?: boolean
  mono?: boolean
}

export function TextInput({
  icon,
  invalid,
  mono,
  className,
  type = "text",
  ...rest
}: TextInputProps) {
  const input = (
    <input
      type={type}
      className={cx("rh-input", mono && "rh-input--mono", className)}
      aria-invalid={invalid ? "true" : undefined}
      {...rest}
    />
  )
  return icon ? (
    <div className="rh-inputwrap">
      <Icon name={icon} />
      {input}
    </div>
  ) : (
    input
  )
}
