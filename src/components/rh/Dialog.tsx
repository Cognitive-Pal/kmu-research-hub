import {
  DialogBody,
  DialogContent,
  DialogFooter,
  DialogHeader,
  Dialog as DialogRoot,
  DialogTitle,
} from "@/components/ui/dialog"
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

const WIDTH = { sm: "", md: "sm:max-w-140", lg: "sm:max-w-190" }

/** The app's modal: the shadcn dialog (focus trap, Escape to close, scroll lock) with a title, body and actions. */
export function Dialog({
  open,
  onOpenChange,
  title,
  actions,
  size = "sm",
  children,
}: DialogProps) {
  return (
    <DialogRoot
      open={open}
      onOpenChange={(next: boolean) => onOpenChange(next)}
    >
      <DialogContent className={WIDTH[size]}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        <DialogBody>{children}</DialogBody>
        {actions ? <DialogFooter>{actions}</DialogFooter> : null}
      </DialogContent>
    </DialogRoot>
  )
}
