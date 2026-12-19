import { useEffect, useState } from 'react'
import type { LatLng } from './types'

interface Forecast {
  utc_offset_seconds: number
  hourly: { time: string[]; temperature_2m: (number | null)[] }
}

/** Lowest temperature over the next 14 hours. Data from Open-Meteo (CC BY 4.0), credited in the footer. */
export async function tonightLow({ lat, lng }: LatLng): Promise<number | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lng.toFixed(2)}&hourly=temperature_2m&forecast_days=2&timezone=auto`
  try {
    const res = await fetch(url)
    if (!res.ok) return null
    const f = (await res.json()) as Forecast
    const now = Date.now()
    const values = f.hourly.time
      .map((t, i) => ({ at: Date.parse(`${t}Z`) - f.utc_offset_seconds * 1000, v: f.hourly.temperature_2m[i] }))
      .filter((x) => x.v !== null && x.at >= now - 3_600_000 && x.at < now + 14 * 3_600_000)
      .map((x) => x.v as number)
    return values.length ? Math.min(...values) : null
  } catch {
    return null
  }
}

export function useTonightLow(at: LatLng): number | null {
  const [low, setLow] = useState<number | null>(null)
  const key = `${at.lat.toFixed(2)},${at.lng.toFixed(2)}`
  useEffect(() => {
    const [lat, lng] = key.split(',').map(Number)
    let live = true
    void tonightLow({ lat, lng }).then((v) => live && setLow(v))
    return () => {
      live = false
    }
  }, [key])
  return low
}
