import { useCallback, useEffect, useRef, useState } from 'react'
import {
  INITIAL_LIVE_STATE,
  type LiveLocationState,
  type ViewerLocationStatus,
} from '../types/live'

const VIEWER_SESSION_KEY = 'netgo_viewer_session_id'
const VISIT_COUNTED_KEY = 'netgo_visit_counted'
const LOCATION_PROMPTED_KEY = 'netgo_viewer_location_prompted'

function getOrCreateSessionId(): string {
  try {
    const existing = sessionStorage.getItem(VIEWER_SESSION_KEY)
    if (existing) {
      return existing
    }
    const created =
      typeof crypto !== 'undefined' && 'randomUUID' in crypto
        ? crypto.randomUUID()
        : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
    sessionStorage.setItem(VIEWER_SESSION_KEY, created)
    return created
  } catch {
    return `anon-${Date.now()}`
  }
}

export interface UseLiveLocationOptions {
  trackAudience?: boolean
}

export function useLiveLocation(options: UseLiveLocationOptions = {}) {
  const { trackAudience = false } = options
  const [live, setLive] = useState<LiveLocationState>(INITIAL_LIVE_STATE)
  const [nowMs, setNowMs] = useState(() => Date.now())
  const [viewerLocation, setViewerLocation] = useState<{
    lat: number
    lng: number
  } | null>(null)
  const [locationStatus, setLocationStatus] =
    useState<ViewerLocationStatus>('idle')

  const sessionIdRef = useRef<string>(getOrCreateSessionId())

  const sendViewerLocation = useCallback(async (lat: number, lng: number) => {
    try {
      await fetch('/api/audience/location', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          sessionId: sessionIdRef.current,
          lat,
          lng,
        }),
      })
    } catch {
      // Silent fallback if backend is absent
    }
  }, [])

  const requestViewerLocation = useCallback(() => {
    if (typeof navigator === 'undefined' || !('geolocation' in navigator)) {
      setLocationStatus('unsupported')
      return
    }
    setLocationStatus('requesting')
    try {
      sessionStorage.setItem(LOCATION_PROMPTED_KEY, '1')
    } catch {
      // Ignore storage error
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const coords = {
          lat: pos.coords.latitude,
          lng: pos.coords.longitude,
        }
        setViewerLocation(coords)
        setLocationStatus('shared')
        void sendViewerLocation(coords.lat, coords.lng)
      },
      (err) => {
        if (err.code === err.PERMISSION_DENIED) {
          setLocationStatus('denied')
        } else {
          setLocationStatus('idle')
        }
      },
      {
        enableHighAccuracy: false,
        maximumAge: 120000,
        timeout: 12000,
      },
    )
  }, [sendViewerLocation])

  // Subscribe to SSE live location + counts
  useEffect(() => {
    let isMounted = true
    let eventSource: EventSource | null = null

    fetch('/api/live')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: LiveLocationState | null) => {
        if (isMounted && data && typeof data === 'object') {
          setLive(data)
        }
      })
      .catch(() => {
        // Silent fallback when running static preview without API backend
      })

    if (typeof EventSource !== 'undefined') {
      eventSource = new EventSource('/api/live/stream')
      eventSource.addEventListener('location', (event) => {
        if (!isMounted) {
          return
        }
        try {
          const parsed = JSON.parse(event.data) as LiveLocationState
          setLive(parsed)
          setNowMs(Date.now())
        } catch {
          // Ignore malformed event payloads
        }
      })
      eventSource.onerror = () => {
        // Browser EventSource retries automatically
      }
    }

    return () => {
      isMounted = false
      eventSource?.close()
    }
  }, [])

  // Count visit once per session + gently request waiting location on public landing page
  useEffect(() => {
    if (!trackAudience) {
      return
    }

    try {
      if (!sessionStorage.getItem(VISIT_COUNTED_KEY)) {
        sessionStorage.setItem(VISIT_COUNTED_KEY, '1')
        void fetch('/api/audience/visit', { method: 'POST' }).catch(() => {})
      }

      if (!sessionStorage.getItem(LOCATION_PROMPTED_KEY)) {
        const timer = window.setTimeout(() => {
          requestViewerLocation()
        }, 1200)
        return () => window.clearTimeout(timer)
      }
    } catch {
      // Ignore storage error
    }
  }, [trackAudience, requestViewerLocation])

  // Refresh waiting presence every 5 minutes while page remains open with shared location
  useEffect(() => {
    if (!trackAudience || !viewerLocation) {
      return
    }
    const timer = window.setInterval(() => {
      void sendViewerLocation(viewerLocation.lat, viewerLocation.lng)
    }, 5 * 60 * 1000)
    return () => window.clearInterval(timer)
  }, [trackAudience, viewerLocation, sendViewerLocation])

  useEffect(() => {
    if (!live.active) {
      return
    }
    const timer = window.setInterval(() => {
      setNowMs(Date.now())
    }, 5000)
    return () => {
      window.clearInterval(timer)
    }
  }, [live.active])

  const secondsSinceUpdate =
    live.updatedAt !== null
      ? Math.max(0, Math.floor((nowMs - live.updatedAt) / 1000))
      : null

  const isStale = secondsSinceUpdate !== null && secondsSinceUpdate > 90

  return {
    live,
    secondsSinceUpdate,
    isStale,
    viewerLocation,
    locationStatus,
    requestViewerLocation,
  }
}
