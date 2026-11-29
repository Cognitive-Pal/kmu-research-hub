import { Button } from "./Button"
import { Wordmark } from "./Wordmark"
import type { ReactNode } from "react"

export type MobileTopBarProps = {
  onBack?: () => void
  title?: string
  right?: ReactNode
}

export function MobileTopBar({ onBack, title, right }: MobileTopBarProps) {
  return (
    <header className="rh-mtop">
      <div className="rh-mtop__left">
        {onBack ? (
          <Button
            variant="quiet"
            icon="arrow-left"
            iconOnly
            style={{ marginLeft: -8 }}
            onClick={onBack}
          >
            Back
          </Button>
        ) : null}
        {title ? (
          <span className="rh-mtop__title">{title}</span>
        ) : (
          <Wordmark compact />
        )}
      </div>
      <div style={{ display: "flex" }}>{right}</div>
    </header>
  )
}
