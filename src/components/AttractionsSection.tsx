import { Camera, Music2, Sparkles } from 'lucide-react'
import { SITE_CONFIG } from '../data/carreata'

const ATTRACTION_ICONS = [Sparkles, Camera, Music2] as const

export function AttractionsSection() {
  return (
    <section
      id="atracoes"
      className="bg-[#04379E] py-16 text-white sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12 lg:items-start">
          {/* Featured crisp white narrative panel */}
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-white sm:text-4xl">
              O que passa na sua rua
            </h2>
            <div className="mt-6 rounded-2xl bg-white p-6 text-[#0B1B3B] shadow-[0_20px_50px_rgba(3,18,56,0.28)] sm:p-7">
              <div className="mb-4 inline-flex items-center gap-2 rounded-full bg-[#FF5E10]/12 px-3 py-1 text-xs font-semibold text-[#FF5E10]">
                Comboio oficial Netgo
              </div>
              <h3 className="font-display text-2xl font-semibold leading-snug text-[#04379E]">
                {SITE_CONFIG.featuredAttraction.title}
              </h3>
              <p className="mt-3 text-base leading-relaxed text-[#0B1B3B]">
                {SITE_CONFIG.featuredAttraction.lead}
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#475569]">
                {SITE_CONFIG.featuredAttraction.details}
              </p>
            </div>
          </div>

          {/* 3 editorial highlight rows */}
          <div className="divide-y divide-white/15 rounded-2xl border border-white/15 bg-[#031E5C]/55 px-5 sm:px-7 lg:col-span-7">
            {SITE_CONFIG.attractions.map((item, idx) => {
              const Icon = ATTRACTION_ICONS[idx % ATTRACTION_ICONS.length]
              return (
                <div
                  key={item.id}
                  className="flex flex-col gap-3 py-6 sm:flex-row sm:items-start sm:gap-5"
                >
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-[#FF5E10] text-white shadow-sm">
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="flex-1">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <h3 className="font-display text-xl font-semibold text-white">
                        {item.title}
                      </h3>
                      <span className="text-xs font-semibold text-[#FFB38A]">
                        {item.highlight}
                      </span>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#E6EEFF] sm:text-base">
                      {item.description}
                    </p>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </div>
    </section>
  )
}
