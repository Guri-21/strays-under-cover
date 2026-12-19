import { clock } from '../time'

const R = 30
const LENGTH = 2 * Math.PI * R

interface Props {
  remainingMs: number
  totalMs: number
  label: string
  /** `cold`: nobody has claimed yet. `warm`: cover is on the way. */
  tone: 'cold' | 'warm'
}

/** The time left before something happens, as a ring that empties. */
export function Countdown({ remainingMs, totalMs, label, tone }: Props) {
  const left = Math.max(0, Math.min(1, totalMs > 0 ? remainingMs / totalMs : 0))
  return (
    <div className={`ring ring-${tone}`}>
      <svg viewBox="0 0 72 72" width="72" height="72" aria-hidden="true">
        <circle className="ring-track" cx="36" cy="36" r={R} />
        <circle className="ring-value" cx="36" cy="36" r={R} strokeDasharray={LENGTH} strokeDashoffset={LENGTH * (1 - left)} />
      </svg>
      <p>
        <strong>{clock(remainingMs)}</strong>
        <span>{label}</span>
      </p>
    </div>
  )
}
