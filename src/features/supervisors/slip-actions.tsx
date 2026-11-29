import { useState } from "react"
import { Button } from "@/components/rh"
import { PrintableSlips, slipText } from "@/components/app/sign-in-slip"
import type { SlipData } from "@/components/app/sign-in-slip"

/** Copy, Print and Done for one or more slips. The slips live only in the dialog's state. */
export function SlipActions({
  slips,
  onDone,
}: {
  slips: Array<SlipData>
  onDone: () => void
}) {
  const [copied, setCopied] = useState(false)
  async function copy() {
    await navigator.clipboard.writeText(slips.map(slipText).join("\n\n"))
    setCopied(true)
    setTimeout(() => setCopied(false), 2000)
  }
  return (
    <>
      <PrintableSlips slips={slips} />
      <Button icon={copied ? "check" : "copy"} onClick={copy}>
        {copied ? "Copied" : "Copy details"}
      </Button>
      <Button icon="printer" onClick={() => window.print()}>
        {slips.length > 1 ? "Print slips" : "Print slip"}
      </Button>
      <Button variant="primary" onClick={onDone}>
        Done
      </Button>
    </>
  )
}
