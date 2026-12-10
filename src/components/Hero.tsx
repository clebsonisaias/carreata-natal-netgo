import { MapPin, MessageCircle } from 'lucide-react'
import { useState } from 'react'
import {
  type CityId,
  type CityRoute,
  getDefaultCityId,
  SITE_CONFIG,
} from '../data/carreata'
import type { LiveLocationState } from '../types/live'
import { StringLights } from './StringLights'

interface HeroProps {
  onSelectCityFromHero: (cityId: CityId) => void
  live?: LiveLocationState
}

const STATUS_LABEL: Record<CityRoute['scheduleStatus'], string> = {
  today: 'Hoje à noite',
  tomorrow: 'Amanhã à noite',
  upcoming: 'Próxima noite',
  past: 'Noite realizada',
}

// "2026-12-10" → "Qui, 10 de dezembro" (meio-dia UTC para não virar o dia)
function formatEventDay(eventDate: string): string {
  const text = new Intl.DateTimeFormat('pt-BR', {
    weekday: 'short',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC',
  })
    .format(new Date(`${eventDate}T12:00:00Z`))
    .replace('.', '')
  return text.charAt(0).toUpperCase() + text.slice(1)
}

export function Hero({ onSelectCityFromHero, live }: HeroProps) {
  // Mesma data do carregamento de SITE_CONFIG (status/rótulos), para não divergir após a meia-noite
  const [defaultCityId] = useState(getDefaultCityId)
  const isLive = Boolean(live?.active) && live?.lat !== null && live?.lng !== null
  const featuredId = isLive && live ? live.cityId : defaultCityId
  const city =
    SITE_CONFIG.cities.find((c) => c.id === featuredId) ?? SITE_CONFIG.cities[0]
  const firstStop = city.stops[0]
  const photoStops = city.stops.filter((s) => s.kind === 'Parada para fotos').length
  const heroPhoto = SITE_CONFIG.galleryPhotos[0]

  const stats = [
    { value: String(city.stops.length), label: 'pontos no trajeto' },
    { value: String(photoStops), label: 'paradas para fotos' },
    ...(city.distanceLabel ? [{ value: city.distanceLabel, label: 'de luzes' }] : []),
  ]

  const shareText = isLive
    ? `A Carreata de Natal Netgo está passando agora em ${city.shortName}! Acompanhe o Papai Noel ao vivo no mapa: https://natal.netgo.net.br`
    : city.scheduleStatus === 'past'
      ? `Teve Carreata de Natal Netgo em ${city.shortName}! Veja as fotos e o roteiro: https://natal.netgo.net.br`
      : `A Carreata de Natal Netgo passa em ${city.shortName} (${city.shortDate}, ${city.timeWindow}). Veja o roteiro: https://natal.netgo.net.br`
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`

  return (
    <section id="topo" className="relative scroll-mt-16 overflow-hidden border-b border-white/[0.08] bg-[#081A47] text-[#F4F1E8]">
      <StringLights />

      <div className="mx-auto flex max-w-[1200px] flex-wrap items-stretch gap-10 px-4 pb-16 pt-8 sm:px-6 lg:gap-12 lg:pb-[72px] lg:pt-12">
        <div className="flex min-w-0 flex-[1_1_520px] flex-col justify-center gap-6 lg:gap-7">
          <span className="inline-flex items-center gap-2.5 self-start rounded-full bg-[#F7A21B]/[0.14] px-3.5 py-2 text-xs font-bold uppercase tracking-[0.04em] text-[#F7A21B] sm:text-[13px]">
            <span className="h-2 w-2 rounded-full bg-[#F7A21B]" />
            Temporada Natalina Netgo {SITE_CONFIG.editionYear}
          </span>

          <h1 className="text-[42px] font-semibold leading-[1.03] tracking-[-0.02em] text-balance text-white sm:text-6xl lg:text-[72px]">
            {SITE_CONFIG.heroHeadline}
          </h1>

          <p className="max-w-[520px] text-base text-[#C9D2EE] sm:text-[19px] sm:leading-relaxed">
            {SITE_CONFIG.heroDescription}
          </p>

          {/* Cartão: a próxima carreata (ou a que está ao vivo) */}
          <div className="flex max-w-[560px] flex-col gap-4 rounded-[20px] border border-[#2A4A8F] bg-[#12306F] p-[18px] sm:gap-[18px] sm:p-6">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <span className="inline-flex items-center gap-2 text-xs font-extrabold uppercase tracking-[0.08em] text-[#66C11E] sm:text-[13px]">
                <span className="ao-vivo h-2.5 w-2.5 rounded-full bg-[#66C11E]" />
                {isLive ? 'Ao vivo agora' : STATUS_LABEL[city.scheduleStatus]}
              </span>
              <span className="text-[13px] text-[#B8C3E6] sm:text-sm">
                {formatEventDay(city.eventDate)}
              </span>
            </div>

            <div className="flex flex-col gap-0.5 sm:flex-row sm:flex-wrap sm:items-baseline sm:gap-x-4">
              <span className="font-display text-[34px] font-semibold leading-none text-white sm:text-[40px]">
                {city.shortName}
              </span>
              <span className="text-[17px] font-bold text-[#F7A21B] sm:text-lg">
                {city.timeWindow}
              </span>
            </div>

            <dl className={`grid gap-2 sm:gap-3 ${stats.length === 3 ? 'grid-cols-3' : 'grid-cols-2'}`}>
              {stats.map((stat) => (
                <div key={stat.label} className="flex flex-col-reverse rounded-xl bg-white/5 p-2.5 sm:px-3.5 sm:py-3">
                  <dt className="text-xs leading-snug text-[#B8C3E6] sm:text-[13px]">{stat.label}</dt>
                  <dd className="whitespace-nowrap text-lg font-extrabold text-white sm:text-[22px]">{stat.value}</dd>
                </div>
              ))}
            </dl>

            <div className="flex flex-col gap-3 sm:flex-row sm:flex-wrap">
              <a
                href="#roteiro"
                onClick={() => onSelectCityFromHero(city.id)}
                className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full bg-[#F07A10] px-6 text-base font-extrabold text-[#081A47] transition-colors hover:bg-[#F7A21B] sm:flex-none"
              >
                <MapPin className="h-5 w-5" aria-hidden="true" />
                {isLive ? 'Ver o Noel no mapa' : 'Ver roteiro e paradas'}
              </a>
              <a
                href={whatsappShareUrl}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-[52px] flex-1 items-center justify-center gap-2.5 whitespace-nowrap rounded-full border-[1.5px] border-[#3B4F8F] px-6 text-base font-bold text-white transition-colors hover:border-[#F7A21B] sm:flex-none"
              >
                <MessageCircle className="h-5 w-5" aria-hidden="true" />
                Avisar vizinhos
              </a>
            </div>
          </div>
        </div>

        <div className="relative min-w-0 flex-[1_1_380px] self-center">
          <img
            src={heroPhoto.src}
            alt={heroPhoto.alt}
            style={{ objectPosition: heroPhoto.objectPosition }}
            className="aspect-[4/5] w-full rounded-[22px] object-cover sm:aspect-auto sm:h-[clamp(420px,50vw,620px)] sm:rounded-[28px]"
          />
          {firstStop && (
            <div className="absolute inset-x-3 bottom-3 flex items-center gap-3 rounded-2xl border border-white/[0.12] bg-[#081A47]/[0.88] p-3 sm:inset-x-5 sm:bottom-5 sm:gap-3.5 sm:px-4 sm:py-3.5">
              <span className="flex h-9 w-9 flex-none items-center justify-center rounded-full bg-[#66C11E] font-extrabold text-[#081A47] sm:h-10 sm:w-10">
                1
              </span>
              <div className="min-w-0">
                <div className="text-[11px] font-bold uppercase tracking-[0.06em] text-[#F7A21B] sm:text-xs">
                  Primeira parada · {firstStop.time}
                </div>
                <div className="text-sm font-semibold leading-snug text-white sm:text-[15px]">
                  {firstStop.name}
                  <span className="hidden text-[#B8C3E6] sm:inline">, {firstStop.neighborhood}</span>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </section>
  )
}
