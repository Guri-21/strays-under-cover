import { useEffect, useState, type CSSProperties } from 'react'

export interface ThermoMark {
  label: string
  detail: string
  lit: boolean
  tone: 'chai' | 'mercury'
}

interface Props {
  /** 0 to 1. */
  level: number
  marks: [ThermoMark, ThermoMark, ThermoMark]
  /** Larger on wide screens and on the sign-in page. */
  tall?: boolean
  /** Small enough to sit inside a phone frame on the landing page. */
  compact?: boolean
}

// The colour follows the zone, not a smooth heat ramp: teal while waiting, amber once the reminder
// is due, red for the buddy and warden zone, with short blends between. (A long teal-to-amber
// blend passes through olive.) The same stops are in the tube gradient in styles.css, so the bulb
// matches the mercury at its height.
const STOPS: [number, string][] = [
  [0, '--muffler'],
  [0.28, '--muffler'],
  [0.38, '--chai'],
  [0.62, '--chai'],
  [0.72, '--mercury'],
  [1, '--mercury'],
]

function mercuryColour(level: number): string {
  const clamped = Math.min(1, Math.max(0, level))
  for (let i = 1; i < STOPS.length; i++) {
    const [t1, c1] = STOPS[i]
    const [t0, c0] = STOPS[i - 1]
    if (clamped <= t1) {
      if (c0 === c1) return `var(${c0})`
      return `color-mix(in oklch, var(${c1}) ${((clamped - t0) / (t1 - t0)) * 100}%, var(${c0}))`
    }
  }
  return 'var(--mercury)'
}

/**
 * The signature object: a fever-thermometer column. Mercury rises as a check-in goes unanswered
 * and passes three evenly spaced marks (reminder, buddy, warden). The marks are a real sequence,
 * so they are an ordered list; the tube itself is decoration for screen readers.
 */
export function Thermometer({ level, marks, tall, compact }: Props) {
  // Start empty, then rise to the real level once, so the first paint has a single moment of motion.
  // A short timer (not requestAnimationFrame) so it still fires when the tab is in the background.
  const [shown, setShown] = useState(0)
  useEffect(() => {
    const id = setTimeout(() => setShown(level), 40)
    return () => clearTimeout(id)
  }, [level])

  const style = { '--level': shown, '--bulb': mercuryColour(shown) } as CSSProperties

  return (
    <div className={`thermo${tall ? ' thermo-tall' : ''}${compact ? ' thermo-compact' : ''}`} style={style}>
      <div className="thermo-tube" aria-hidden="true">
        <div className="thermo-cover" />
      </div>
      <div className="thermo-bulb" aria-hidden="true" />
      <ol className="thermo-marks">
        {marks.map((m, i) => (
          <li
            key={m.label}
            className={`thermo-mark tone-${m.tone}${m.lit ? ' is-lit' : ''}`}
            style={{ '--at': (i + 1) / 3 } as CSSProperties}
          >
            <span className="thermo-dot" aria-hidden="true" />
            <span className="thermo-text">
              <span className="thermo-label">{m.label}</span>
              <span className="thermo-detail">{m.detail}</span>
            </span>
          </li>
        ))}
      </ol>
    </div>
  )
}
