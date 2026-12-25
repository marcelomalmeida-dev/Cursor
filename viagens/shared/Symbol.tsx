/** Marcelo's 5-rect Symbol. Proportions stay untouched. */
export function Symbol({ size = 20 }: { size?: number }) {
  return (
    <svg
      className="symbol"
      width={size}
      height={size}
      viewBox="10 70 432 372"
      aria-hidden="true"
    >
      <g fill="var(--bright)">
        <rect x="36" y="132" width="328" height="24" />
        <rect x="116" y="244" width="252" height="24" />
        <rect x="20" y="356" width="344" height="24" />
        <rect x="388" y="80" width="24" height="352" />
      </g>
      <rect x="368" y="224" width="64" height="64" fill="var(--signal)" />
    </svg>
  )
}
