const KEYWORDS: { match: string; label: string }[] = [
  { match: '15 CAR', label: '15 Car' },
  { match: '12 CAR', label: '12 Car' },
  { match: 'AC', label: '❄ AC' },
  { match: 'Not on Sunday', label: 'Not on Sunday' },
  { match: 'Not on Saturday', label: 'Not on Saturday' },
  { match: 'Saturday and Sunday', label: 'Sat & Sun' },
]

/**
 * Highlight day/AC/car keywords as restrained chips (§2.3.2).
 * Never filters the train out, and never duplicates raw note text.
 */
export default function NoteChips({
  note,
  hideAC = false,
  showRawRemainder = false,
}: {
  note: string
  hideAC?: boolean
  showRawRemainder?: boolean
}) {
  const text = (note || '').trim()
  if (!text || text.toUpperCase() === 'HARBOUR') return null

  const lower = text.toLowerCase()
  const matched = KEYWORDS.filter((k) => {
    if (k.match === 'AC') {
      return /\bac\b/i.test(text)
    }
    return lower.includes(k.match.toLowerCase())
  })
  const visible = matched.filter((k) => !(hideAC && k.match === 'AC'))

  // Extract parenthetical platform notes like "(BO PF1)" or "(VR PF1)" cleanly
  const parens = [...text.matchAll(/\(([^)]+)\)/g)].map((m) => m[1].trim()).filter(Boolean)

  if (matched.length === 0) {
    return (
      <span className="nf-pill-muted inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-300">
        {text.replace(/^[()]+|[()]+$/g, '')}
      </span>
    )
  }

  if (visible.length === 0 && (!showRawRemainder || parens.length === 0)) {
    return null
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {visible.map((k) => (
        <span
          key={k.match}
          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            k.match === 'AC'
              ? 'nf-pill-ac'
              : 'bg-[#f5a524]/16 text-amber-800 dark:text-amber-200'
          }`}
        >
          {k.label}
        </span>
      ))}
      {showRawRemainder &&
        parens.map((p) => (
          <span
            key={p}
            className="nf-pill-muted inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium text-zinc-600 dark:text-zinc-300"
          >
            {p}
          </span>
        ))}
    </span>
  )
}

/** True when the source note marks this service as air-conditioned. */
export function isAC(note: string): boolean {
  return /\bac\b/i.test(note || '')
}
