// Tonight's low from Open-Meteo (free, no key, CC BY 4.0). A weather problem must never block a report.

interface Forecast {
  utc_offset_seconds: number;
  hourly: { time: string[]; temperature_2m: (number | null)[] };
}

/** Lowest temperature over the next `hours` hours. `time` values are local to the place. */
export function lowOverNext(f: Forecast, nowMs: number, hours = 14): number | null {
  const offset = f.utc_offset_seconds * 1000;
  const values: number[] = [];
  f.hourly.time.forEach((t, i) => {
    const at = Date.parse(`${t}Z`) - offset;
    const v = f.hourly.temperature_2m[i];
    if (typeof v === 'number' && at >= nowMs - 3_600_000 && at < nowMs + hours * 3_600_000) values.push(v);
  });
  return values.length ? Math.min(...values) : null;
}

export async function tonightLow(lat: number, lng: number, nowMs: number): Promise<number | null> {
  const url = `https://api.open-meteo.com/v1/forecast?latitude=${lat.toFixed(2)}&longitude=${lng.toFixed(2)}&hourly=temperature_2m&forecast_days=2&timezone=auto`;
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(3000) });
    if (!res.ok) return null;
    return lowOverNext((await res.json()) as Forecast, nowMs);
  } catch {
    return null;
  }
}
