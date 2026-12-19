import { useEffect, useState } from 'react'
import type { Level, Report } from './types'

/** Re-renders every `ms` so countdowns tick. */
export function useNow(ms = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(id)
  }, [ms])
  return now
}

const pad = (n: number) => String(n).padStart(2, '0')

/** 1:42:10 for an hour or more, 12:03 below that. */
export function clock(ms: number): string {
  const total = Math.max(0, Math.round(ms / 1000))
  const h = Math.floor(total / 3600)
  const m = Math.floor((total % 3600) / 60)
  const s = total % 60
  return h > 0 ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`
}

export function ago(ts: number, now: number): string {
  const diff = Math.max(0, now - ts)
  if (diff < 45_000) return 'just now'
  const min = Math.round(diff / 60_000)
  if (min < 60) return `${min} min ago`
  const h = Math.round(diff / 3_600_000)
  if (h < 24) return `${h} h ago`
  const d = Math.round(h / 24)
  return `${d} ${d === 1 ? 'day' : 'days'} ago`
}

export function timeOfDay(ts: number): string {
  return new Date(ts).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' })
}

export function describe(animals: Report['animals'], count: number): string {
  if (animals === 'puppies') return count === 1 ? 'A puppy' : `${count} puppies`
  return count === 1 ? 'A stray dog' : `${count} stray dogs`
}

export const LEVELS: readonly Level[] = ['near', 'wide', 'coordinator']

/**
 * The response ladder as 0 to 1. The three marks are evenly spaced. Volunteers nearby are told at
 * once, further ones one step later, the coordinator one step after that. The level never passes a
 * mark until the server has recorded that alert.
 */
export function ladderLevel(now: number, r: Report): number {
  let sent = 0
  LEVELS.forEach((level, i) => {
    if (r.alerts?.some((a) => a.level === level)) sent = i + 1
  })
  const steps = Math.max(0, Math.min(2, (now - r.cycleStartedAt) / (r.stepSeconds * 1000)))
  return Math.min(Math.min(3, sent + 1), Math.max(sent, 1 + steps)) / 3
}
