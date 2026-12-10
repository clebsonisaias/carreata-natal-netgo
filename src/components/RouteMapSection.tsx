import L from 'leaflet'
import { BellRing, CheckCircle2, LocateFixed, Maximize2, MessageCircle, Radio, Users } from 'lucide-react'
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

// Cor e rótulo de cada parada (mesma legenda no mapa e na lista)
function getStopMeta(stop: RouteStop, isLast: boolean) {
  if (stop.kind === 'Saída') {
    return { variant: 'start', label: 'Saída', color: '#66C11E', tagBg: '#E2F4D2', tagFg: '#2F6A0A' }
  }
  if (isLast) {
    return {
      variant: 'end',
      label: stop.kind === 'Parada para fotos' ? 'Chegada · fotos' : 'Chegada',
      color: '#F7A21B',
      tagBg: '#FDE3C2',
      tagFg: '#8A3D00',
    }
  }
  if (stop.kind === 'Parada para fotos') {
    return { variant: 'photo', label: 'Parada para fotos', color: '#F07A10', tagBg: '#FDDCC4', tagFg: '#8A3307' }
  }
  return { variant: 'pass', label: 'Passagem', color: '#C9D2EE', tagBg: '#E4E8F5', tagFg: '#2B3B6E' }
}

function createPinIcon(stop: RouteStop, isActive: boolean, isLast: boolean): L.DivIcon {
  const classes = [
    'carreata-pin',
    `carreata-pin--${getStopMeta(stop, isLast).variant}`,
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
  // Maior avanço já visto por cidade: o progresso ao vivo não volta atrás
  const progressFloorRef = useRef<Partial<Record<CityId, number>>>({})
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
      // oxlint-disable-next-line react/refs -- piso só como dica; o efeito abaixo atualiza a cada leitura do GPS
      progressFloorRef.current[activeCity.id] ?? 0,
    )
  }, [isSantaInSelectedCity, live.lat, live.lng, activeCity.id, activeCity.routePath, activeCity.stops])

  useEffect(() => {
    // Carreata parou ou encerrou: a próxima volta na cidade começa do zero
    if (!isSantaInSelectedCity) delete progressFloorRef.current[activeCity.id]
    else if (routeProgress?.isOnRoute) progressFloorRef.current[activeCity.id] = routeProgress.alongMeters
  }, [routeProgress, isSantaInSelectedCity, activeCity.id])

  const whatsappShareUrl = useMemo(() => {
    const text = isSantaInSelectedCity
      ? `A Carreata de Natal Netgo está ao vivo em ${activeCity.cityName}! Veja o Papai Noel no mapa: https://natal.netgo.net.br`
      : `Confira o roteiro da Carreata de Natal Netgo em ${activeCity.cityName} (${activeCity.shortDate}): https://natal.netgo.net.br`
    return `https://wa.me/?text=${encodeURIComponent(text)}`
  }, [isSantaInSelectedCity, activeCity.cityName, activeCity.shortDate])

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
      color: '#F7A21B',
      weight: 10,
      opacity: 0.25,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer)

    const mainLine = L.polyline(activeCity.routePath, {
      color: '#F7A21B',
      weight: 4,
      opacity: 0.95,
      lineCap: 'round',
      lineJoin: 'round',
    }).addTo(routeLayer)

    // Tracejado claro andando no sentido do trajeto (.rota em index.css)
    L.polyline(activeCity.routePath, {
      color: '#FFF4D6',
      weight: 2,
      opacity: 0.9,
      dashArray: '2 10',
      lineCap: 'round',
      className: 'rota',
      interactive: false,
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
    const lastId = activeCity.stops[activeCity.stops.length - 1]?.id

    activeCity.stops.forEach((stop) => {
      const marker = L.marker(stop.coords, {
        icon: createPinIcon(stop, stop.id === initialStopId, stop.id === lastId),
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
    const lastId = activeCity.stops[activeCity.stops.length - 1]?.id
    activeCity.stops.forEach((stop) => {
      const marker = markersRef.current.get(stop.id)
      if (marker) {
        marker.setIcon(createPinIcon(stop, stop.id === activeStopId, stop.id === lastId))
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
    mapContainerRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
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

  const lastStopId = activeCity.stops[activeCity.stops.length - 1]?.id
  const firstStop = activeCity.stops[0]
  const lastStop = activeCity.stops[activeCity.stops.length - 1]
  const hasMutedPath = Boolean(activeCity.mutedPath && activeCity.mutedPath.length > 1)

  return (
    <section id="roteiro" className="scroll-mt-16 bg-[#F3F5F9] text-[#0B2257]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 sm:gap-9 sm:px-6 sm:py-[88px]">
        <div className="flex flex-wrap items-end justify-between gap-6">
          <div className="flex max-w-[560px] flex-col gap-2 sm:gap-3">
            <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#B5480A] sm:text-[13px]">
              Roteiro e mapa
            </span>
            <h2 className="text-[32px] font-semibold leading-[1.06] tracking-[-0.01em] text-balance sm:text-5xl">
              Escolha sua noite e veja onde o Noel vai passar
            </h2>
          </div>

          {/* Seletor de cidade: aparece uma vez só na página */}
          <div
            role="tablist"
            aria-label="Cidade"
            className="grid w-full grid-cols-3 gap-1 rounded-2xl bg-[#E1E6F0] p-1 sm:flex sm:w-auto sm:gap-1.5 sm:rounded-[18px] sm:p-1.5"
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
                  className={`min-h-14 rounded-xl px-2 py-1.5 text-center transition-colors sm:rounded-[13px] sm:px-5 sm:py-2 sm:text-left ${
                    isSelected
                      ? 'bg-[#1D4FA8] text-white'
                      : 'text-[#0B2257] hover:bg-white/70'
                  }`}
                >
                  <span className="flex items-center justify-center gap-2 text-sm font-extrabold sm:justify-start sm:text-base">
                    {city.shortName}
                    {isCityLive && (
                      <span className="ao-vivo h-2 w-2 rounded-full bg-[#66C11E]" title="Ao vivo agora" />
                    )}
                  </span>
                  <span
                    className={`block text-[11px] sm:text-[13px] ${
                      isSelected ? 'font-bold text-[#FBC77A]' : 'text-[#5A6585]'
                    }`}
                  >
                    {city.shortDate}
                  </span>
                </button>
              )
            })}
          </div>
        </div>

        {/* Barra ao vivo: só aparece com o GPS do veículo transmitindo */}
        {hasLiveSignal && (
          <div
            role="status"
            aria-live="polite"
            className="rounded-[20px] border border-[#2A4A8F] bg-[#12306F] px-5 py-4 text-white"
          >
            <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
              <div className="flex items-start gap-3.5 sm:items-center">
                <span className="ao-vivo mt-1 h-3 w-3 shrink-0 rounded-full bg-[#66C11E] sm:mt-0" />
                <div>
                  <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#66C11E]">
                      Ao vivo em {liveCityName}
                    </span>
                    <span className="text-sm font-semibold text-white">
                      {LIVE_STATUS_LABELS[live.status]}
                    </span>
                    <span className="text-xs text-[#B8C3E6]">
                      {isStale
                        ? 'Sinal aguardando nova atualização'
                        : `Atualizado ${formatSecondsAgo(secondsSinceUpdate)}`}
                    </span>
                  </div>
                  {live.note && <p className="mt-1 text-sm text-[#DCE3F7]">{live.note}</p>}
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2.5">
                {distanceToSantaMeters !== null && (
                  <span
                    className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-xs font-bold ${
                      isSantaNearby ? 'bg-[#F07A10] text-[#081A47]' : 'bg-white/10 text-[#F7A21B]'
                    }`}
                  >
                    <BellRing className="h-3.5 w-3.5" aria-hidden="true" />
                    {isSantaNearby
                      ? `Chegando perto! A ${formatDistance(distanceToSantaMeters)} de você!`
                      : `A ${formatDistance(distanceToSantaMeters)} de você`}
                  </span>
                )}
                {live.viewers > 0 && (
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5 text-xs font-medium text-white">
                    <Users className="h-3.5 w-3.5 text-[#F7A21B]" aria-hidden="true" />
                    {live.viewers} acompanhando
                  </span>
                )}
                {selectedCityId !== live.cityId && (
                  <button
                    type="button"
                    onClick={() => onSelectCity(live.cityId)}
                    className="inline-flex min-h-11 items-center gap-2 rounded-full bg-[#F07A10] px-4 text-sm font-extrabold text-[#081A47] transition-colors hover:bg-[#F7A21B]"
                  >
                    <Radio className="h-4 w-4" aria-hidden="true" />
                    Ir para {liveCityName}
                  </button>
                )}
              </div>
            </div>

            {routeProgress?.isOnRoute && (
              <div className="mt-3.5 border-t border-white/10 pt-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#B8C3E6]">
                  <span>
                    {routeProgress.nextStopName ? (
                      <>
                        Próxima parada: <strong className="text-white">{routeProgress.nextStopName}</strong>
                      </>
                    ) : (
                      'Reta final do percurso'
                    )}
                  </span>
                  <span className="font-bold text-[#F7A21B]">{routeProgress.progressPercent}% do trajeto</span>
                </div>
                <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-[#081A47]">
                  <div
                    className="h-full rounded-full bg-[#F7A21B] transition-[width] duration-500"
                    style={{ width: `${routeProgress.progressPercent}%` }}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        <div className="flex flex-wrap items-start gap-6">
          {/* Mapa */}
          <div className="flex min-w-0 flex-[1.25_1_480px] flex-col overflow-hidden rounded-[20px] bg-[#0B2257] text-[#F4F1E8] sm:rounded-3xl">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-white/[0.08] px-4 py-3.5 sm:px-6 sm:py-5">
              <div className="min-w-0">
                <h3 className="font-sans text-base font-extrabold sm:text-lg">
                  Trajeto em {activeCity.cityName}
                  {activeCity.distanceLabel ? ` · ${activeCity.distanceLabel}` : ''}
                </h3>
                {firstStop && lastStop && (
                  <p className="text-[13px] text-[#B8C3E6] sm:text-sm">
                    {firstStop.neighborhood} → {lastStop.name.replace(/^Chegada — /, '')}
                  </p>
                )}
              </div>

              {/* Aviso de GPS do público: virou um botão discreto */}
              {locationStatus === 'shared' ? (
                <span className="inline-flex min-h-11 items-center gap-2 text-sm font-semibold text-[#66C11E]">
                  <CheckCircle2 className="h-[18px] w-[18px]" aria-hidden="true" />
                  Você aparece no mapa
                </span>
              ) : locationStatus !== 'unsupported' ? (
                <button
                  type="button"
                  onClick={onRequestViewerLocation}
                  disabled={locationStatus === 'requesting'}
                  title={
                    locationStatus === 'denied'
                      ? 'Localização bloqueada no navegador. Libere o GPS para aparecer no mapa.'
                      : 'Compartilhe sua localização para a equipe saber onde há famílias esperando.'
                  }
                  className="inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full border-[1.5px] border-[#3B4F8F] px-4 text-sm font-bold text-white transition-colors hover:border-[#F7A21B] disabled:opacity-60 sm:w-auto"
                >
                  <LocateFixed className="h-[18px] w-[18px]" aria-hidden="true" />
                  {locationStatus === 'requesting'
                    ? 'Localizando…'
                    : locationStatus === 'denied'
                      ? 'Liberar meu GPS'
                      : 'Estou esperando aqui'}
                </button>
              ) : null}
              {locationStatus !== 'shared' && locationStatus !== 'unsupported' && (
                <p className="w-full text-xs text-[#B8C3E6] sm:text-right">
                  Ao ativar, sua localização aparece no mapa e é enviada à equipe da carreata.
                </p>
              )}
            </div>

            <div className="relative isolate">
              <div
                ref={mapContainerRef}
                className="h-[320px] w-full sm:h-[440px] lg:h-[520px]"
                aria-label={`Mapa interativo do roteiro da carreata em ${activeCity.cityName}`}
              />

              <div className="pointer-events-none absolute left-14 right-3 top-3 z-[400] flex flex-wrap items-center justify-end gap-2">
                {isSantaInSelectedCity && (
                  <button
                    type="button"
                    aria-pressed={followSanta}
                    onClick={handleToggleFollowSanta}
                    className={`pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full px-4 text-[13px] font-bold transition-colors ${
                      followSanta
                        ? 'bg-[#F07A10] text-[#081A47]'
                        : 'bg-[#081A47]/90 text-white hover:text-[#F7A21B]'
                    }`}
                  >
                    <Radio className="h-4 w-4" aria-hidden="true" />
                    {followSanta ? 'Seguindo o Noel' : 'Seguir o Noel'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleFitRoute}
                  className="pointer-events-auto inline-flex min-h-11 items-center gap-2 rounded-full bg-[#081A47]/90 px-4 text-[13px] font-bold text-white transition-colors hover:text-[#F7A21B]"
                >
                  <Maximize2 className="h-4 w-4" aria-hidden="true" />
                  Rota completa
                </button>
              </div>

              <ul className="z-[400] flex flex-wrap gap-x-4 gap-y-2 px-4 pt-3.5 text-[13px] text-[#DCE3F7] sm:pointer-events-none sm:absolute sm:bottom-3 sm:left-3 sm:rounded-xl sm:bg-[#081A47]/[0.88] sm:px-3.5 sm:py-2.5">
                <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#66C11E]" />Saída</li>
                <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#F07A10]" />Parada para fotos</li>
                <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#C9D2EE]" />Passagem</li>
                <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#F7A21B]" />Chegada</li>
                {hasMutedPath && (
                  <li className="inline-flex items-center gap-1.5"><span className="w-4 border-t-2 border-dashed border-slate-400" />Luzes apagadas</li>
                )}
                {isSantaInSelectedCity && (
                  <li className="inline-flex items-center gap-1.5 font-bold text-white"><span className="h-2.5 w-2.5 rounded-full bg-[#FF5E10] ring-2 ring-white" />Noel ao vivo</li>
                )}
                {viewerLocation && (
                  <li className="inline-flex items-center gap-1.5"><span className="h-2.5 w-2.5 rounded-full bg-[#38BDF8] ring-2 ring-white" />Você</li>
                )}
              </ul>
            </div>

            <p className="px-4 py-3.5 text-[13px] text-[#B8C3E6] sm:px-6">
              {SITE_CONFIG.routeDisclaimer}
            </p>
          </div>

          {/* Paradas: linha de luzes com as paradas para fotos em destaque */}
          <div className="flex min-w-0 flex-[1_1_380px] flex-col gap-4">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="font-sans text-lg font-extrabold sm:text-xl">Paradas previstas</h3>
              <span className="text-[13px] text-[#5A6585] sm:text-sm">{activeCity.timeWindow}</span>
            </div>

            <ol className="flex flex-col">
              {activeCity.stops.map((stop, index) => {
                const meta = getStopMeta(stop, stop.id === lastStopId)
                const isActive = stop.id === activeStopId
                const isLast = index === activeCity.stops.length - 1
                const progressState = routeProgress?.isOnRoute
                  ? routeProgress.stopStatuses[stop.id]
                  : undefined
                const isPassed = progressState === 'passed'

                return (
                  <li key={stop.id} className="flex gap-3.5 sm:gap-4">
                    <div className="flex w-9 flex-none flex-col items-center sm:w-10">
                      <span
                        className="flex h-9 w-9 flex-none items-center justify-center rounded-full text-sm font-extrabold text-[#081A47]"
                        style={{
                          background: isPassed ? '#C9D2EE' : meta.color,
                          boxShadow: `0 0 0 5px ${isPassed ? '#C9D2EE' : meta.color}33`,
                        }}
                      >
                        {isPassed ? <CheckCircle2 className="h-4 w-4" aria-hidden="true" /> : stop.order}
                      </span>
                      {!isLast && (
                        <span
                          aria-hidden="true"
                          className="min-h-4 w-0.5 flex-1 bg-[repeating-linear-gradient(#B4BFD6_0_4px,transparent_4px_9px)]"
                        />
                      )}
                    </div>

                    <button
                      type="button"
                      onClick={() => handleSelectStop(stop)}
                      aria-current={isActive ? 'step' : undefined}
                      className={`mb-2.5 min-w-0 flex-1 rounded-xl px-3 py-1.5 text-left transition-colors -mt-1 ${
                        progressState === 'next'
                          ? 'bg-white ring-2 ring-[#F07A10]'
                          : isActive
                            ? 'bg-white ring-1 ring-[#1D4FA8]/40'
                            : 'hover:bg-white/70'
                      } ${isPassed ? 'opacity-70' : ''}`}
                    >
                      <span className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5">
                        <span className="text-sm font-extrabold">{stop.time}</span>
                        <span
                          className="rounded-full px-2.5 py-0.5 text-xs font-bold"
                          style={{ background: meta.tagBg, color: meta.tagFg }}
                        >
                          {meta.label}
                        </span>
                        {progressState === 'next' && (
                          <span className="rounded-full bg-[#F07A10] px-2.5 py-0.5 text-xs font-bold text-[#081A47]">
                            Próxima parada
                          </span>
                        )}
                        {isPassed && (
                          <span className="rounded-full bg-[#E4E8F5] px-2.5 py-0.5 text-xs font-bold text-[#2B3B6E]">
                            Já passou
                          </span>
                        )}
                      </span>
                      <span className="mt-0.5 block text-base font-bold leading-snug">{stop.name}</span>
                      <span className="block text-sm text-[#5A6585]">{stop.neighborhood}</span>
                    </button>
                  </li>
                )
              })}
            </ol>

            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-11 items-center gap-2 self-start rounded-full border-[1.5px] border-[#B4BFD6] px-4 text-sm font-bold text-[#0B2257] transition-colors hover:border-[#1D4FA8] hover:text-[#1D4FA8]"
            >
              <MessageCircle className="h-4 w-4" aria-hidden="true" />
              Avisar vizinhos sobre {activeCity.shortName}
            </a>
          </div>
        </div>
      </div>
    </section>
  )
}
