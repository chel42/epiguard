import { Fragment, useCallback, useEffect, useState } from 'react'
import { GoogleMap, useJsApiLoader, Marker, Circle, InfoWindow } from '@react-google-maps/api'
import { Plus, Minus } from 'lucide-react'
import { getPatients } from '../../services/api'
import { useOutbreak } from '../../context/OutbreakContext'
import { DEMO_MAP_PATIENTS } from '../../constants/demoData'
import LoadingSpinner from '../shared/LoadingSpinner'

const DEFAULT_CENTER = { lat: -4.2634, lng: 15.2832 }
const MAP_CONTAINER = { width: '100%', height: '100%' }

const darkMapStyles = [
  { elementType: 'geometry', stylers: [{ color: '#040e1f' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#081425' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8d90a0' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#152031' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#111c2d' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
]

function buildMapOptions(center, zoom) {
  return {
  zoom: zoom || 13,
  center: center || DEFAULT_CENTER,
  disableDefaultUI: true,
  zoomControl: false,
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: false,
  styles: darkMapStyles,
}
}

function parseCoords(patient) {
  const loc = (patient.localisation || '').toLowerCase()
  if (loc.includes('pointe-noire')) return { lat: -4.7692, lng: 11.8664 }
  if (loc.includes('poto')) return { lat: -4.2701, lng: 15.2756 }
  if (loc.includes('moungali')) return { lat: -4.258, lng: 15.291 }
  if (loc.includes('bacongo')) return { lat: -4.2634, lng: 15.2832 }
  let hash = 0
  for (const c of patient.id_patient || '') hash = (hash << 5) - hash + c.charCodeAt(0)
  const off = ((hash % 100) - 50) / 1200
  return { lat: DEFAULT_CENTER.lat + off, lng: DEFAULT_CENTER.lng + off * 0.9 }
}

export default function EpiMap({ className = '', apiUnavailable = false }) {
  const { activeOutbreak, outbreakId } = useOutbreak()
  const mapCenter = {
    lat: activeOutbreak?.latitude ?? DEFAULT_CENTER.lat,
    lng: activeOutbreak?.longitude ?? DEFAULT_CENTER.lng,
  }
  const mapZoom = activeOutbreak?.zoom ?? 13
  const mapOptions = buildMapOptions(mapCenter, mapZoom)

  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: apiKey || '',
  })
  const [patients, setPatients] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [map, setMap] = useState(null)
  const [usingDemoMarkers, setUsingDemoMarkers] = useState(false)

  const loadPatients = useCallback(async () => {
    try {
      const data = await getPatients(outbreakId)
      const list = data.patients || []
      if (list.length > 0) {
        setPatients(list)
        setUsingDemoMarkers(false)
      } else {
        setPatients(DEMO_MAP_PATIENTS)
        setUsingDemoMarkers(true)
      }
    } catch (e) {
      console.warn('[EpiMap] API patients indisponible — marqueurs démo', e)
      setPatients(DEMO_MAP_PATIENTS)
      setUsingDemoMarkers(true)
    } finally {
      setLoading(false)
    }
  }, [outbreakId])

  useEffect(() => {
    setLoading(true)
    loadPatients()
    const id = setInterval(loadPatients, 60000)
    return () => clearInterval(id)
  }, [loadPatients])

  useEffect(() => {
    if (map) {
      map.panTo(mapCenter)
      map.setZoom(mapZoom)
    }
  }, [map, mapCenter.lat, mapCenter.lng, mapZoom])

  const handleZoom = (delta) => {
    if (!map) return
    const z = map.getZoom() || 13
    map.setZoom(z + delta)
  }

  const displayPatients = patients.length > 0 ? patients : DEMO_MAP_PATIENTS

  if (!apiKey) {
    return (
      <div
        className={`h-full w-full min-h-[240px] bg-surface-container-lowest grid-overlay flex items-center justify-center text-sm text-on-surface-variant p-4 text-center ${className}`}
      >
        <div>
          <p className="label-caps text-primary mb-2">Carte tactique</p>
          <p className="data-mono">Clé Google Maps manquante (VITE_GOOGLE_MAPS_API_KEY)</p>
        </div>
      </div>
    )
  }

  if (loadError) {
    return (
      <div className="h-full w-full min-h-[240px] panel-card-low flex items-center justify-center text-error text-sm p-4 text-center">
        Erreur chargement Google Maps
      </div>
    )
  }

  if (!isLoaded || loading) {
    return (
      <div className="h-full w-full min-h-[240px] bg-surface-container-lowest flex items-center justify-center">
        <LoadingSpinner size={32} />
      </div>
    )
  }

  return (
    <div className={`relative h-full w-full min-h-0 overflow-hidden isolate ${className}`}>
      <GoogleMap mapContainerStyle={MAP_CONTAINER} options={mapOptions} onLoad={setMap}>
        {displayPatients.map((p) => {
          const pos = parseCoords(p)
          const statut = (p.statut || '').toLowerCase()
          const isSuspect = statut.includes('suspect') || statut.includes('confirm')
          const fill = isSuspect ? '#ffb4ab' : '#ffb95f'
          return (
            <Fragment key={p.id_patient}>
              <Marker
                position={pos}
                onClick={() => setSelected(p)}
                icon={{
                  path: window.google?.maps?.SymbolPath?.CIRCLE,
                  scale: isSuspect ? 10 : 7,
                  fillColor: fill,
                  fillOpacity: 0.95,
                  strokeColor: '#081425',
                  strokeWeight: 2,
                }}
              />
              <Circle
                center={pos}
                radius={500}
                options={{
                  fillColor: fill,
                  fillOpacity: 0.1,
                  strokeOpacity: 0.35,
                  strokeWeight: 1,
                  strokeColor: fill,
                }}
              />
            </Fragment>
          )
        })}
        {selected && (
          <InfoWindow position={parseCoords(selected)} onCloseClick={() => setSelected(null)}>
            <div className="p-2 text-sm max-w-[200px] bg-surface-container text-on-surface font-sans">
              <p className="font-semibold">{selected.nom}</p>
              <p className="text-on-surface-variant">{selected.statut}</p>
              <p className="data-mono text-xs mt-1">{selected.id_patient}</p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      {apiUnavailable && (
        <div className="absolute inset-0 z-20 flex items-center justify-center bg-[var(--color-bg)]/70 pointer-events-none">
          <p className="data-mono text-sm text-on-surface-variant text-center px-6">
            API déconnectée — carte en mode limité
          </p>
        </div>
      )}

      {usingDemoMarkers && !apiUnavailable && (
        <div className="absolute top-3 left-3 z-[5] px-2 py-1 rounded-tactical bg-surface-container/90 border border-outline-variant">
          <p className="data-mono text-[10px] text-tertiary">Marqueurs démo</p>
        </div>
      )}

      <div className="absolute top-3 right-3 flex flex-col gap-2 z-[5] pointer-events-auto">
        <button
          type="button"
          onClick={() => handleZoom(1)}
          className="w-9 h-9 bg-surface-container border border-outline-variant flex items-center justify-center hover:bg-surface-container-high text-on-surface-variant rounded-tactical shadow-sm"
          aria-label="Zoom avant"
        >
          <Plus size={18} />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-1)}
          className="w-9 h-9 bg-surface-container border border-outline-variant flex items-center justify-center hover:bg-surface-container-high text-on-surface-variant rounded-tactical shadow-sm"
          aria-label="Zoom arrière"
        >
          <Minus size={18} />
        </button>
      </div>

      <div className="absolute bottom-3 left-3 z-[5] panel-card p-3 bg-surface-container/90 max-w-[200px] pointer-events-none">
        <p className="label-caps text-on-surface-variant mb-2 text-[10px]">Légende tactique</p>
        <div className="space-y-1.5">
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-error rounded-full" />
            <span className="data-mono text-[11px] text-on-surface">Confirmé / suspect</span>
          </div>
          <div className="flex items-center gap-2">
            <span className="w-2.5 h-2.5 bg-tertiary rounded-full" />
            <span className="data-mono text-[11px] text-on-surface">Contact</span>
          </div>
        </div>
      </div>
    </div>
  )
}
