import L from 'leaflet'
import {
  BellRing,
  Calendar,
  Camera,
  CheckCircle2,
  Clock,
  LocateFixed,
  MapPin,
  Navigation,
  Radio,
  Share2,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useRef, useState } from 'react'
import { type CityId, type RouteStop, SITE_CONFIG } from '../data/carreata'
import {
  formatSecondsAgo,
  LIVE_STATUS_LABELS,
  type LiveLocationState,
  type ViewerLocationStatus,
} from '../types/live'
import {
  computeRouteProgress,
  formatDistance,
  haversineMeters,
  playProximityChime,
} from '../utils/geo'

interface RouteMapSectionProps {
  selectedCityId: CityId
  onSelectCity: (cityId: CityId) => void
  live: LiveLocationState
  secondsSinceUpdate: number | null
  isStale: boolean
  viewerLocation: { lat: number; lng: number } | null
  locationStatus: ViewerLocationStatus
  onRequestViewerLocation: () => void
}

function escapeHtml(text: string): string {
  return text
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;')
}

function createPinIcon(stop: RouteStop, isActive: boolean): L.DivIcon {
  const isPhotoStop = stop.kind === 'Parada para fotos'
  const classes = [
    'carreata-pin',
    isPhotoStop ? 'carreata-pin--photo' : '',
    isActive ? 'carreata-pin--active' : '',
  ]
    .filter(Boolean)
    .join(' ')

  return L.divIcon({
    className: 'carreata-pin-wrapper',
    html: `<div class="${classes}">${stop.order}</div>`,
    iconSize: [34, 34],
    iconAnchor: [17, 17],
    popupAnchor: [0, -18],
  })
}

function createSantaIcon(): L.DivIcon {
  return L.divIcon({
    className: 'carreata-truck-pin-wrapper',
    html: `
      <div class="carreata-truck-pin" aria-label="Papai Noel da Carreata Netgo ao vivo">
        <span class="carreata-truck-ring"></span>
        <svg width="26" height="26" viewBox="0 0 32 32" fill="none" xmlns="http://www.w3.org/2000/svg" aria-hidden="true">
          <circle cx="24" cy="7" r="2.4" fill="#FFFFFF" />
          <path d="M9 14C9.8 8.5 14.2 5.5 22.5 7C19.5 9.5 22.5 11.5 23 14H9Z" fill="#C81E32" stroke="#FFFFFF" stroke-width="1.3" stroke-linejoin="round" />
          <rect x="8" y="13" width="16" height="3.2" rx="1.6" fill="#FFFFFF" />
          <circle cx="16" cy="18.2" r="4.2" fill="#FDE0C8" />
          <circle cx="14.4" cy="17.6" r="0.75" fill="#0B1B3B" />
          <circle cx="17.6" cy="17.6" r="0.75" fill="#0B1B3B" />
          <circle cx="16" cy="18.8" r="0.9" fill="#FF5E10" />
          <path d="M10.5 19.2C10.5 23.2 12.9 26.2 16 26.2C19.1 26.2 21.5 23.2 21.5 19.2C19.8 20.4 18 20.6 16 20.6C14 20.6 12.2 20.4 10.5 19.2Z" fill="#FFFFFF" />
        </svg>
      </div>
    `,
    iconSize: [44, 44],
    iconAnchor: [22, 22],
    popupAnchor: [0, -24],
  })
}

function createViewerIcon(): L.DivIcon {
  return L.divIcon({
    className: 'carreata-viewer-pin-wrapper',
    html: '<div class="carreata-viewer-pin" aria-label="Sua localização"></div>',
    iconSize: [18, 18],
    iconAnchor: [9, 9],
    popupAnchor: [0, -12],
  })
}

function buildPopupHtml(stop: RouteStop): string {
  return `
    <div style="min-width: 210px; max-width: 250px; padding: 4px 2px;">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px;">
        <span style="font-size:11px; font-weight:700; color:#FF5E10;">${escapeHtml(stop.kind)}</span>
        <span style="font-size:12px; font-weight:700; color:#F5C451;">${escapeHtml(stop.time)}</span>
      </div>
      <div style="font-size:14px; font-weight:700; color:#FFFFFF; line-height:1.25;">
        ${escapeHtml(stop.name)}
      </div>
      <div style="font-size:12px; color:#CBD5E1; margin-top:2px;">
        ${escapeHtml(stop.neighborhood)}
      </div>
      <p style="font-size:12px; color:#E2E8F0; margin:8px 0 0; line-height:1.4;">
        ${escapeHtml(stop.description)}
      </p>
    </div>
  `
}

function buildSantaPopupHtml(
  live: LiveLocationState,
  secondsSinceUpdate: number | null,
): string {
  const statusLabel = LIVE_STATUS_LABELS[live.status]
  const speedText =
    live.speed !== null && live.speed > 2
      ? `${Math.round(live.speed)} km/h`
      : null
  const updatedText = formatSecondsAgo(secondsSinceUpdate)

  return `
    <div style="min-width: 215px; max-width: 260px; padding: 4px 2px;">
      <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; margin-bottom:4px;">
        <span style="font-size:11px; font-weight:700; color:#FF5E10;">Papai Noel ao vivo</span>
        <span style="font-size:11px; font-weight:600; color:#F5C451;">${escapeHtml(updatedText)}</span>
      </div>
      <div style="font-size:14px; font-weight:700; color:#FFFFFF; line-height:1.25;">
        ${escapeHtml(statusLabel)}
      </div>
      ${
        live.note
          ? `<p style="font-size:12px; color:#E2E8F0; margin:6px 0 0; line-height:1.4;">${escapeHtml(live.note)}</p>`
          : ''
      }
      ${
        speedText
          ? `<div style="font-size:11px; color:#CBD5E1; margin-top:6px;">Velocidade aproximada: ${escapeHtml(speedText)}</div>`
          : ''
      }
    </div>
  `
}

export function RouteMapSection({
  selectedCityId,
  onSelectCity,
  live,
  secondsSinceUpdate,
  isStale,
  viewerLocation,
  locationStatus,
  onRequestViewerLocation,
}: RouteMapSectionProps) {
  const activeCity =
    SITE_CONFIG.cities.find((city) => city.id === selectedCityId) ??
    SITE_CONFIG.cities[0]

  const [activeStopId, setActiveStopId] = useState<string>(
    activeCity.stops[0]?.id ?? '',
  )
  const [followSanta, setFollowSanta] = useState(false)

  const mapContainerRef = useRef<HTMLDivElement | null>(null)
  const mapRef = useRef<L.Map | null>(null)
  const routeLayerRef = useRef<L.LayerGroup | null>(null)
  const santaMarkerRef = useRef<L.Marker | null>(null)
  const viewerMarkerRef = useRef<L.Marker | null>(null)
  const markersRef = useRef<Map<string, L.Marker>>(new Map())
  const boundsRef = useRef<L.LatLngBounds | null>(null)
  const followSantaRef = useRef(followSanta)
  followSantaRef.current = followSanta
  const chimePlayedRef = useRef(false)

  const hasLiveSignal =
    live.active && live.lat !== null && live.lng !== null
  const isSantaInSelectedCity =
    hasLiveSignal && live.cityId === activeCity.id
  const liveCityName =
    SITE_CONFIG.cities.find((city) => city.id === live.cityId)?.cityName ?? ''

  // Compute live distance from viewer to Papai Noel
  const distanceToSantaMeters = useMemo(() => {
    if (
      !isSantaInSelectedCity ||
      !viewerLocation ||
      live.lat === null ||
      live.lng === null
    ) {
      return null
    }
    return haversineMeters(
      [viewerLocation.lat, viewerLocation.lng],
      [live.lat, live.lng],
    )
  }, [isSantaInSelectedCity, viewerLocation, live.lat, live.lng])

  const isSantaNearby =
    distanceToSantaMeters !== null && distanceToSantaMeters <= 500

  // Play warm proximity chime once per session when Santa gets within 500m
  useEffect(() => {
    if (isSantaNearby && !chimePlayedRef.current) {
      chimePlayedRef.current = true
      playProximityChime()
    }
  }, [isSantaNearby])

  // Compute automatic stop progress along active city's KMZ route
  const routeProgress = useMemo(() => {
    if (!isSantaInSelectedCity || live.lat === null || live.lng === null) {
      return null
    }
    return computeRouteProgress(
      [live.lat, live.lng],
      activeCity.routePath,
      activeCity.stops,
    )
  }, [isSantaInSelectedCity, live.lat, live.lng, activeCity.routePath, activeCity.stops])

  const whatsappShareUrl = useMemo(() => {
    const text = hasLiveSignal
      ? `A Carreata de Natal Netgo está ao vivo em ${liveCityName}! Veja o Papai Noel no mapa: https://natal.netgo.net.br`
      : `Confira o roteiro da Carreata de Natal Netgo em ${activeCity.cityName} (${activeCity.shortDate}): https://natal.netgo.net.br`
    return `https://wa.me/?text=${encodeURIComponent(text)}`
  }, [hasLiveSignal, liveCityName, activeCity.cityName, activeCity.shortDate])

  // Keep activeStopId aligned with the first stop when switching cities
  useEffect(() => {
    setActiveStopId(activeCity.stops[0]?.id ?? '')
    setFollowSanta(false)
  }, [activeCity])

  // Initialize Leaflet map once
  useEffect(() => {
    if (!mapContainerRef.current || mapRef.current) {
      return
    }

    const map = L.map(mapContainerRef.current, {
      center: [-5.815, -35.255],
      zoom: 12,
      scrollWheelZoom: false,
      zoomControl: true,
    })

    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
      maxZoom: 19,
    }).addTo(map)

    const routeLayer = L.layerGroup().addTo(map)

    map.on('dragstart', () => {
      if (followSantaRef.current) {
        setFollowSanta(false)
      }
    })

    mapRef.current = map
    routeLayerRef.current = routeLayer

    return () => {
      map.remove()
      mapRef.current = null
      routeLayerRef.current = null
      santaMarkerRef.current = null
      viewerMarkerRef.current = null
      markersRef.current.clear()
    }
  }, [])

  // Draw route polyline and stop markers whenever selected city changes
  useEffect(() => {
    const map = mapRef.current
    const routeLayer = routeLayerRef.current
    if (!map || !routeLayer) {
      return
    }

    routeLayer.clearLayers()
    markersRef.current.clear()

    L.polyline(activeCity.routePath, {
      color: '#FF5E10',
      weight: 10,
      opacity: 0.28,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer)

    const mainLine = L.polyline(activeCity.routePath, {
      color: '#FF5E10',
      weight: 4,
      opacity: 0.98,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer)

    let mutedLine: L.Polyline | null = null
    if (activeCity.mutedPath && activeCity.mutedPath.length > 1) {
      mutedLine = L.polyline(activeCity.mutedPath, {
        color: '#94A3B8',
        weight: 3,
        opacity: 0.85,
        dashArray: '6 8',
        lineCap: 'round',
        lineJoin: 'round',
      })
        .bindTooltip('Trecho de deslocamento (luzes apagadas)', {
          sticky: true,
        })
        .addTo(routeLayer)
    }

    const initialStopId = activeCity.stops[0]?.id ?? ''

    activeCity.stops.forEach((stop) => {
      const marker = L.marker(stop.coords, {
        icon: createPinIcon(stop, stop.id === initialStopId),
        title: `${stop.order}. ${stop.name} (${stop.time})`,
      })

      marker.bindPopup(buildPopupHtml(stop), {
        offset: [0, -6],
      })

      marker.on('click', () => {
        setActiveStopId(stop.id)
        setFollowSanta(false)
      })

      marker.addTo(routeLayer)
      markersRef.current.set(stop.id, marker)
    })

    const bounds = mainLine.getBounds()
    if (mutedLine) {
      bounds.extend(mutedLine.getBounds())
    }
    activeCity.stops.forEach((stop) => bounds.extend(stop.coords))
    boundsRef.current = bounds

    map.fitBounds(bounds, {
      padding: [44, 44],
      maxZoom: 15,
    })
  }, [activeCity])

  // Sync active marker appearance when activeStopId changes
  useEffect(() => {
    activeCity.stops.forEach((stop) => {
      const marker = markersRef.current.get(stop.id)
      if (marker) {
        marker.setIcon(createPinIcon(stop, stop.id === activeStopId))
      }
    })
  }, [activeCity, activeStopId])

  // Update dedicated live Papai Noel marker without re-drawing the route
  useEffect(() => {
    const map = mapRef.current
    if (!map) {
      return
    }

    if (
      !live.active ||
      live.lat === null ||
      live.lng === null ||
      live.cityId !== activeCity.id
    ) {
      if (santaMarkerRef.current) {
        santaMarkerRef.current.remove()
        santaMarkerRef.current = null
      }
      return
    }

    const position: L.LatLngExpression = [live.lat, live.lng]
    const popupHtml = buildSantaPopupHtml(live, secondsSinceUpdate)

    if (!santaMarkerRef.current) {
      const santaMarker = L.marker(position, {
        icon: createSantaIcon(),
        zIndexOffset: 1000,
        title: 'Papai Noel da Carreata Netgo ao vivo',
      })
      santaMarker.bindPopup(popupHtml, { offset: [0, -8] })
      santaMarker.addTo(map)
      santaMarkerRef.current = santaMarker
    } else {
      santaMarkerRef.current.setLatLng(position)
      santaMarkerRef.current.setPopupContent(popupHtml)
    }

    if (followSantaRef.current) {
      map.panTo(position, { animate: true, duration: 0.8 })
    }
  }, [live, activeCity.id, secondsSinceUpdate])

  // Render viewer's own waiting location marker on the map
  useEffect(() => {
    const map = mapRef.current
    if (!map) {
      return
    }

    if (!viewerLocation) {
      if (viewerMarkerRef.current) {
        viewerMarkerRef.current.remove()
        viewerMarkerRef.current = null
      }
      return
    }

    const pos: L.LatLngExpression = [viewerLocation.lat, viewerLocation.lng]
    if (!viewerMarkerRef.current) {
      const marker = L.marker(pos, {
        icon: createViewerIcon(),
        zIndexOffset: 600,
        title: 'Você está aqui',
      })
      marker.bindPopup(
        '<div style="padding:2px 4px;font-size:12px;font-weight:700;color:#FFFFFF;">Você está aqui</div>',
      )
      marker.addTo(map)
      viewerMarkerRef.current = marker
    } else {
      viewerMarkerRef.current.setLatLng(pos)
    }
  }, [viewerLocation])

  const handleSelectStop = (stop: RouteStop) => {
    setActiveStopId(stop.id)
    setFollowSanta(false)
    const map = mapRef.current
    const marker = markersRef.current.get(stop.id)

    if (map) {
      map.flyTo(stop.coords, 15, { duration: 0.85 })
    }
    if (marker) {
      marker.openPopup()
    }
  }

  const handleFitRoute = () => {
    setFollowSanta(false)
    const map = mapRef.current
    const bounds = boundsRef.current
    if (!map || !bounds) {
      return
    }
    map.closePopup()
    map.fitBounds(bounds, {
      padding: [44, 44],
      maxZoom: 15,
    })
  }

  const handleToggleFollowSanta = () => {
    if (
      !isSantaInSelectedCity ||
      live.lat === null ||
      live.lng === null ||
      !mapRef.current
    ) {
      return
    }
    const next = !followSanta
    setFollowSanta(next)
    if (next) {
      mapRef.current.panTo([live.lat, live.lng], {
        animate: true,
        duration: 0.8,
      })
      santaMarkerRef.current?.openPopup()
    }
  }

  return (
    <section id="roteiro" className="relative bg-white py-16 sm:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#04379E] sm:text-4xl">
              Roteiro e mapa por cidade
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#475569]">
              Selecione a cidade para visualizar o percurso iluminado e clique em qualquer parada para aproximar no mapa.
            </p>
          </div>

          {/* City selector tabs */}
          <div
            role="tablist"
            aria-label="Cidades da Carreata de Natal Netgo"
            className="grid grid-cols-1 gap-2 rounded-2xl border border-slate-200 bg-[#F4F7FC] p-1.5 sm:grid-cols-3"
          >
            {SITE_CONFIG.cities.map((city) => {
              const isSelected = city.id === activeCity.id
              const isCityLive = hasLiveSignal && live.cityId === city.id
              return (
                <button
                  key={city.id}
                  role="tab"
                  type="button"
                  aria-selected={isSelected}
                  onClick={() => onSelectCity(city.id)}
                  className={`rounded-xl px-4 py-2.5 text-left transition-colors ${
                    isSelected
                      ? 'bg-[#04379E] text-white shadow-sm'
                      : 'text-[#0B1B3B] hover:bg-white hover:text-[#04379E]'
                  }`}
                >
                  <span className="flex items-center justify-between gap-2 text-sm font-semibold">
                    <span>{city.shortName}</span>
                    {isCityLive && (
                      <span
                        className="inline-block h-2 w-2 rounded-full bg-[#FF5E10]"
                        title="Ao vivo agora"
                      />
                    )}
                  </span>
                  <span
                    className={`block text-xs font-semibold ${
                      isSelected ? 'text-[#FFB38A]' : 'text-[#FF5E10]'
                    }`}
                  >
                    {city.shortDate}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Live Status Bar when vehicle GPS transmission is active */}
        {hasLiveSignal && (
          <div
            role="status"
            aria-live="polite"
            className="mt-6 rounded-2xl border border-[#FF5E10]/40 bg-[#04379E] px-5 py-4 text-white shadow-[0_14px_34px_rgba(4,55,158,0.22)]"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5 sm:items-center">
                <span className="relative mt-1 flex h-3.5 w-3.5 shrink-0 sm:mt-0">
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF5E10] opacity-80" />
                  <span className="relative inline-flex h-3.5 w-3.5 rounded-full border border-white bg-[#FF5E10]" />
                </span>

                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="rounded-full bg-[#FF5E10] px-2.5 py-0.5 text-xs font-semibold text-white">
                      Ao vivo em {liveCityName}
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {LIVE_STATUS_LABELS[live.status]}
                    </span>
                    <span className="text-xs text-[#DBE6FF]">
                      {isStale
                        ? 'Sinal aguardando nova atualização'
                        : `Atualizado ${formatSecondsAgo(secondsSinceUpdate)}`}
                    </span>
                  </div>

                  {live.note && (
                    <p className="mt-1 text-sm text-[#E6EEFF]">{live.note}</p>
                  )}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {distanceToSantaMeters !== null && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold ${
                      isSantaNearby
                        ? 'bg-[#FF5E10] text-white shadow-sm'
                        : 'bg-[#031E5C]/80 text-[#FFB38A]'
                    }`}
                  >
                    <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                    {isSantaNearby
                      ? `Chegando perto! A ${formatDistance(distanceToSantaMeters)} de você!`
                      : `A ${formatDistance(distanceToSantaMeters)} de você`}
                  </span>
                )}

                {live.viewers > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#031E5C]/70 px-3 py-1.5 text-xs font-medium text-white">
                    <Users className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
                    {live.viewers} acompanhando
                  </span>
                )}

                {selectedCityId !== live.cityId && (
                  <button
                    type="button"
                    onClick={() => onSelectCity(live.cityId)}
                    className="inline-flex items-center gap-2 rounded-xl bg-[#FF5E10] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#E54E05]"
                  >
                    <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                    Ir para {liveCityName}
                  </button>
                )}
              </div>
            </div>

            {routeProgress?.isOnRoute && (
              <div className="mt-3.5 border-t border-white/15 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#DBE6FF]">
                  <span>
                    {routeProgress.nextStopName ? (
                      <>
                        Próxima parada:{' '}
                        <strong className="text-white">
                          {routeProgress.nextStopName}
                        </strong>
                      </>
                    ) : (
                      'Reta final do percurso'
                    )}
                  </span>
                  <span className="font-semibold text-[#FFB38A]">
                    {routeProgress.progressPercent}% do trajeto
                  </span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#031E5C]">
                  <div
                    className="h-full rounded-full bg-[#FF5E10] transition-all duration-500"
                    style={{ width: `${routeProgress.progressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {/* Viewer Waiting Location Opt-in & WhatsApp Share Bar */}
        <div className="mt-6 flex flex-col justify-between gap-3 rounded-2xl border border-[#04379E]/15 bg-[#F4F7FC] px-5 py-3.5 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3 sm:items-center">
            <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#04379E]/10 text-[#04379E] sm:mt-0">
              <MapPin className="h-4 w-4 text-[#FF5E10]" aria-hidden="true" />
            </span>
            <p className="text-xs leading-relaxed text-[#0B1B3B] sm:text-sm">
              {locationStatus === 'shared'
                ? 'Localização confirmada! Você aparece no mapa (ponto azul) e ajudou a marcar onde tem famílias esperando.'
                : locationStatus === 'denied'
                  ? 'Localização bloqueada no navegador. Libere o GPS se quiser ajudar a equipe a saber onde há famílias esperando.'
                  : 'Está esperando a carreata? Compartilhe sua localização para vermos onde tem mais famílias aguardando.'}
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {live.viewers > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-[#04379E]">
                <Users className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
                {live.viewers} online
              </span>
            )}
            {locationStatus !== 'shared' && locationStatus !== 'unsupported' && (
              <button
                type="button"
                onClick={onRequestViewerLocation}
                disabled={locationStatus === 'requesting'}
                className="inline-flex items-center gap-1.5 rounded-xl bg-[#04379E] px-3.5 py-2 text-xs font-semibold text-white transition-colors hover:bg-[#031E5C] disabled:opacity-60"
              >
                <MapPin className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
                {locationStatus === 'requesting'
                  ? 'Localizando...'
                  : 'Ativar minha localização'}
              </button>
            )}
            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 py-2 text-xs font-semibold text-[#04379E] transition-colors hover:border-[#FF5E10] hover:text-[#FF5E10]"
            >
              <Share2 className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
              Avisar no WhatsApp
            </a>
          </div>
        </div>

        {/* Selected night schedule summary bar */}
        <div className="mt-4 flex flex-col justify-between gap-4 rounded-2xl border border-slate-200 bg-[#F4F7FC] px-5 py-4 sm:flex-row sm:items-center">
          <div>
            <h3 className="font-display text-xl font-semibold text-[#04379E]">
              {activeCity.cityName}
            </h3>
            <p className="mt-0.5 text-sm text-[#475569]">{activeCity.summary}</p>
          </div>

          <div className="flex flex-wrap items-center gap-3 text-sm font-medium text-[#0B1B3B]">
            <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-xs">
              <Calendar className="h-4 w-4 text-[#FF5E10]" aria-hidden="true" />
              {activeCity.dateLabel}
            </span>
            <span className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-1.5 shadow-xs">
              <Clock className="h-4 w-4 text-[#04379E]" aria-hidden="true" />
              {activeCity.timeWindow}
            </span>
          </div>
        </div>

        {/* Split layout: Map first on mobile, side-by-side on desktop */}
        <div className="mt-6 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Interactive Map */}
          <div className="order-1 lg:order-2 lg:col-span-7">
            <div className="relative overflow-hidden rounded-2xl border-2 border-[#04379E]/20 bg-[#031E5C] shadow-[0_24px_50px_rgba(4,55,158,0.18)]">
              <div
                ref={mapContainerRef}
                className="h-[380px] w-full sm:h-[440px] lg:h-[520px]"
                aria-label={`Mapa interativo do roteiro da carreata em ${activeCity.cityName}`}
              />

              <div className="pointer-events-none absolute left-14 right-3 top-3 z-[400] flex flex-wrap items-center justify-end gap-2">
                {isSantaInSelectedCity && (
                  <button
                    type="button"
                    aria-pressed={followSanta}
                    onClick={handleToggleFollowSanta}
                    className={`pointer-events-auto inline-flex items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-semibold shadow-lg backdrop-blur-sm transition-colors ${
                      followSanta
                        ? 'border-white bg-[#FF5E10] text-white'
                        : 'border-slate-200 bg-white/95 text-[#04379E] hover:border-[#FF5E10] hover:text-[#FF5E10]'
                    }`}
                  >
                    <Radio className="h-3.5 w-3.5" aria-hidden="true" />
                    {followSanta ? 'Seguindo Papai Noel' : 'Seguir Papai Noel'}
                  </button>
                )}

                <button
                  type="button"
                  onClick={handleFitRoute}
                  className="pointer-events-auto inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white/95 px-3.5 py-2 text-xs font-semibold text-[#04379E] shadow-lg backdrop-blur-sm transition-colors hover:border-[#FF5E10] hover:text-[#FF5E10]"
                >
                  <LocateFixed className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
                  Ver rota completa
                </button>
              </div>
            </div>

            <div className="mt-3 flex flex-col justify-between gap-3 px-1 text-xs text-[#475569] sm:flex-row sm:items-center">
              <div className="flex flex-wrap items-center gap-4">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-[#04379E] ring-1 ring-[#04379E]/40" />
                  Saída e passagem
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full border-2 border-[#F5C451] bg-[#04379E]" />
                  Parada para fotos
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-1 w-4 rounded-full bg-[#FF5E10]" />
                  Trajeto iluminado
                </span>
                {activeCity.mutedPath && activeCity.mutedPath.length > 1 && (
                  <span className="inline-flex items-center gap-1.5">
                    <span className="w-4 border-t-2 border-dashed border-slate-400" />
                    Deslocamento (luzes apagadas)
                  </span>
                )}
                {isSantaInSelectedCity && (
                  <span className="inline-flex items-center gap-1.5 font-semibold text-[#04379E]">
                    <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-[#FF5E10] ring-1 ring-[#FF5E10]/50" />
                    Papai Noel ao vivo
                  </span>
                )}
                {viewerLocation && (
                  <span className="inline-flex items-center gap-1.5 font-medium text-[#0B1B3B]">
                    <span className="h-2.5 w-2.5 rounded-full border-2 border-white bg-[#38BDF8] ring-1 ring-[#38BDF8]/60" />
                    Você está aqui
                  </span>
                )}
              </div>
              <p className="text-[#475569]">{SITE_CONFIG.routeDisclaimer}</p>
            </div>
          </div>

          {/* Synchronized Numbered Stops Timeline */}
          <div className="order-2 lg:order-1 lg:col-span-5">
            <div className="rounded-2xl border border-slate-200 bg-[#F4F7FC] p-4 sm:p-5">
              <div className="mb-4 flex items-center justify-between border-b border-slate-200 pb-3">
                <span className="text-sm font-semibold text-[#04379E]">
                  Paradas previstas
                </span>
                <span className="text-xs font-medium text-[#475569]">
                  {activeCity.stops.length} pontos no trajeto
                </span>
              </div>

              <ol className="relative space-y-3">
                {activeCity.stops.map((stop, index) => {
                  const isActive = stop.id === activeStopId
                  const isPhoto = stop.kind === 'Parada para fotos'
                  const isLast = index === activeCity.stops.length - 1
                  const progressState = routeProgress?.isOnRoute
                    ? routeProgress.stopStatuses[stop.id]
                    : undefined

                  return (
                    <li key={stop.id} className="relative">
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="absolute left-[18px] top-10 -bottom-3 w-px bg-slate-300"
                        />
                      )}

                      <button
                        type="button"
                        onClick={() => handleSelectStop(stop)}
                        className={`relative flex w-full items-start gap-3.5 rounded-xl border p-3.5 text-left transition-colors ${
                          progressState === 'next'
                            ? 'border-[#FF5E10] bg-white shadow-sm'
                            : isActive
                              ? 'border-[#04379E] bg-white shadow-sm'
                              : progressState === 'passed'
                                ? 'border-slate-200 bg-white/60 opacity-80 hover:opacity-100'
                                : 'border-slate-200 bg-white/80 hover:border-[#04379E]/45 hover:bg-white'
                        }`}
                      >
                        <span
                          className={`relative z-10 mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-full border-2 text-sm font-bold text-white ${
                            progressState === 'passed'
                              ? 'border-slate-300 bg-slate-400'
                              : isActive || progressState === 'next'
                                ? 'border-[#FF5E10] bg-[#FF5E10]'
                                : isPhoto
                                  ? 'border-[#FF5E10] bg-[#04379E]'
                                  : 'border-white bg-[#04379E]'
                          }`}
                        >
                          {progressState === 'passed' ? (
                            <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                          ) : (
                            stop.order
                          )}
                        </span>

                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span
                              className={`inline-flex items-center gap-1 text-xs font-semibold ${
                                isPhoto ? 'text-[#FF5E10]' : 'text-[#04379E]'
                              }`}
                            >
                              {isPhoto ? (
                                <Camera className="h-3.5 w-3.5" aria-hidden="true" />
                              ) : (
                                <Navigation className="h-3 w-3" aria-hidden="true" />
                              )}
                              {stop.kind}
                            </span>

                            <div className="flex items-center gap-1.5">
                              {progressState === 'next' && (
                                <span className="rounded-full bg-[#FF5E10] px-2 py-0.5 text-[11px] font-semibold text-white">
                                  Próxima parada
                                </span>
                              )}
                              {progressState === 'passed' && (
                                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
                                  Passou
                                </span>
                              )}
                              <span className="rounded-md bg-[#F4F7FC] px-2 py-0.5 text-xs font-semibold text-[#04379E]">
                                {stop.time}
                              </span>
                            </div>
                          </div>

                          <p className="mt-1 text-base font-semibold text-[#0B1B3B]">
                            {stop.name}
                          </p>
                          <p className="text-xs font-medium text-[#475569]">
                            {stop.neighborhood}
                          </p>
                          <p className="mt-1.5 text-sm leading-relaxed text-[#475569]">
                            {stop.description}
                          </p>
                        </div>
                      </button>
                    </li>
                  )
                })}
              </ol>
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
