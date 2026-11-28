const BASE = 'shrink-0 fill-none stroke-current'

/** Two chevrons: the train skips ahead. */
export function FastIcon({ className = 'h-3 w-3' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`${BASE} ${className}`} strokeWidth={2.6} strokeLinecap="square">
      <path d="m5 6 6 6-6 6M13 6l6 6-6 6" />
    </svg>
  )
}

/** One chevron: one stop at a time. */
export function SlowIcon({ className = 'h-3 w-3' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`${BASE} ${className}`} strokeWidth={2.6} strokeLinecap="square">
      <path d="m9 6 6 6-6 6" />
    </svg>
  )
}
