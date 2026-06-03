import { Fragment, useCallback, useEffect, useState } from 'react'
import { GoogleMap, useJsApiLoader, Marker, Circle, InfoWindow } from '@react-google-maps/api'
import { Plus, Minus } from 'lucide-react'
import { getPatients } from '../../services/api'
import LoadingSpinner from '../shared/LoadingSpinner'

const BRAZZAVILLE = { lat: -4.2634, lng: 15.2832 }
const MAP_CONTAINER = { width: '100%', height: '100%', minHeight: '280px' }

const darkMapStyles = [
  { elementType: 'geometry', stylers: [{ color: '#040e1f' }] },
  { elementType: 'labels.text.stroke', stylers: [{ color: '#081425' }] },
  { elementType: 'labels.text.fill', stylers: [{ color: '#8d90a0' }] },
  { featureType: 'road', elementType: 'geometry', stylers: [{ color: '#152031' }] },
  { featureType: 'water', elementType: 'geometry', stylers: [{ color: '#111c2d' }] },
  { featureType: 'poi', stylers: [{ visibility: 'off' }] },
]

const mapOptions = {
  zoom: 12,
  center: BRAZZAVILLE,
  disableDefaultUI: true,
  zoomControl: false,
  mapTypeControl: false,
  streetViewControl: false,
  fullscreenControl: false,
  styles: darkMapStyles,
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
  return { lat: BRAZZAVILLE.lat + off, lng: BRAZZAVILLE.lng + off * 0.9 }
}

export default function EpiMap({ className = '' }) {
  const apiKey = import.meta.env.VITE_GOOGLE_MAPS_API_KEY
  const { isLoaded, loadError } = useJsApiLoader({
    googleMapsApiKey: apiKey || '',
  })
  const [patients, setPatients] = useState([])
  const [selected, setSelected] = useState(null)
  const [loading, setLoading] = useState(true)
  const [map, setMap] = useState(null)

  const loadPatients = useCallback(async () => {
    try {
      const data = await getPatients()
      setPatients(data.patients || [])
    } catch (e) {
      console.error(e)
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => {
    loadPatients()
    const id = setInterval(loadPatients, 60000)
    return () => clearInterval(id)
  }, [loadPatients])

  const handleZoom = (delta) => {
    if (!map) return
    const z = map.getZoom() || 12
    map.setZoom(z + delta)
  }

  if (!apiKey) {
    return (
      <div
        className={`h-full min-h-[280px] bg-surface-container-lowest grid-overlay flex items-center justify-center text-sm text-on-surface-variant p-4 text-center border border-outline-variant ${className}`}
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
      <div className="h-full min-h-[280px] panel-card-low flex items-center justify-center text-error text-sm">
        Erreur chargement Google Maps
      </div>
    )
  }

  if (!isLoaded || loading) {
    return (
      <div className="h-full min-h-[280px] bg-surface-container-lowest flex items-center justify-center">
        <LoadingSpinner size={32} />
      </div>
    )
  }

  return (
    <div className={`relative h-full min-h-[280px] overflow-hidden border border-outline-variant ${className}`}>
      <div className="absolute inset-0 bg-surface-container-lowest grid-overlay pointer-events-none z-0 opacity-40" />
      <GoogleMap
        mapContainerStyle={MAP_CONTAINER}
        options={mapOptions}
        onLoad={setMap}
      >
        {patients.map((p) => {
          const pos = parseCoords(p)
          const isSuspect = (p.statut || '').includes('suspect')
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
          <InfoWindow
            position={parseCoords(selected)}
            onCloseClick={() => setSelected(null)}
          >
            <div className="p-2 text-sm max-w-[200px] bg-surface-container text-on-surface font-sans">
              <p className="font-semibold">{selected.nom}</p>
              <p className="text-on-surface-variant">{selected.statut}</p>
              <p className="data-mono text-xs mt-1">{selected.id_patient}</p>
            </div>
          </InfoWindow>
        )}
      </GoogleMap>

      <div className="absolute top-4 left-4 flex flex-col gap-2 z-10">
        <button
          type="button"
          onClick={() => handleZoom(1)}
          className="w-10 min-h-touch bg-surface-container border border-outline-variant flex items-center justify-center hover:bg-surface-container-high text-on-surface-variant"
          aria-label="Zoom avant"
        >
          <Plus size={18} />
        </button>
        <button
          type="button"
          onClick={() => handleZoom(-1)}
          className="w-10 min-h-touch bg-surface-container border border-outline-variant flex items-center justify-center hover:bg-surface-container-high text-on-surface-variant"
          aria-label="Zoom arrière"
        >
          <Minus size={18} />
        </button>
      </div>

      <div className="absolute bottom-4 left-4 z-10 panel-card p-4 bg-surface-container/90">
        <p className="label-caps text-on-surface-variant mb-3">Légende tactique</p>
        <div className="space-y-2">
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 bg-error rounded-full shadow-glow-error animate-marker-glow" />
            <span className="data-mono text-on-surface">Confirmé</span>
          </div>
          <div className="flex items-center gap-3">
            <span className="w-3 h-3 bg-tertiary rounded-full shadow-glow-tertiary" />
            <span className="data-mono text-on-surface">Contact / suspect</span>
          </div>
        </div>
      </div>
    </div>
  )
}
