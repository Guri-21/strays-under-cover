import { useEffect, useState } from 'react'

//   #/                 the map and open reports
//   #/report           report a stray (no account needed)
//   #/r/<id>           one report (emails link here)
//   #/volunteer        sign in, set your area, see your claims   (?next=<id> returns to a report)
//   #/about            how it works
export type Route =
  | { name: 'home' }
  | { name: 'report' }
  | { name: 'detail'; id: string }
  | { name: 'volunteer'; next: string | null }
  | { name: 'about' }

const ID = /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/

export function parseHash(hash: string): Route {
  const detail = /^#\/r\/([^/?#]+)/.exec(hash)
  if (detail && ID.test(detail[1])) return { name: 'detail', id: detail[1] }
  if (hash.startsWith('#/report')) return { name: 'report' }
  if (hash.startsWith('#/volunteer')) {
    const next = /[?&]next=([^&]+)/.exec(hash)?.[1] ?? ''
    return { name: 'volunteer', next: ID.test(next) ? next : null }
  }
  if (hash.startsWith('#/about')) return { name: 'about' }
  return { name: 'home' }
}

export function useRoute(): Route {
  const [route, setRoute] = useState<Route>(() => parseHash(window.location.hash))
  useEffect(() => {
    const onChange = () => {
      setRoute(parseHash(window.location.hash))
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', onChange)
    return () => window.removeEventListener('hashchange', onChange)
  }, [])
  return route
}

export const go = (hash: string) => {
  window.location.hash = hash
}
