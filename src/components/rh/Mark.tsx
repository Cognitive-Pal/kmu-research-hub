export function Mark({ size = 28 }: { size?: number }) {
  return (
    <svg
      className="rh-mark"
      width={size}
      height={size}
      viewBox="0 0 28 28"
      aria-hidden="true"
    >
      <rect className="spine" x={3} y={6} width={5} height={18} rx={1} />
      <rect className="foil" x={3} y={9} width={5} height={1.6} />
      <rect className="spine" x={9.5} y={3} width={5.5} height={21} rx={1} />
      <rect className="foil" x={9.5} y={6.2} width={5.5} height={1.6} />
      <rect className="foil" x={9.5} y={19.4} width={5.5} height={1.6} />
      <rect
        className="lean"
        x={18.6}
        y={6.4}
        width={4.6}
        height={18}
        rx={1}
        transform="rotate(14 20.9 24.4)"
      />
    </svg>
  )
}
