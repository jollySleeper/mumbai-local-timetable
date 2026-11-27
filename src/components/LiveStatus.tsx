import type { UntrackedMode } from '../lib/live'

// Live running status is not connected yet. These pieces mark where it will
// appear so the layout doesn't shift once it is, and say plainly that every
// time shown today comes from the published timetable.

export function SourcePill({ untracked = null, short = false }: { untracked?: UntrackedMode | null; short?: boolean }) {
  const text = untracked
    ? short
      ? 'Scheduled only'
      : `Scheduled only · ${untracked} isn't tracked live`
    : short
      ? 'Scheduled'
      : 'Scheduled timetable'
  return (
    <span
      className={`nf-source inline-flex items-center gap-1.5 rounded-full font-semibold whitespace-nowrap text-zinc-700 dark:text-zinc-200 ${
        short ? 'py-0.5 pr-2 pl-1.5 text-[11px]' : 'py-[3px] pr-2.5 pl-2 text-[11.5px]'
      }`}
    >
      <span aria-hidden="true" className="h-[7px] w-[7px] shrink-0 rounded-full bg-[#8b8b94]" />
      {text}
    </span>
  )
}

export function LivePlaceholder({ text = 'Live position will appear here' }: { text?: string }) {
  return (
    <span className="mt-1 flex items-center gap-1.5 text-[11.5px] text-zinc-500 italic dark:text-zinc-400">
      <span aria-hidden="true" className="nf-ring" />
      {text}
    </span>
  )
}
