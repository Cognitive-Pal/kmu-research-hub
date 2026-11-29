import { cx } from "./cx"
import type { ComponentProps } from "react"

export type TextAreaProps = ComponentProps<"textarea"> & { invalid?: boolean }

export function TextArea({ invalid, className, ...rest }: TextAreaProps) {
  return (
    <textarea
      className={cx("rh-textarea", className)}
      aria-invalid={invalid ? "true" : undefined}
      {...rest}
    />
  )
}
