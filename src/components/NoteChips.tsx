import { generalDaysLabel, noteInfo, runningDaysLabel } from '../lib/service'

// Station codes the source uses in platform notes such as "(BO PF2)".
const NOTE_STATIONS: Record<string, string> = { BO: 'Borivali', VR: 'Virar', KYN: 'Kalyan', BHY: 'Bhayandar' }

type Tone = 'ac' | 'ladies' | 'day' | 'muted'

export interface NoteChip {
  label: string
  tone: Tone
}

/** Everything the source note says about a train, as chips for the train page. */
export function noteChips(note: string): NoteChip[] {
  const n = noteInfo(note)
  const chips: NoteChip[] = []
  if (n.ac) chips.push({ label: 'AC', tone: 'ac' })
  if (n.ladiesSpecial) chips.push({ label: 'Ladies Special', tone: 'ladies' })
  const days = runningDaysLabel(n)
  if (days) chips.push({ label: days, tone: 'day' })
  const general = generalDaysLabel(n)
  if (general) chips.push({ label: general, tone: 'day' })
  if (n.cars) chips.push({ label: n.cars, tone: 'muted' })
  if (n.ladiesCoaches) chips.push({ label: n.ladiesCoaches, tone: 'muted' })
  for (const ref of n.otherPlatforms) {
    const [code, pf] = ref.split(' PF')
    chips.push({ label: NOTE_STATIONS[code] ? `${NOTE_STATIONS[code]} PF ${pf}` : ref, tone: 'muted' })
  }
  if (n.extra) chips.push({ label: n.extra, tone: 'muted' })
  return chips
}

const TONE_CLASS: Record<Tone, string> = {
  ac: 'bg-cyan-600/12 text-cyan-800 dark:bg-cyan-400/14 dark:text-cyan-200',
  ladies: 'bg-pink-600/12 text-pink-800 dark:bg-pink-400/14 dark:text-pink-200',
  day: 'bg-[#f5a524]/16 text-amber-800 dark:text-amber-200',
  muted: 'nf-pill-muted font-medium text-zinc-600 dark:text-zinc-300',
}

export default function NoteChips({ note }: { note: string }) {
  const chips = noteChips(note)
  if (chips.length === 0) return null
  return (
    <span className="inline-flex flex-wrap items-center gap-1">
      {chips.map((c) => (
        <span key={c.label} className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-semibold ${TONE_CLASS[c.tone]}`}>
          {c.label}
        </span>
      ))}
    </span>
  )
}
