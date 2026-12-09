import type { RouteStop } from '../data/carreata'

export type StopProgressStatus = 'passed' | 'next' | 'upcoming'

export interface RouteProgressResult {
  isOnRoute: boolean
  progressPercent: number
  nextStopId: string | null
  nextStopName: string | null
  stopStatuses: Record<string, StopProgressStatus>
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

export function computeRouteProgress(
  point: [number, number],
  routePath: [number, number][],
  stops: RouteStop[],
): RouteProgressResult {
  const emptyStatuses: Record<string, StopProgressStatus> = {}
  stops.forEach((s) => {
    emptyStatuses[s.id] = 'upcoming'
  })

  if (routePath.length < 2 || stops.length === 0) {
    return {
      isOnRoute: false,
      progressPercent: 0,
      nextStopId: null,
      nextStopName: null,
      stopStatuses: emptyStatuses,
    }
  }

  // Cumulative distance along routePath vertices
  const cumDist: number[] = [0]
  for (let i = 1; i < routePath.length; i++) {
    cumDist.push(cumDist[i - 1] + haversineMeters(routePath[i - 1], routePath[i]))
  }
  const totalRouteMeters = cumDist[cumDist.length - 1] || 1

  // Find nearest vertex on routePath to current live point
  let nearestIdx = 0
  let nearestDist = Infinity
  for (let i = 0; i < routePath.length; i++) {
    const d = haversineMeters(point, routePath[i])
    if (d < nearestDist) {
      nearestDist = d
      nearestIdx = i
    }
  }

  if (nearestDist > 2500) {
    return {
      isOnRoute: false,
      progressPercent: 0,
      nextStopId: null,
      nextStopName: null,
      stopStatuses: emptyStatuses,
    }
  }

  const currentAlongMeters = cumDist[nearestIdx]
  const progressPercent = Math.max(
    0,
    Math.min(100, Math.round((currentAlongMeters / totalRouteMeters) * 100)),
  )

  // Map each stop to its nearest vertex along the route
  const stopAlongDistances = stops.map((stop) => {
    let bestIdx = 0
    let bestD = Infinity
    for (let i = 0; i < routePath.length; i++) {
      const d = haversineMeters(stop.coords, routePath[i])
      if (d < bestD) {
        bestD = d
        bestIdx = i
      }
    }
    return { stop, alongMeters: cumDist[bestIdx] }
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
