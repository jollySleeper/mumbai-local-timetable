// Ordered: a rule consumes the text it matches, so the longer phrases win over
// their fragments ("AC, General on Saturday and Sunday" means the AC rake runs
// as a non-AC train at weekends, not that the train runs only at weekends).
const KEYWORDS: { key: string; pattern: RegExp; label: string }[] = [
  { key: '15car', pattern: /15 car/i, label: '15 Car' },
  { key: '12car', pattern: /12 car/i, label: '12 Car' },
  { key: 'ac', pattern: /\bac\b/i, label: '❄ AC' },
  { key: 'ladies', pattern: /ladies spl\.?/i, label: 'Ladies special' },
  { key: 'weekdays', pattern: /not on saturday and sunday/i, label: 'Weekdays only' },
  { key: 'weekends', pattern: /only on saturday and sunday/i, label: 'Sat & Sun only' },
  { key: 'general-weekend', pattern: /general on saturday and sunday/i, label: 'Non-AC on Sat & Sun' },
  { key: 'general-sun', pattern: /general on sunday/i, label: 'Non-AC on Sunday' },
  { key: 'sunday-general', pattern: /sunday general/i, label: 'General on Sunday' },
  { key: 'not-sun-hol', pattern: /not on sunday\s*(?:&|and)\s*holidays?\.?/i, label: 'Not on Sun & holidays' },
  { key: 'not-sun', pattern: /not on sunday/i, label: 'Not on Sunday' },
  { key: 'not-sat', pattern: /not on saturday/i, label: 'Not on Saturday' },
  { key: 'sat-sun', pattern: /saturday and sunday/i, label: 'Sat & Sun' },
]

function matchKeywords(text: string): typeof KEYWORDS {
  let rest = text
  return KEYWORDS.filter((k) => {
    if (!k.pattern.test(rest)) return false
    rest = rest.replace(k.pattern, ' ')
    return true
  })
}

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

  const matched = matchKeywords(text)
  const visible = matched.filter((k) => !(hideAC && k.key === 'ac'))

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
          key={k.key}
          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${
            k.key === 'ac'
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

/** Chip labels recognised in a source note, in display order. */
export function noteLabels(note: string): string[] {
  return matchKeywords((note || '').trim()).map((k) => k.label)
}

/** True when the source note marks this service as air-conditioned. */
export function isAC(note: string): boolean {
  return /\bac\b/i.test(note || '')
}
