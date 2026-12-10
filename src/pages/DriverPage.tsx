import {
  ArrowLeft,
  Check,
  ChevronDown,
  Copy,
  Eye,
  ExternalLink,
  KeyRound,
  LogOut,
  MapPin,
  Navigation,
  Play,
  Radio,
  Smartphone,
  Square,
  Users,
} from 'lucide-react'
import { type FormEvent, useCallback, useEffect, useRef, useState } from 'react'
import { NetgoMark } from '../components/Navbar'
import { type CityId, getDefaultCityId, SITE_CONFIG } from '../data/carreata'
import { useLiveLocation } from '../hooks/useLiveLocation'
import {
  type DriverAudienceSummary,
  formatSecondsAgo,
  LIVE_STATUS_LABELS,
  type LiveStatus,
} from '../types/live'

const PIN_STORAGE_KEY = 'netgo_driver_pin'

function interpolateRoute(
  routePath: [number, number][],
  stepsPerSegment = 6,
): [number, number][] {
  if (routePath.length <= 1) {
    return routePath
  }
  const points: [number, number][] = []
  for (let i = 0; i < routePath.length - 1; i++) {
    const [lat1, lng1] = routePath[i]
    const [lat2, lng2] = routePath[i + 1]
    for (let s = 0; s < stepsPerSegment; s++) {
      const t = s / stepsPerSegment
      points.push([lat1 + (lat2 - lat1) * t, lng1 + (lng2 - lng1) * t])
    }
  }
  points.push(routePath[routePath.length - 1])
  return points
}

export function DriverPage() {
  const { live, secondsSinceUpdate } = useLiveLocation()

  const [pinInput, setPinInput] = useState('')
  const [verifiedPin, setVerifiedPin] = useState<string>(() => {
    try {
      return sessionStorage.getItem(PIN_STORAGE_KEY) || ''
    } catch {
      return ''
    }
  })
  const [authError, setAuthError] = useState('')
  const [verifying, setVerifying] = useState(false)

  const [cityId, setCityId] = useState<CityId>(() => getDefaultCityId())
  const [status, setStatus] = useState<Exclude<LiveStatus, 'encerrada'>>(
    'em_andamento',
  )
  const [note, setNote] = useState('')

  const [gpsActive, setGpsActive] = useState(false)
  const [simActive, setSimActive] = useState(false)
  const [wakeLockActive, setWakeLockActive] = useState(false)
  const [txError, setTxError] = useState('')
  const [txMessage, setTxMessage] = useState('')
  const [lastCoords, setLastCoords] = useState<{
    lat: number
    lng: number
    accuracy: number | null
  } | null>(null)
  const [backgroundOpen, setBackgroundOpen] = useState(false)
  const [copiedKey, setCopiedKey] = useState<string | null>(null)
  const [audience, setAudience] = useState<DriverAudienceSummary | null>(null)

  const watchIdRef = useRef<number | null>(null)
  const simTimerRef = useRef<number | null>(null)
  const wakeLockRef = useRef<WakeLockSentinel | null>(null)
  const lastPostAtRef = useRef<number>(0)
  const latestCoordsRef = useRef<{
    lat: number
    lng: number
    speed: number | null
    heading: number | null
    accuracy: number | null
  } | null>(null)

  const stateRef = useRef({ verifiedPin, cityId, status, note })
  stateRef.current = { verifiedPin, cityId, status, note }

  // Verify saved PIN silently on load
  useEffect(() => {
    if (!verifiedPin) {
      return
    }
    fetch('/api/driver/verify', {
      method: 'POST',
      headers: { 'x-driver-pin': verifiedPin },
    })
      .then((res) => {
        if (!res.ok) {
          setVerifiedPin('')
          sessionStorage.removeItem(PIN_STORAGE_KEY)
        }
      })
      .catch(() => {
        // Keep session when offline briefly
      })
  }, [verifiedPin])

  // Poll audience counters and waiting hotspots every 10s while unlocked
  useEffect(() => {
    if (!verifiedPin) {
      setAudience(null)
      return
    }
    let mounted = true
    const fetchAudience = () => {
      fetch('/api/driver/audience', {
        headers: { 'x-driver-pin': verifiedPin },
      })
        .then((res) => (res.ok ? res.json() : null))
        .then((data: DriverAudienceSummary | null) => {
          if (mounted && data) {
            setAudience(data)
          }
        })
        .catch(() => {})
    }
    fetchAudience()
    const timer = window.setInterval(fetchAudience, 10000)
    return () => {
      mounted = false
      window.clearInterval(timer)
    }
  }, [verifiedPin])

  const releaseWakeLock = useCallback(async () => {
    try {
      await wakeLockRef.current?.release()
    } catch {
      // Ignore release errors
    } finally {
      wakeLockRef.current = null
      setWakeLockActive(false)
    }
  }, [])

  const requestWakeLock = useCallback(async () => {
    if (!('wakeLock' in navigator)) {
      return
    }
    try {
      wakeLockRef.current = await navigator.wakeLock.request('screen')
      setWakeLockActive(true)
    } catch {
      setWakeLockActive(false)
    }
  }, [])

  // Re-acquire Wake Lock when returning to foreground while transmitting
  useEffect(() => {
    if (!gpsActive && !simActive) {
      return
    }
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        void requestWakeLock()
      }
    }
    document.addEventListener('visibilitychange', handleVisibility)
    return () => {
      document.removeEventListener('visibilitychange', handleVisibility)
    }
  }, [gpsActive, simActive, requestWakeLock])

  // Cleanup geolocation / simulation timers on unmount
  useEffect(() => {
    return () => {
      if (watchIdRef.current !== null && 'geolocation' in navigator) {
        navigator.geolocation.clearWatch(watchIdRef.current)
      }
      if (simTimerRef.current !== null) {
        window.clearInterval(simTimerRef.current)
      }
      void releaseWakeLock()
    }
  }, [releaseWakeLock])

  const postLocation = useCallback(
    async (coords: {
      lat: number
      lng: number
      speed?: number | null
      heading?: number | null
      accuracy?: number | null
    }) => {
      const current = stateRef.current
      if (!current.verifiedPin) {
        return false
      }

      latestCoordsRef.current = {
        lat: coords.lat,
        lng: coords.lng,
        speed: coords.speed ?? null,
        heading: coords.heading ?? null,
        accuracy: coords.accuracy ?? null,
      }
      setLastCoords({
        lat: coords.lat,
        lng: coords.lng,
        accuracy: coords.accuracy ?? null,
      })

      try {
        const res = await fetch('/api/driver/location', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-driver-pin': current.verifiedPin,
          },
          body: JSON.stringify({
            lat: coords.lat,
            lng: coords.lng,
            speed: coords.speed ?? null,
            heading: coords.heading ?? null,
            accuracy: coords.accuracy ?? null,
            cityId: current.cityId,
            status: current.status,
            note: current.note,
          }),
        })

        if (res.status === 401) {
          setTxError('PIN expirado ou inválido. Faça login novamente.')
          return false
        }
        if (!res.ok) {
          setTxError('Falha ao enviar posição ao servidor.')
          return false
        }

        lastPostAtRef.current = Date.now()
        setTxError('')
        return true
      } catch {
        setTxError('Sem conexão com o servidor no momento.')
        return false
      }
    },
    [],
  )

  const handleUnlock = async (event: FormEvent) => {
    event.preventDefault()
    const candidate = pinInput.trim()
    if (!candidate) {
      setAuthError('Digite o PIN de motorista.')
      return
    }

    setVerifying(true)
    setAuthError('')
    try {
      const res = await fetch('/api/driver/verify', {
        method: 'POST',
        headers: { 'x-driver-pin': candidate },
      })
      if (!res.ok) {
        setAuthError('PIN inválido. Confira com a coordenação da carreata.')
        return
      }
      sessionStorage.setItem(PIN_STORAGE_KEY, candidate)
      setVerifiedPin(candidate)
      setPinInput('')
    } catch {
      setAuthError('Não foi possível conectar ao servidor.')
    } finally {
      setVerifying(false)
    }
  }

  const stopGpsWatchOnly = useCallback(() => {
    if (watchIdRef.current !== null && 'geolocation' in navigator) {
      navigator.geolocation.clearWatch(watchIdRef.current)
      watchIdRef.current = null
    }
    setGpsActive(false)
  }, [])

  const stopSimulationOnly = useCallback(() => {
    if (simTimerRef.current !== null) {
      window.clearInterval(simTimerRef.current)
      simTimerRef.current = null
    }
    setSimActive(false)
  }, [])

  const handleStopAll = useCallback(async () => {
    stopGpsWatchOnly()
    stopSimulationOnly()
    await releaseWakeLock()

    if (!stateRef.current.verifiedPin) {
      return
    }
    try {
      await fetch('/api/driver/stop', {
        method: 'POST',
        headers: { 'x-driver-pin': stateRef.current.verifiedPin },
      })
      setTxMessage('Transmissão encerrada no mapa público.')
    } catch {
      setTxError('Não foi possível avisar o encerramento ao servidor.')
    }
  }, [releaseWakeLock, stopGpsWatchOnly, stopSimulationOnly])

  const handleStartGps = async () => {
    setTxError('')
    setTxMessage('')

    if (!('geolocation' in navigator)) {
      setTxError('Este navegador não suporta geolocalização.')
      return
    }

    if (
      !window.isSecureContext &&
      window.location.hostname !== 'localhost' &&
      window.location.hostname !== '127.0.0.1'
    ) {
      setTxError(
        'O GPS do navegador exige HTTPS no celular. Use um endereço HTTPS ou o app Traccar/OwnTracks abaixo.',
      )
      return
    }

    stopSimulationOnly()
    await requestWakeLock()
    setGpsActive(true)
    setTxMessage('Aguardando sinal do GPS...')

    watchIdRef.current = navigator.geolocation.watchPosition(
      (position) => {
        const now = Date.now()
        const coords = {
          lat: position.coords.latitude,
          lng: position.coords.longitude,
          speed:
            position.coords.speed !== null
              ? Math.round(position.coords.speed * 3.6 * 10) / 10
              : null,
          heading: position.coords.heading,
          accuracy: position.coords.accuracy,
        }
        latestCoordsRef.current = coords

        if (now - lastPostAtRef.current >= 4000) {
          void postLocation(coords).then((ok) => {
            if (ok) {
              setTxMessage('Transmitindo GPS ao vivo.')
            }
          })
        }
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setTxError(
            'Permissão de localização negada. Libere o GPS para este site nas configurações do celular.',
          )
          stopGpsWatchOnly()
          void releaseWakeLock()
        } else if (err.code === err.POSITION_UNAVAILABLE) {
          setTxError('Sinal de GPS indisponível no momento. Tentando novamente...')
        } else {
          setTxError('Tempo esgotado ao buscar satélite. Mantenha o celular próximo ao para-brisa.')
        }
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 15000,
      },
    )
  }

  const handleStartSimulation = async () => {
    setTxError('')
    setTxMessage('')
    stopGpsWatchOnly()
    stopSimulationOnly()
    await requestWakeLock()

    const city =
      SITE_CONFIG.cities.find((c) => c.id === cityId) ?? SITE_CONFIG.cities[0]
    const points = interpolateRoute(city.routePath, 5)
    if (points.length === 0) {
      return
    }

    setSimActive(true)
    setTxMessage(`Simulando percurso em ${city.shortName}...`)

    let idx = 0
    const sendNextPoint = () => {
      const [lat, lng] = points[idx % points.length]
      void postLocation({
        lat,
        lng,
        speed: 24,
        accuracy: 8,
      })
      idx += 1
    }

    sendNextPoint()
    simTimerRef.current = window.setInterval(sendNextPoint, 2000)
  }

  const handlePushContextUpdate = async (
    nextCityId?: CityId,
    nextStatus?: Exclude<LiveStatus, 'encerrada'>,
  ) => {
    if (nextCityId) {
      setCityId(nextCityId)
      stateRef.current.cityId = nextCityId
    }
    if (nextStatus) {
      setStatus(nextStatus)
      stateRef.current.status = nextStatus
    }

    if ((gpsActive || simActive || live.active) && latestCoordsRef.current) {
      await postLocation(latestCoordsRef.current)
      setTxMessage('Status atualizado no mapa.')
    } else if (live.active && live.lat !== null && live.lng !== null) {
      await postLocation({
        lat: live.lat,
        lng: live.lng,
        speed: live.speed,
        heading: live.heading,
        accuracy: live.accuracy,
      })
      setTxMessage('Status atualizado no mapa.')
    }
  }

  const handleLogout = async () => {
    if (gpsActive || simActive) {
      await handleStopAll()
    }
    sessionStorage.removeItem(PIN_STORAGE_KEY)
    setVerifiedPin('')
  }

  const copyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value)
      setCopiedKey(key)
      window.setTimeout(() => setCopiedKey(null), 2000)
    } catch {
      // Ignore clipboard failure
    }
  }

  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://seu-dominio'
  const traccarUrl = `${origin}/api/ingest/traccar?pin=${encodeURIComponent(verifiedPin)}&city=${cityId}`
  const owntracksUrl = `${origin}/api/ingest/owntracks?pin=${encodeURIComponent(verifiedPin)}&city=${cityId}`
  const isTransmitting = gpsActive || simActive

  return (
    <div className="min-h-screen bg-[#F4F7FC] text-[#0B1B3B]">
      <header className="border-b border-slate-200 bg-white px-4 py-3.5 sm:px-6">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <NetgoMark />
          <div className="flex items-center gap-3">
            <a
              href="/"
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-[#F4F7FC] px-3 py-1.5 text-xs font-semibold text-[#04379E] hover:border-[#FF5E10] hover:text-[#FF5E10]"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Mapa público
            </a>
            {verifiedPin && (
              <button
                type="button"
                onClick={() => void handleLogout()}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-semibold text-[#475569] hover:text-[#04379E]"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                Sair
              </button>
            )}
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-2xl px-4 py-8 sm:px-6">
        {!verifiedPin ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="mb-4 inline-flex h-11 w-11 items-center justify-center rounded-xl bg-[#04379E]/10 text-[#04379E]">
              <KeyRound className="h-5 w-5" aria-hidden="true" />
            </div>

            <h1 className="font-display text-2xl font-semibold text-[#04379E] sm:text-3xl">
              Painel do veículo da carreata
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-[#475569]">
              Digite o PIN da equipe para liberar o envio da localização em tempo real para o mapa público.
            </p>

            <form onSubmit={handleUnlock} className="mt-6 space-y-4">
              <div>
                <label
                  htmlFor="driver-pin"
                  className="mb-1.5 block text-sm font-medium text-[#0B1B3B]"
                >
                  PIN de acesso
                </label>
                <input
                  id="driver-pin"
                  type="password"
                  autoComplete="current-password"
                  value={pinInput}
                  onChange={(e) => setPinInput(e.target.value)}
                  placeholder="Digite o PIN da carreata"
                  className="w-full rounded-xl border border-slate-300 bg-[#F4F7FC] px-4 py-3 text-base text-[#0B1B3B] placeholder:text-slate-400 focus:border-[#04379E] focus:bg-white focus:outline-none"
                />
              </div>

              {authError && (
                <p
                  role="alert"
                  className="rounded-xl border border-[#FF5E10]/40 bg-[#FF5E10]/10 px-3.5 py-2.5 text-sm font-medium text-[#B93800]"
                >
                  {authError}
                </p>
              )}

              <button
                type="submit"
                disabled={verifying}
                className="w-full rounded-xl bg-[#FF5E10] px-5 py-3.5 text-sm font-semibold text-white transition-colors hover:bg-[#E54E05] disabled:opacity-60"
              >
                {verifying ? 'Verificando...' : 'Entrar no painel'}
              </button>
            </form>
          </section>
        ) : (
          <div className="space-y-6">
            {/* Live Telemetry Banner */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <span
                    className={`h-3 w-3 rounded-full ${
                      isTransmitting || live.active
                        ? 'bg-[#FF5E10] ring-4 ring-[#FF5E10]/25'
                        : 'bg-slate-300'
                    }`}
                  />
                  <span className="text-sm font-semibold text-[#04379E]">
                    {gpsActive
                      ? 'GPS ao vivo ativo'
                      : simActive
                        ? 'Simulação de percurso ativa'
                        : live.active
                          ? 'Sinal ativo no mapa'
                          : 'Transmissão parada'}
                  </span>
                </div>

                <div className="flex items-center gap-2 text-xs text-[#475569]">
                  {wakeLockActive && (
                    <span className="rounded-full border border-[#04379E]/25 bg-[#04379E]/10 px-2.5 py-1 font-medium text-[#04379E]">
                      Tela mantida ligada
                    </span>
                  )}
                  <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F7FC] px-2.5 py-1 font-medium text-[#04379E]">
                    <Users className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
                    {live.viewers} no mapa
                  </span>
                </div>
              </div>

              {/* 3 Audience Metric Tiles */}
              <div className="mt-4 grid grid-cols-3 gap-2.5 text-center">
                <div className="rounded-xl border border-slate-200 bg-[#F4F7FC] px-2.5 py-2.5">
                  <span className="inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[#475569]">
                    <Eye className="h-3 w-3 text-[#04379E]" aria-hidden="true" />
                    Visualizações
                  </span>
                  <span className="mt-1 block text-lg font-bold text-[#04379E]">
                    {audience?.totalViews ?? live.totalViews}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#F4F7FC] px-2.5 py-2.5">
                  <span className="inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[#475569]">
                    <Users className="h-3 w-3 text-[#FF5E10]" aria-hidden="true" />
                    Online agora
                  </span>
                  <span className="mt-1 block text-lg font-bold text-[#04379E]">
                    {audience?.viewers ?? live.viewers}
                  </span>
                </div>
                <div className="rounded-xl border border-slate-200 bg-[#F4F7FC] px-2.5 py-2.5">
                  <span className="inline-flex items-center justify-center gap-1 text-[11px] font-medium text-[#475569]">
                    <MapPin className="h-3 w-3 text-[#FF5E10]" aria-hidden="true" />
                    Esperando (GPS)
                  </span>
                  <span className="mt-1 block text-lg font-bold text-[#FF5E10]">
                    {audience?.waitingCount ?? live.waitingCount}
                  </span>
                </div>
              </div>

              {(lastCoords || (live.lat !== null && live.lng !== null)) && (
                <div className="mt-4 grid grid-cols-2 gap-3 rounded-xl border border-slate-200 bg-[#F4F7FC] p-3.5 text-xs sm:grid-cols-3">
                  <div>
                    <span className="block text-[#475569]">Coordenadas</span>
                    <span className="mt-0.5 block font-mono font-semibold text-[#0B1B3B]">
                      {(lastCoords?.lat ?? live.lat)?.toFixed(5)},{' '}
                      {(lastCoords?.lng ?? live.lng)?.toFixed(5)}
                    </span>
                  </div>
                  <div>
                    <span className="block text-[#475569]">Precisão</span>
                    <span className="mt-0.5 block font-semibold text-[#0B1B3B]">
                      {(lastCoords?.accuracy ?? live.accuracy) !== null
                        ? `±${Math.round(lastCoords?.accuracy ?? live.accuracy ?? 0)} m`
                        : '—'}
                    </span>
                  </div>
                  <div className="col-span-2 sm:col-span-1">
                    <span className="block text-[#475569]">Último envio</span>
                    <span className="mt-0.5 block font-semibold text-[#04379E]">
                      {formatSecondsAgo(secondsSinceUpdate)}
                    </span>
                  </div>
                </div>
              )}

              {txMessage && !txError && (
                <p className="mt-3 text-xs font-semibold text-[#04379E]">{txMessage}</p>
              )}
              {txError && (
                <p
                  role="alert"
                  className="mt-3 rounded-xl border border-[#FF5E10]/40 bg-[#FF5E10]/10 px-3 py-2 text-xs font-medium text-[#B93800]"
                >
                  {txError}
                </p>
              )}
            </section>

            {/* Where Most People Are Waiting */}
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="flex items-center justify-between gap-2">
                <h2 className="text-sm font-semibold text-[#04379E]">
                  Onde tem mais gente esperando
                </h2>
                <span className="text-xs font-medium text-[#475569]">
                  {audience?.waitingCount ?? live.waitingCount} compartilhando GPS
                </span>
              </div>

              {audience && audience.hotspots.length > 0 ? (
                <ul className="mt-3 space-y-2">
                  {audience.hotspots.map((spot, idx) => (
                    <li
                      key={`${spot.label}-${idx}`}
                      className="flex items-center justify-between gap-3 rounded-xl border border-slate-200 bg-[#F4F7FC] px-3.5 py-2.5"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#0B1B3B]">
                          {idx + 1}. {spot.label}
                        </p>
                        <p className="text-xs font-medium text-[#FF5E10]">
                          {spot.count} {spot.count === 1 ? 'pessoa aguardando' : 'pessoas aguardando'}
                        </p>
                      </div>
                      <a
                        href={`https://www.google.com/maps/search/?api=1&query=${spot.lat},${spot.lng}`}
                        target="_blank"
                        rel="noreferrer"
                        className="inline-flex shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-semibold text-[#04379E] hover:border-[#FF5E10] hover:text-[#FF5E10]"
                      >
                        Ver mapa
                        <ExternalLink className="h-3 w-3" aria-hidden="true" />
                      </a>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="mt-2 text-xs leading-relaxed text-[#475569]">
                  Nenhuma família compartilhou a localização ainda. Assim que os moradores ativarem o GPS no site, os pontos com mais gente aparecem aqui em ordem.
                </p>
              )}
            </section>

            {/* City & Status Controls */}
            <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div>
                <p className="mb-2.5 text-sm font-semibold text-[#04379E]">
                  1. Cidade da noite
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
                  {SITE_CONFIG.cities.map((city) => {
                    const selected = city.id === cityId
                    return (
                      <button
                        key={city.id}
                        type="button"
                        onClick={() => void handlePushContextUpdate(city.id)}
                        className={`rounded-xl border px-3.5 py-3 text-left transition-colors ${
                          selected
                            ? 'border-[#04379E] bg-[#04379E] text-white'
                            : 'border-slate-200 bg-[#F4F7FC] text-[#0B1B3B] hover:border-[#04379E]/45'
                        }`}
                      >
                        <span className="block text-sm font-semibold">{city.shortName}</span>
                        <span
                          className={`block text-xs font-semibold ${
                            selected ? 'text-[#FFB38A]' : 'text-[#FF5E10]'
                          }`}
                        >
                          {city.shortDate}
                        </span>
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-sm font-semibold text-[#04379E]">
                  2. Situação do comboio
                </p>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  {(['em_andamento', 'parada_fotos'] as const).map((option) => {
                    const selected = status === option
                    return (
                      <button
                        key={option}
                        type="button"
                        onClick={() => void handlePushContextUpdate(undefined, option)}
                        className={`rounded-xl border px-4 py-3 text-left text-sm font-semibold transition-colors ${
                          selected
                            ? 'border-[#FF5E10] bg-[#FF5E10]/10 text-[#04379E]'
                            : 'border-slate-200 bg-[#F4F7FC] text-[#475569] hover:border-[#04379E]/45 hover:text-[#0B1B3B]'
                        }`}
                      >
                        {LIVE_STATUS_LABELS[option]}
                      </button>
                    )
                  })}
                </div>
              </div>

              <div>
                <label
                  htmlFor="driver-note"
                  className="mb-2 block text-sm font-semibold text-[#04379E]"
                >
                  3. Aviso rápido no mapa (opcional)
                </label>
                <div className="flex flex-col gap-2 sm:flex-row">
                  <input
                    id="driver-note"
                    type="text"
                    maxLength={140}
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    placeholder="Ex: Passando agora pela Av. Bernardo Vieira!"
                    className="flex-1 rounded-xl border border-slate-300 bg-[#F4F7FC] px-3.5 py-2.5 text-sm text-[#0B1B3B] placeholder:text-slate-400 focus:border-[#04379E] focus:bg-white focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => void handlePushContextUpdate()}
                    className="rounded-xl border border-[#04379E]/25 bg-[#F4F7FC] px-4 py-2.5 text-sm font-semibold text-[#04379E] hover:border-[#FF5E10] hover:text-[#FF5E10]"
                  >
                    Atualizar aviso
                  </button>
                </div>
              </div>
            </section>

            {/* Primary GPS Transmission Actions */}
            <section className="space-y-3 rounded-2xl border border-slate-200 bg-white p-5 shadow-xs">
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {!gpsActive ? (
                  <button
                    type="button"
                    onClick={() => void handleStartGps()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FF5E10] px-5 py-4 text-sm font-semibold text-white shadow-md transition-colors hover:bg-[#E54E05]"
                  >
                    <Radio className="h-4 w-4" aria-hidden="true" />
                    Iniciar transmissão GPS
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStopAll()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#04379E] bg-[#04379E] px-5 py-4 text-sm font-semibold text-white transition-colors hover:bg-[#031E5C]"
                  >
                    <Square className="h-4 w-4 text-[#FF5E10]" aria-hidden="true" />
                    Encerrar transmissão
                  </button>
                )}

                {!simActive ? (
                  <button
                    type="button"
                    onClick={() => void handleStartSimulation()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-200 bg-[#F4F7FC] px-5 py-4 text-sm font-semibold text-[#04379E] transition-colors hover:border-[#04379E]"
                  >
                    <Play className="h-4 w-4 text-[#FF5E10]" aria-hidden="true" />
                    Simular percurso (teste)
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void handleStopAll()}
                    className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#04379E] bg-[#04379E] px-5 py-4 text-sm font-semibold text-white"
                  >
                    <Square className="h-4 w-4 text-[#FF5E10]" aria-hidden="true" />
                    Parar simulação
                  </button>
                )}
              </div>

              <p className="text-xs leading-relaxed text-[#475569]">
                Dica: mantenha esta página aberta e o celular conectado ao carregador no painel. Se precisar bloquear a tela, use um dos apps em segundo plano abaixo.
              </p>
            </section>

            {/* Background GPS App Integration (Traccar / OwnTracks) */}
            <section className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
              <button
                type="button"
                aria-expanded={backgroundOpen}
                onClick={() => setBackgroundOpen((prev) => !prev)}
                className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left hover:bg-[#F4F7FC]"
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold text-[#04379E]">
                  <Smartphone className="h-4 w-4 text-[#FF5E10]" aria-hidden="true" />
                  Rastreamento em segundo plano (Traccar Client / OwnTracks)
                </span>
                <ChevronDown
                  className={`h-4 w-4 text-[#FF5E10] transition-transform ${
                    backgroundOpen ? 'rotate-180' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>

              {backgroundOpen && (
                <div className="space-y-4 border-t border-slate-200 px-5 py-4 text-xs leading-relaxed text-[#334155]">
                  <p className="text-[#475569]">
                    Navegadores de celular pausam o GPS quando a tela é bloqueada. Para enviar com a tela apagada, instale o{' '}
                    <strong className="text-[#04379E]">Traccar Client</strong> ou o{' '}
                    <strong className="text-[#04379E]">OwnTracks</strong> e cole o endereço abaixo:
                  </p>

                  <div className="rounded-xl border border-slate-200 bg-[#F4F7FC] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#04379E]">
                        <Navigation className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
                        Traccar Client (URL do servidor)
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText('traccar', traccarUrl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#04379E] hover:border-[#FF5E10]"
                      >
                        {copiedKey === 'traccar' ? (
                          <>
                            <Check className="h-3 w-3 text-[#FF5E10]" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copiar
                          </>
                        )}
                      </button>
                    </div>
                    <code className="mt-2 block break-all font-mono text-[11px] text-[#334155]">
                      {traccarUrl}
                    </code>
                    <p className="mt-2 text-[11px] text-[#475569]">
                      No app Traccar Client, configure a frequência para 5 segundos e ative o serviço.
                    </p>
                  </div>

                  <div className="rounded-xl border border-slate-200 bg-[#F4F7FC] p-3.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-[#04379E]">
                        <MapPin className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
                        OwnTracks (Modo HTTP)
                      </span>
                      <button
                        type="button"
                        onClick={() => void copyText('owntracks', owntracksUrl)}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-semibold text-[#04379E] hover:border-[#FF5E10]"
                      >
                        {copiedKey === 'owntracks' ? (
                          <>
                            <Check className="h-3 w-3 text-[#FF5E10]" />
                            Copiado
                          </>
                        ) : (
                          <>
                            <Copy className="h-3 w-3" />
                            Copiar
                          </>
                        )}
                      </button>
                    </div>
                    <code className="mt-2 block break-all font-mono text-[11px] text-[#334155]">
                      {owntracksUrl}
                    </code>
                  </div>
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  )
}
