import { Camera, Gift, Music2 } from 'lucide-react'
import { SITE_CONFIG } from '../data/carreata'

// Ícone e cor de cada atração, na ordem de SITE_CONFIG.attractions
const ATTRACTION_STYLE = [
  { Icon: Gift, bg: 'bg-[#F7A21B]' },
  { Icon: Camera, bg: 'bg-[#F07A10]' },
  { Icon: Music2, bg: 'bg-[#66C11E]' },
] as const

export function AttractionsSection() {
  return (
    <section id="atracoes" className="scroll-mt-16 bg-[#1D4FA8] text-white">
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-8 px-4 py-12 sm:gap-12 sm:px-6 sm:py-[88px]">
        <div className="flex min-w-0 flex-[1_1_360px] flex-col gap-3 sm:gap-4">
          <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#FBC77A] sm:text-[13px]">
            O que passa na sua rua
          </span>
          <h2 className="text-[28px] font-semibold leading-[1.1] text-balance sm:text-[44px] sm:leading-[1.08]">
            {SITE_CONFIG.featuredAttraction.title}
          </h2>
          <p className="text-[#DCE3F7]">{SITE_CONFIG.featuredAttraction.lead}</p>
        </div>

        <ul className="flex min-w-0 flex-[1.3_1_460px] flex-col gap-3 sm:gap-3.5">
          {SITE_CONFIG.attractions.map((item, idx) => {
            const { Icon, bg } = ATTRACTION_STYLE[idx % ATTRACTION_STYLE.length]
            return (
              <li key={item.id} className="flex gap-4 rounded-[20px] bg-[#081A47]/35 p-[18px] sm:gap-[18px] sm:p-[22px]">
                <span className={`flex h-12 w-12 flex-none items-center justify-center rounded-[14px] text-[#081A47] ${bg}`}>
                  <Icon className="h-6 w-6" aria-hidden="true" />
                </span>
                <div>
                  <h3 className="font-sans text-lg font-extrabold">{item.title}</h3>
                  <p className="text-[#DCE3F7]">{item.description}</p>
                </div>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
