import type { ReactNode } from 'react'

/** The mark: a sack drawn over a sleeping dog, under a lamp. */
function Mark() {
  return (
    <svg width="34" height="34" viewBox="0 0 34 34" aria-hidden="true">
      <circle cx="17" cy="17" r="17" fill="#1b2546" />
      <circle cx="17" cy="9" r="3" fill="#ffb454" />
      <path d="M7 25c0-7 5-11 11-11s10 4 10 11z" fill="#c99d64" />
      <path d="M17 15c2 3 2 6 1 10" stroke="#2f8b80" strokeWidth="2.4" fill="none" />
      <circle cx="9" cy="23" r="4" fill="#e3b487" />
    </svg>
  )
}

export function Wordmark() {
  return (
    <a className="wordmark" href="#/">
      <Mark />
      <span className="wordmark-main">Strays Under Cover</span>
    </a>
  )
}

/** Shown on every screen: this is about bedding, never about handling animals. */
export function SafetyLine() {
  return (
    <aside className="safety" aria-label="Safety notice">
      <p>
        <strong>Bedding, not handling.</strong> Do not touch an injured or aggressive animal. Call a local animal helpline.
      </p>
    </aside>
  )
}

export function DemoRibbon() {
  return (
    <div className="demo-ribbon" role="status">
      <strong>Demo settings:</strong> timers run in seconds.
    </div>
  )
}

interface ShellProps {
  children: ReactNode
  current?: 'map' | 'volunteer' | 'about'
  demo?: boolean
  /** Screens with a full-width night band supply their own `.wrap` sections. */
  flush?: boolean
}

export function Shell({ children, current, demo, flush = false }: ShellProps) {
  const link = (href: string, name: ShellProps['current'], label: string) => (
    <a href={href} aria-current={current === name ? 'page' : undefined}>
      {label}
    </a>
  )
  return (
    <div className="shell">
      <header className="topbar">
        <div className="wrap topbar-row">
          <Wordmark />
          <nav className="topnav" aria-label="Main">
            {link('#/', 'map', 'Map')}
            {link('#/volunteer', 'volunteer', 'Volunteer')}
            {link('#/about', 'about', 'How it works')}
          </nav>
          <a className="btn btn-primary btn-small" href="#/report">Report a stray</a>
        </div>
      </header>
      <SafetyLine />
      {demo && <DemoRibbon />}
      <main className={flush ? undefined : 'wrap main'}>{children}</main>
      <footer className="foot">
        <div className="wrap">
          <p>Weather data by <a href="https://open-meteo.com/" target="_blank" rel="noopener noreferrer">Open-Meteo</a> (CC BY 4.0). Maps by Amazon Location Service.</p>
          <p>Built for WeMakeDevs x AWS Winter Hacks 2026.</p>
        </div>
      </footer>
    </div>
  )
}
