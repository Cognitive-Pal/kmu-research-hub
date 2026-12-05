/** A button that opens the file chooser. */
export function FilePicker({
  label,
  busy = false,
  onFiles,
  small,
  multiple,
  accept = ".xlsx,.xls,.csv",
}: {
  label: string
  busy?: boolean
  onFiles: (files: Array<File>) => void
  small?: boolean
  multiple?: boolean
  accept?: string
}) {
  return (
    <label
      className={
        small ? "rh-btn rh-btn--quiet rh-btn--sm" : "rh-btn rh-btn--primary"
      }
    >
      {busy ? <span className="rh-btn__spin" aria-hidden="true" /> : null}
      {label}
      <input
        type="file"
        accept={accept}
        multiple={multiple}
        disabled={busy}
        className="rh-sr"
        onChange={(e) => {
          const files = [...(e.target.files ?? [])]
          e.target.value = ""
          if (files.length) onFiles(files)
        }}
      />
    </label>
  )
}
