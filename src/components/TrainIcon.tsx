/** Square-cornered train front used for the brand mark and navigation. */
export default function TrainIcon({ className = '' }: { className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className={className}>
      <path
        fillRule="evenodd"
        d="M5 2.5h14l1.5 2.5v11.5L18 19H6l-2.5-2.5V5zM7 6v5h10V6zm.5 8v2h2.5v-2zm6.5 0v2h2.5v-2z"
      />
      <path d="M6.6 19.5h2.3L7 22.5H4.7zM15.1 19.5h2.3l1.9 3H17z" />
    </svg>
  )
}
