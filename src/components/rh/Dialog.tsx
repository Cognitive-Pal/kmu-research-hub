import { Dialog as BaseDialog } from "@base-ui/react/dialog"
import { Button } from "./Button"
import { cx } from "./cx"
import type { ReactNode } from "react"

export type DialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  actions?: ReactNode
  /** md fits a two-column form, lg a table such as column matching. */
  size?: "sm" | "md" | "lg"
  children?: ReactNode
}

/** Modal with focus trap, Escape to close and scroll lock (Base UI), dressed in the design system's markup. */
export function Dialog({
  open,
  onOpenChange,
  title,
  actions,
  size = "sm",
  children,
}: DialogProps) {
  return (
    <BaseDialog.Root
      open={open}
      onOpenChange={(next: boolean) => onOpenChange(next)}
    >
      <BaseDialog.Portal>
        <BaseDialog.Viewport className="rh-dialog-scrim rh-dialog-viewport">
          <BaseDialog.Popup className={cx("rh-dialog", `rh-dialog--${size}`)}>
            <div className="rh-dialog__head">
              <BaseDialog.Title className="rh-dialog__title">
                {title}
              </BaseDialog.Title>
              <BaseDialog.Close
                render={<Button variant="quiet" size="sm" icon="x" iconOnly />}
              >
                Close
              </BaseDialog.Close>
            </div>
            <div className="rh-dialog__body">{children}</div>
            {actions ? <div className="rh-dialog__foot">{actions}</div> : null}
          </BaseDialog.Popup>
        </BaseDialog.Viewport>
      </BaseDialog.Portal>
    </BaseDialog.Root>
  )
}
