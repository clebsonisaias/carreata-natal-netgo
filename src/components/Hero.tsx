import { MapPin, Radio, Share2 } from 'lucide-react'
import { type CityId, SITE_CONFIG } from '../data/carreata'
import type { LiveLocationState } from '../types/live'

interface HeroProps {
  selectedCityId: CityId
  onSelectCityFromHero: (cityId: CityId) => void
  live?: LiveLocationState
  onJumpToLiveCity?: () => void
}

export function Hero({
  selectedCityId,
  onSelectCityFromHero,
  live,
  onJumpToLiveCity,
}: HeroProps) {
  const hasLiveSignal =
    Boolean(live?.active) && live?.lat !== null && live?.lng !== null
  const liveCityName =
    SITE_CONFIG.cities.find((c) => c.id === live?.cityId)?.shortName ?? ''

  const shareText =
    hasLiveSignal && liveCityName
      ? `A Carreata de Natal Netgo está passando agora em ${liveCityName}! Acompanhe o Papai Noel ao vivo no mapa: https://natal.netgo.net.br`
      : 'Confira o roteiro e acompanhe o Papai Noel da Carreata de Natal Netgo ao vivo no mapa: https://natal.netgo.net.br'
  const whatsappShareUrl = `https://wa.me/?text=${encodeURIComponent(shareText)}`

  return (
    <section
      id="topo"
      className="relative min-h-[620px] overflow-hidden bg-[#031E5C] pt-20 lg:min-h-[700px]"
    >
      {/* Full-bleed Netgo royal-blue nocturnal background with real caravan photo on the right */}
      <div className="absolute inset-0 bg-gradient-to-br from-[#031E5C] via-[#04379E] to-[#031E5C]">
        <img
          src="/photos/carreata-papai-mamae-noel.jpg"
          alt="Papai Noel e Mamãe Noel acenando na picape iluminada da Netgo"
          className="absolute inset-y-0 right-0 h-full w-full object-cover object-[42%_26%] opacity-85 md:w-[58%] md:opacity-100 md:[mask-image:linear-gradient(to_right,transparent_0%,black_22%,black_100%)] lg:w-[52%]"
        />

        {/* Directional Netgo royal-blue scrims for seamless blending and crisp white typography */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-r from-[#031E5C] from-35% via-[#031E5C]/70 via-52% to-transparent to-70%"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-[#031E5C]/90 via-transparent to-[#031E5C]/35"
        />
      </div>

      <div className="relative mx-auto flex min-h-[540px] max-w-6xl flex-col justify-end px-4 pb-12 pt-16 sm:px-6 lg:min-h-[620px] lg:justify-center lg:py-20">
        <div className="max-w-xl">
          <p className="mb-3 inline-flex items-center gap-2 rounded-full border border-white/25 bg-white/10 px-3.5 py-1 text-xs font-semibold text-white backdrop-blur-sm">
            <span className="h-2 w-2 rounded-full bg-[#FF5E10]" />
            Temporada Natalina Netgo {SITE_CONFIG.editionYear}
          </p>

          <h1 className="font-display text-4xl font-semibold leading-[1.06] tracking-tight text-white sm:text-5xl lg:text-[3.5rem]">
            {SITE_CONFIG.heroHeadline}
          </h1>

          <p className="mt-5 max-w-lg text-base leading-relaxed text-[#E6EEFF] sm:text-lg">
            {SITE_CONFIG.heroDescription}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a
              href="#roteiro"
              className="inline-flex items-center gap-2 rounded-full bg-[#FF5E10] px-6 py-3.5 text-sm font-semibold text-white shadow-[0_12px_30px_rgba(255,94,16,0.42)] transition-colors hover:bg-[#E54E05]"
            >
              <MapPin className="h-4 w-4" aria-hidden="true" />
              Ver roteiro no mapa
            </a>

            <a
              href={whatsappShareUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-2 rounded-full border border-white/30 bg-white/10 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:border-[#FF5E10] hover:bg-white/20"
            >
              <Share2 className="h-4 w-4 text-[#FFB38A]" aria-hidden="true" />
              Avisar vizinhos no WhatsApp
            </a>

            {hasLiveSignal && liveCityName && (
              <button
                type="button"
                onClick={onJumpToLiveCity}
                className="inline-flex items-center gap-2 rounded-full border border-white/35 bg-white/15 px-5 py-3.5 text-sm font-semibold text-white backdrop-blur-sm transition-colors hover:border-[#FF5E10] hover:bg-[#FF5E10]/25"
              >
                <Radio className="h-4 w-4 text-[#FF5E10]" aria-hidden="true" />
                Carreata ao vivo agora em {liveCityName}
              </button>
            )}
          </div>

          <div className="mt-10 border-t border-white/15 pt-5">
            <p className="mb-3 text-xs font-medium text-[#CBD8F6]">
              Escolha sua noite e confira as paradas
            </p>
            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
              {SITE_CONFIG.cities.map((city) => {
                const isSelected = city.id === selectedCityId
                return (
                  <button
                    key={city.id}
                    type="button"
                    onClick={() => onSelectCityFromHero(city.id)}
                    className={`group flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      isSelected
                        ? 'border-[#FF5E10] bg-white text-[#04379E] shadow-md'
                        : 'border-white/20 bg-[#031E5C]/70 text-white hover:border-[#FF5E10]/70 hover:bg-[#04379E]/90'
                    }`}
                  >
                    <span
                      className={`text-sm font-semibold ${
                        isSelected ? 'text-[#04379E]' : 'text-white'
                      }`}
                    >
                      {city.shortName}
                    </span>
                    <span
                      className={`mt-0.5 text-xs font-semibold ${
                        isSelected ? 'text-[#FF5E10]' : 'text-[#FFB38A]'
                      }`}
                    >
                      {city.shortDate}
                    </span>
                  </button>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
