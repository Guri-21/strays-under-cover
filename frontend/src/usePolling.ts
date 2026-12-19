import { useCallback, useEffect, useRef, useState } from 'react'
import { ApiError } from './api'
import { config } from './config'

interface Polled<T> {
  /** undefined until the first response arrives. */
  data: T | undefined
  /** Plain-language problem from the latest attempt; the last good data stays on screen. */
  error: ApiError | null
  reload: () => Promise<void>
  setData: (value: T) => void
}

/**
 * Loads once, then every config.pollMs while the tab is visible, and again when the tab comes
 * back into view. Keeps showing the last good data if a refresh fails.
 */
export function usePolling<T>(load: () => Promise<T>): Polled<T> {
  const [data, setData] = useState<T | undefined>(undefined)
  const [error, setError] = useState<ApiError | null>(null)
  // Keep the latest loader in a ref (updated after render) so the interval never goes stale.
  const loadRef = useRef(load)
  useEffect(() => {
    loadRef.current = load
  })

  const reload = useCallback(async () => {
    try {
      setData(await loadRef.current())
      setError(null)
    } catch (e) {
      setError(e instanceof ApiError ? e : new ApiError(0, 'Something went wrong. Try again.'))
    }
  }, [])

  useEffect(() => {
    void reload()
    const id = setInterval(() => {
      if (!document.hidden) void reload()
    }, config.pollMs)
    const onVisible = () => {
      if (!document.hidden) void reload()
    }
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      clearInterval(id)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [reload])

  return { data, error, reload, setData }
}
