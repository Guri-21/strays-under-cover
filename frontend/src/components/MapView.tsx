import { useCallback, useEffect, useRef, type MouseEvent } from 'react'
import type { Map as MapLibreMap, Marker } from 'maplibre-gl'
import 'maplibre-gl/dist/maplibre-gl.css'
import { config } from '../config'
import type { LatLng } from '../types'

export interface Pin extends LatLng {
  id: string
  kind: 'open' | 'claimed' | 'covered' | 'mine' | 'draft'
  label: string
  /** Shown inside the pin. */
  photo?: string
}

interface Props {
  pins: Pin[]
  centre: LatLng
  zoom?: number
  className?: string
  /** Keep every pin in view (the home map), instead of following `centre`. */
  fit?: boolean
  /** Called when the map is tapped (to place a pin). */
  onPick?: (p: LatLng) => void
  onSelect?: (id: string) => void
}

/** A real Amazon Location map when a key is configured, otherwise a simple stand-in that still works. */
export function MapView(props: Props) {
  return config.mapKey ? <AwsMap {...props} /> : <PlainMap {...props} />
}

// MapLibre positions a marker with a transform on the element itself, so anything that animates
// lives on the children.
function markerElement(pin: Pin, onSelect: (id: string) => void) {
  const el = document.createElement('button')
  el.type = 'button'
  el.classList.add('pin')
  const ping = document.createElement('span')
  ping.className = 'pin-ping'
  const dot = document.createElement('span')
  dot.className = 'pin-dot'
  if (pin.photo) dot.style.backgroundImage = `url("${pin.photo}")`
  el.append(ping, dot)
  el.addEventListener('click', (e) => {
    e.stopPropagation()
    onSelect(pin.id)
  })
  return el
}

function describePin(el: HTMLElement, pin: Pin) {
  el.dataset.kind = pin.kind
  el.dataset.photo = pin.photo ? 'yes' : 'no'
  el.setAttribute('aria-label', pin.label)
  el.title = pin.label
}

function AwsMap({ pins, centre, zoom = 14, className, fit, onPick, onSelect }: Props) {
  const holder = useRef<HTMLDivElement>(null)
  const map = useRef<MapLibreMap | null>(null)
  const markers = useRef(new globalThis.Map<string, { marker: Marker; el: HTMLElement }>())
  const fitted = useRef('')
  const latest = useRef({ pins, fit, onPick, onSelect })
  useEffect(() => {
    latest.current = { pins, fit, onPick, onSelect }
  })

  // Only changed pins are touched, so a new pin animates in once and the others stay put.
  const draw = useCallback(async () => {
    const { Marker: MapMarker, LngLatBounds } = await import('maplibre-gl')
    const m = map.current
    if (!m) return
    const { pins: wanted, fit: keepInView } = latest.current
    for (const pin of wanted) {
      let entry = markers.current.get(pin.id)
      if (!entry) {
        const el = markerElement(pin, (id) => latest.current.onSelect?.(id))
        describePin(el, pin)
        entry = { el, marker: new MapMarker({ element: el }).setLngLat([pin.lng, pin.lat]).addTo(m) }
        markers.current.set(pin.id, entry)
      } else {
        describePin(entry.el, pin)
        entry.marker.setLngLat([pin.lng, pin.lat])
      }
    }
    for (const [id, entry] of markers.current) {
      if (!wanted.some((p) => p.id === id)) {
        entry.marker.remove()
        markers.current.delete(id)
      }
    }
    const ids = wanted.map((p) => p.id).sort().join()
    if (keepInView && wanted.length && ids !== fitted.current) {
      fitted.current = ids
      const bounds = wanted.reduce((b, p) => b.extend([p.lng, p.lat]), new LngLatBounds())
      m.fitBounds(bounds, { padding: 56, maxZoom: 15, duration: 600 })
    }
  }, [])

  useEffect(() => {
    let gone = false
    const drawn = markers.current
    void (async () => {
      // MapLibre 6 runs tile parsing in a module worker that the bundler has to build; ?worker&url
      // bundles it with its imports, so it works in development and in the hosted build.
      const [{ Map, NavigationControl, setWorkerUrl }, worker] = await Promise.all([
        import('maplibre-gl'),
        import('maplibre-gl/dist/maplibre-gl-worker.mjs?worker&url'),
      ])
      setWorkerUrl(worker.default)
      if (gone || !holder.current) return
      // political-view=IND draws international borders as India officially shows them.
      const style = `https://maps.geo.${config.region}.amazonaws.com/v2/styles/Standard/descriptor?key=${config.mapKey}&color-scheme=Dark&political-view=IND`
      const m = new Map({ container: holder.current, style, center: [centre.lng, centre.lat], zoom })
      m.addControl(new NavigationControl({ showCompass: false }), 'top-right')
      m.on('click', (e) => latest.current.onPick?.({ lat: e.lngLat.lat, lng: e.lngLat.lng }))
      map.current = m
      void draw()
    })()
    return () => {
      gone = true
      map.current?.remove()
      map.current = null
      drawn.clear()
      fitted.current = ''
    }
    // The map is created once; later changes move it below.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  useEffect(() => {
    void draw()
  })

  useEffect(() => {
    if (!latest.current.fit) map.current?.easeTo({ center: [centre.lng, centre.lat], zoom, duration: 700 })
  }, [centre.lat, centre.lng, zoom])

  return <div ref={holder} className={`map ${className ?? ''}`} />
}

// A few kilometres across, centred on `centre`.
const SPAN = 0.03

function PlainMap({ pins, centre, className, onPick, onSelect }: Props) {
  const place = (p: LatLng) => ({
    left: `${50 + ((p.lng - centre.lng) / SPAN) * 100}%`,
    top: `${50 - ((p.lat - centre.lat) / SPAN) * 100}%`,
  })
  const pick = (e: MouseEvent<HTMLDivElement>) => {
    if (!onPick) return
    const box = e.currentTarget.getBoundingClientRect()
    onPick({
      lat: centre.lat - ((e.clientY - box.top) / box.height - 0.5) * SPAN,
      lng: centre.lng + ((e.clientX - box.left) / box.width - 0.5) * SPAN,
    })
  }
  return (
    <div className={`map map-plain ${className ?? ''}`} onClick={pick}>
      <span className="map-note">Simple map (no map key)</span>
      {pins.map((pin) => (
        <button
          key={pin.id}
          type="button"
          className="pin pin-placed"
          data-kind={pin.kind}
          data-photo={pin.photo ? 'yes' : 'no'}
          style={place(pin)}
          aria-label={pin.label}
          title={pin.label}
          onClick={(e) => {
            e.stopPropagation()
            onSelect?.(pin.id)
          }}
        >
          <span className="pin-ping" />
          <span className="pin-dot" style={pin.photo ? { backgroundImage: `url("${pin.photo}")` } : undefined} />
        </button>
      ))}
    </div>
  )
}
