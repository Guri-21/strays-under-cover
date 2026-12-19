import { useState } from 'react'
import { useOnScreen } from '../site/motion'

// Original artwork for this project: a stray curled up under a streetlamp on a winter night.
// Every shape's plain (unanimated) style is the finished, covered picture, so turning motion off
// still shows a complete scene.

type Point = [number, number]

const onCurve = (t: number, a: Point, b: Point, c: Point): Point => [
  (1 - t) ** 2 * a[0] + 2 * (1 - t) * t * b[0] + t ** 2 * c[0],
  (1 - t) ** 2 * a[1] + 2 * (1 - t) * t * b[1] + t ** 2 * c[1],
]

const WIRES: [Point, Point, Point][] = [
  [[-10, 18], [110, 92], [250, 30]],
  [[250, 30], [345, 86], [350, 46]],
]
const BULB_COLOURS = ['#ffb454', '#ff7a66', '#6fd0c2', '#ffe08a']
const BULBS = WIRES.flatMap(([a, b, c], w) =>
  (w === 0 ? [0.12, 0.27, 0.42, 0.57, 0.72, 0.87] : [0.3, 0.62]).map((t) => onCurve(t, a, b, c)),
)

const PAUSE_KEY = 'strays.motion-paused'

interface Props {
  /** `story` starts with the dog uncovered and shivering; `covered` drapes the sack at once. */
  mode?: 'story' | 'covered'
  className?: string
}

export function NightScene({ mode = 'story', className = '' }: Props) {
  const [paused, setPaused] = useState(() => localStorage.getItem(PAUSE_KEY) === '1')
  const [take, setTake] = useState(0)
  const [ref, onScreen] = useOnScreen<HTMLDivElement>()

  const pause = (on: boolean) => {
    localStorage.setItem(PAUSE_KEY, on ? '1' : '0')
    setPaused(on)
  }

  // Paused by the person: show the finished picture. Merely off screen: hold the loops only.
  return (
    <div ref={ref} className={`scene scene-${mode}${paused ? ' is-paused' : ''}${onScreen ? '' : ' is-away'} ${className}`}>
      <svg
        key={take}
        viewBox="0 0 600 440"
        preserveAspectRatio="xMidYMax meet"
        role="img"
        aria-label="Drawing of a stray dog asleep under a streetlamp, covered with a jute sack"
      >
        <defs>
          <linearGradient id="sc-cone" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#ffd48f" stopOpacity="0.34" />
            <stop offset="1" stopColor="#ffb454" stopOpacity="0.03" />
          </linearGradient>
          <radialGradient id="sc-pool">
            <stop offset="0" stopColor="#ffc574" stopOpacity="0.5" />
            <stop offset="1" stopColor="#ffb454" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sc-halo">
            <stop offset="0" stopColor="#ffdca0" stopOpacity="0.75" />
            <stop offset="1" stopColor="#ffb454" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sc-bloom">
            <stop offset="0" stopColor="#ff9b45" stopOpacity="0.55" />
            <stop offset="1" stopColor="#ff9b45" stopOpacity="0" />
          </radialGradient>
          <radialGradient id="sc-fog">
            <stop offset="0" stopColor="#c9d6ee" stopOpacity="0.2" />
            <stop offset="1" stopColor="#c9d6ee" stopOpacity="0" />
          </radialGradient>
          <pattern id="sc-jute" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(35)">
            <rect width="9" height="9" fill="#c99d64" />
            <path d="M0 2.5h9M0 7h9" stroke="#a87c48" strokeWidth="1.6" />
            <path d="M3 0v9" stroke="#dcb47d" strokeWidth="1.2" />
          </pattern>
        </defs>

        <g className="sc-stars" fill="#e9efff">
          {[[46, 92], [128, 140], [204, 104], [268, 168], [344, 130], [560, 58], [578, 170], [62, 196]].map(([x, y], i) => (
            <circle key={i} cx={x} cy={y} r={i % 3 === 0 ? 2 : 1.3} opacity="0.5" />
          ))}
        </g>

        {/* Roofs across the lane, a few windows still lit. */}
        <path
          fill="#131b39"
          d="M0 398V292h54v-26h62v44h38v-70h70v52h36v-30h44v64h62v-44h70v34h40v-58h58v36h66v104z"
        />
        <g fill="#ffcf7a" opacity="0.55">
          <rect x="70" y="290" width="9" height="11" rx="2" />
          <rect x="172" y="262" width="9" height="11" rx="2" />
          <rect x="196" y="262" width="9" height="11" rx="2" opacity="0.4" />
          <rect x="482" y="286" width="9" height="11" rx="2" />
          <rect x="560" y="296" width="9" height="11" rx="2" opacity="0.5" />
        </g>

        <g fill="none" stroke="#3a4670" strokeWidth="1.5">
          {WIRES.map(([a, b, c], i) => (
            <path key={i} d={`M${a} Q${b} ${c}`} />
          ))}
        </g>
        {BULBS.map(([x, y], i) => (
          <g key={i} className="sc-bulb" style={{ animationDelay: `${(i % 4) * -0.7}s` }}>
            <circle cx={x} cy={y + 7} r="11" fill={BULB_COLOURS[i % 4]} opacity="0.2" />
            <circle cx={x} cy={y + 7} r="4.2" fill={BULB_COLOURS[i % 4]} />
          </g>
        ))}

        <path d="M388 108h40l134 296H104z" fill="url(#sc-cone)" />
        <ellipse cx="312" cy="400" rx="262" ry="36" fill="url(#sc-pool)" />
        <path d="M20 401h560" stroke="#2a3660" strokeWidth="2" strokeLinecap="round" />

        <path d="M514 401V128c0-32-22-46-60-46h-40" fill="none" stroke="#46537f" strokeWidth="9" strokeLinecap="round" />
        <circle cx="408" cy="106" r="66" fill="url(#sc-halo)" />
        <path d="M380 104c2-26 52-30 56 0z" fill="#56649a" />
        <ellipse cx="408" cy="105" rx="19" ry="6" fill="#ffe6b5" />

        <ellipse className="sc-bloom" cx="322" cy="356" rx="200" ry="104" fill="url(#sc-bloom)" />

        <g className="sc-dog">
          <ellipse cx="308" cy="401" rx="190" ry="11" fill="#070b1a" opacity="0.55" />
          <g className="sc-breathe">
            <path
              d="M188 394c-6-62 50-112 130-114 90-2 144 46 140 96-2 14-18 20-40 20H214c-16 0-25 2-26-2z"
              fill="#c58752"
            />
            <path d="M372 394c-16-42 16-76 68-64" fill="none" stroke="#a36b40" strokeWidth="5" strokeLinecap="round" />

            <g className="sc-blanket">
              <path
                d="M224 312c32-42 138-58 196-30 42 22 60 64 62 110-16 10-34-2-54 6-22 8-40-8-64 0s-42-8-66 0c-22 7-40-2-60-6 10-30 8-58-14-80z"
                fill="url(#sc-jute)"
              />
              <path d="M312 268c28 30 40 76 34 128M332 267c30 31 42 77 38 130" fill="none" stroke="#2f8b80" strokeWidth="8" />
              <path d="M262 300c22 30 24 66 14 96M406 282c24 32 32 74 24 114" fill="none" stroke="#8f6636" strokeWidth="3" strokeLinecap="round" opacity="0.7" />
              <path d="M233 312c30-35 130-49 184-22 38 20 55 56 58 96" fill="none" stroke="#f1d6a8" strokeWidth="2.2" strokeDasharray="6 7" strokeLinecap="round" />
            </g>
          </g>

          <path d="M453 372c17 26-23 36-77 32-46-3-80-2-108-6" fill="none" stroke="#b07647" strokeWidth="19" strokeLinecap="round" />
          <path d="M294 401c-10 0-18-1-26-3" fill="none" stroke="#ecd6b8" strokeWidth="19" strokeLinecap="round" />

          <rect x="128" y="382" width="72" height="16" rx="8" fill="#ecd6b8" />
          <rect x="148" y="391" width="62" height="11" rx="5.5" fill="#d9bd9b" />

          <path d="M204 322c-4-30 18-42 38-6z" fill="#87552f" />
          <path
            d="M152 356c2-30 30-48 62-46 34 3 54 26 50 52-3 22-28 30-56 28h-68c-14 0-22-10-18-20 6-11 18-13 30-14z"
            fill="#d29862"
          />
          <path d="M122 370c8-14 38-14 54 2 2 10-6 18-20 18h-16c-14 0-22-10-18-20z" fill="#ecd6b8" />
          <ellipse cx="126" cy="368" rx="8" ry="6" fill="#2b1c12" />
          <path d="M131 381q14 6 30 0" fill="none" stroke="#a57c5c" strokeWidth="2" strokeLinecap="round" />
          <path d="M180 345q10 8 21 0" fill="none" stroke="#4a2d19" strokeWidth="3.5" strokeLinecap="round" />
          <path d="M214 313c28-22 56-6 48 36-20 0-40-12-48-36z" fill="#985f39" />
        </g>

        <g className="sc-breath" fill="#dbe6fb">
          <circle cx="110" cy="366" r="5" />
          <circle cx="110" cy="366" r="7" />
          <circle cx="110" cy="366" r="9" />
        </g>

        <g className="sc-fog sc-fog-a">
          <ellipse cx="90" cy="388" rx="190" ry="46" fill="url(#sc-fog)" />
          <ellipse cx="470" cy="368" rx="170" ry="40" fill="url(#sc-fog)" />
        </g>
        <g className="sc-fog sc-fog-b">
          <ellipse cx="300" cy="412" rx="240" ry="40" fill="url(#sc-fog)" />
          <ellipse cx="540" cy="318" rx="120" ry="30" fill="url(#sc-fog)" />
        </g>
      </svg>
      <div className="scene-controls">
        {mode === 'story' && (
          <button type="button" onClick={() => { pause(false); setTake((n) => n + 1) }} aria-label="Replay the drawing" title="Replay">
            <svg width="16" height="16" viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 8a5 5 0 1 0 1.6-3.7" />
              <path d="M3 2.5v3h3" />
            </svg>
          </button>
        )}
        <button type="button" onClick={() => pause(!paused)} aria-label={paused ? 'Play motion' : 'Pause motion'} title={paused ? 'Play motion' : 'Pause motion'}>
          <svg width="14" height="14" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
            {paused ? <path d="M4 2.5 13.5 8 4 13.500z" /> : <path d="M3.500 2.500h3v11h-3zM9.500 2.500h3v11h-3z" />}
          </svg>
        </button>
      </div>
    </div>
  )
}
