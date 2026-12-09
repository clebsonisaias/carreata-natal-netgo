import type { CityId } from '../data/carreata'

export type LiveStatus = 'em_andamento' | 'parada_fotos' | 'encerrada'

export interface LiveLocationState {
  active: boolean
  cityId: CityId
  status: LiveStatus
  note: string
  lat: number | null
  lng: number | null
  speed: number | null
  heading: number | null
  accuracy: number | null
  updatedAt: number | null
  viewers: number
  totalViews: number
  waitingCount: number
}

export interface CrowdHotspot {
  label: string
  cityId: string
  count: number
  lat: number
  lng: number
}

export interface DriverAudienceSummary {
  totalViews: number
  viewers: number
  waitingCount: number
  hotspots: CrowdHotspot[]
}

export type ViewerLocationStatus =
  | 'idle'
  | 'requesting'
  | 'shared'
  | 'denied'
  | 'unsupported'

export const INITIAL_LIVE_STATE: LiveLocationState = {
  active: false,
  cityId: 'natal',
  status: 'encerrada',
  note: '',
  lat: null,
  lng: null,
  speed: null,
  heading: null,
  accuracy: null,
  updatedAt: null,
  viewers: 0,
  totalViews: 0,
  waitingCount: 0,
}

export const LIVE_STATUS_LABELS: Record<LiveStatus, string> = {
  em_andamento: 'Na avenida agora',
  parada_fotos: 'Parada para fotos',
  encerrada: 'Transmissão encerrada',
}

export function formatSecondsAgo(seconds: number | null): string {
  if (seconds === null) {
    return 'aguardando sinal'
  }
  if (seconds < 5) {
    return 'agora mesmo'
  }
  if (seconds < 60) {
    return `há ${seconds}s`
  }
  const minutes = Math.floor(seconds / 60)
  return `há ${minutes} min`
}
