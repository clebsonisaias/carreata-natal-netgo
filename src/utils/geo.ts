import type { RouteStop } from '../data/carreata'

export type StopProgressStatus = 'passed' | 'next' | 'upcoming'

export interface RouteProgressResult {
  isOnRoute: boolean
  progressPercent: number
  nextStopId: string | null
  nextStopName: string | null
  stopStatuses: Record<string, StopProgressStatus>
  /** Metros percorridos até o ponto casado na rota; devolva como `minAlongMeters` na próxima leitura. */
  alongMeters: number
}

export function haversineMeters(
  a: [number, number],
  b: [number, number],
): number {
  const R = 6371000
  const toRad = (deg: number) => (deg * Math.PI) / 180
  const dLat = toRad(b[0] - a[0])
  const dLng = toRad(b[1] - a[1])
  const h =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2
  return 2 * R * Math.asin(Math.sqrt(h))
}

export function formatDistance(meters: number): string {
  if (meters < 1000) {
    const rounded = Math.max(10, Math.round(meters / 10) * 10)
    return `${rounded} m`
  }
  const km = (meters / 1000).toFixed(1).replace('.', ',')
  return `${km} km`
}

// Projeta `point` em cada trecho da rota (plano local, ok para poucos km).
// Onde a rota passa duas vezes pela mesma rua, a continuidade decide: entre os
// trechos quase igualmente próximos (GPS erra ~20 m), vale o mais cedo depois de `fromAlong`.
// Com `maxAhead`, um ponto ruidoso não faz o progresso saltar trechos de uma vez.
function matchOnRoute(
  point: [number, number],
  routePath: [number, number][],
  cumDist: number[],
  fromAlong: number,
  maxAhead = Infinity,
): { along: number; distance: number } | null {
  const cosLat = Math.cos((point[0] * Math.PI) / 180)
  const toXY = (p: [number, number]) => [p[1] * cosLat * 111320, p[0] * 110540]
  const [px, py] = toXY(point)
  const hits: { along: number; distance: number }[] = []
  for (let i = 1; i < routePath.length; i++) {
    const [ax, ay] = toXY(routePath[i - 1])
    const [bx, by] = toXY(routePath[i])
    const dx = bx - ax
    const dy = by - ay
    const len2 = dx * dx + dy * dy
    const t = len2 === 0 ? 0 : Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / len2))
    hits.push({
      along: cumDist[i - 1] + t * (cumDist[i] - cumDist[i - 1]),
      distance: Math.hypot(px - (ax + t * dx), py - (ay + t * dy)),
    })
  }
  // Entre os quase empatados: o primeiro a partir de `from` (onde o comboio está), senão o mais adiantado
  const pick = (list: typeof hits, from = -Infinity) => {
    if (list.length === 0) return null
    const nearest = Math.min(...list.map((h) => h.distance))
    const tied = list.filter((h) => h.distance <= nearest + 20).sort((x, y) => x.along - y.along)
    return tied.find((h) => h.along >= from - 30) ?? tied[tied.length - 1]
  }
  const global = pick(hits)
  const local = pick(
    hits.filter(
      (h) => h.along >= fromAlong - BACKTRACK_TOLERANCE_METERS && h.along <= fromAlong + maxAhead,
    ),
    fromAlong,
  )
  if (!global || !local) return global
  // Perto da posição esperada vale ela; muito longe e com o resto da rota bem mais perto, o comboio andou de fato
  return local.distance <= 300 || local.distance <= global.distance + 200 ? local : global
}

// ponytail: limites fixos para ruído de GPS (300 m para trás, 2 km por leitura para frente); calibrar se o envio ficar mais espaçado
const BACKTRACK_TOLERANCE_METERS = 300
const MAX_ADVANCE_PER_FIX_METERS = 2000

export function computeRouteProgress(
  point: [number, number],
  routePath: [number, number][],
  stops: RouteStop[],
  minAlongMeters = 0,
): RouteProgressResult {
  const emptyStatuses: Record<string, StopProgressStatus> = {}
  stops.forEach((s) => {
    emptyStatuses[s.id] = 'upcoming'
  })
  const offRoute: RouteProgressResult = {
    isOnRoute: false,
    progressPercent: 0,
    nextStopId: null,
    nextStopName: null,
    stopStatuses: emptyStatuses,
    alongMeters: minAlongMeters,
  }

  if (routePath.length < 2 || stops.length === 0) {
    return offRoute
  }

  const cumDist: number[] = [0]
  for (let i = 1; i < routePath.length; i++) {
    cumDist.push(cumDist[i - 1] + haversineMeters(routePath[i - 1], routePath[i]))
  }
  const totalRouteMeters = cumDist[cumDist.length - 1] || 1

  // Sem histórico (página recém-aberta) qualquer ponto da rota vale
  const match = matchOnRoute(
    point,
    routePath,
    cumDist,
    minAlongMeters,
    minAlongMeters > 0 ? MAX_ADVANCE_PER_FIX_METERS : Infinity,
  )
  if (!match || match.distance > 2500) {
    return offRoute
  }

  // Voltou na rota: continua no percurso, mas o progresso não regride
  const currentAlongMeters = Math.max(match.along, minAlongMeters)
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round((currentAlongMeters / totalRouteMeters) * 100)),
  )

  // Paradas casadas em ordem: cada uma no primeiro trecho depois da anterior
  let stopFrom = 0
  const stopAlongDistances = stops.map((stop) => {
    const hit = matchOnRoute(stop.coords, routePath, cumDist, stopFrom)
    const alongMeters = hit ? hit.along : stopFrom
    stopFrom = alongMeters
    return { stop, alongMeters }
  })

  const stopStatuses: Record<string, StopProgressStatus> = {}
  let nextStop: RouteStop | null = null

  for (const { stop, alongMeters } of stopAlongDistances) {
    if (currentAlongMeters > alongMeters + 150) {
      stopStatuses[stop.id] = 'passed'
    } else if (!nextStop) {
      stopStatuses[stop.id] = 'next'
      nextStop = stop
    } else {
      stopStatuses[stop.id] = 'upcoming'
    }
  }

  return {
    isOnRoute: true,
    progressPercent,
    nextStopId: nextStop?.id ?? null,
    nextStopName: nextStop?.name ?? null,
    stopStatuses,
    alongMeters: currentAlongMeters,
  }
}

export function playProximityChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext?: typeof AudioContext })
        .webkitAudioContext
    if (!AudioCtx) return
    const ctx = new AudioCtx()
    const notes = [523.25, 659.25, 783.99] // C5, E5, G5
    const now = ctx.currentTime

    notes.forEach((freq, idx) => {
      const osc = ctx.createOscillator()
      const gain = ctx.createGain()
      osc.type = 'sine'
      osc.frequency.setValueAtTime(freq, now + idx * 0.14)
      gain.gain.setValueAtTime(0.0001, now + idx * 0.14)
      gain.gain.exponentialRampToValueAtTime(0.12, now + idx * 0.14 + 0.03)
      gain.gain.exponentialRampToValueAtTime(0.0001, now + idx * 0.14 + 0.32)
      osc.connect(gain)
      gain.connect(ctx.destination)
      osc.start(now + idx * 0.14)
      osc.stop(now + idx * 0.14 + 0.35)
    })

    window.setTimeout(() => {
      void ctx.close().catch(() => {})
    }, 1000)
  } catch {
    // Ignore autoplay restrictions
  }
}
