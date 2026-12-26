import { Icon } from "./Icon"
import { SkelFill, SkelText } from "./Skeleton"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type FieldProps = {
  label?: ReactNode
  htmlFor?: string
  hint?: ReactNode
  error?: ReactNode
  count?: ReactNode
  /** Says "(optional)" after the label. Every other labelled field gets a red asterisk. */
  optional?: boolean
  /** The person cannot change this field, so it is marked neither required nor optional. */
  readOnly?: boolean
  className?: string
  children: ReactNode
}

/**
 * Label, control, then either the error or the hint. Ids `<htmlFor>-err` / `-hint` are for aria-describedby.
 * In a skeleton the control and its count shimmer: a form opens filled in with saved data.
 */
export function Field({
  label,
  htmlFor,
  hint,
  error,
  count,
  optional,
  readOnly,
  className,
  children,
}: FieldProps) {
  return (
    <div className={cx("rh-field", className)}>
      {label || count ? (
        <div className="rh-field__top">
          <label
            className="rh-field__label"
            htmlFor={htmlFor}
            data-required={optional || readOnly ? undefined : ""}
          >
            {label}
            {optional ? (
              <span className="rh-field__opt"> (optional)</span>
            ) : null}
          </label>
          {count ? (
            <span className="rh-field__count">
              <SkelText>{count}</SkelText>
            </span>
          ) : null}
        </div>
      ) : null}
      <SkelFill block>{children}</SkelFill>
      {error ? (
        <p
          className="rh-field__error"
          id={htmlFor ? `${htmlFor}-err` : undefined}
        >
          <Icon name="alert" />
          {error}
        </p>
      ) : hint ? (
        <p
          className="rh-field__hint"
          id={htmlFor ? `${htmlFor}-hint` : undefined}
        >
          {hint}
        </p>
      ) : null}
    </div>
  )
}
