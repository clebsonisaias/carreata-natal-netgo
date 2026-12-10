import { Plus } from 'lucide-react'
import { SITE_CONFIG } from '../data/carreata'

export function FamilyGuideSection() {
  return (
    <section className="bg-[#F3F5F9] text-[#0B2257]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-6 px-4 py-12 sm:gap-8 sm:px-6 sm:py-[88px]">
        <h2 className="text-[28px] font-semibold leading-[1.1] sm:text-[40px]">
          Para curtir com a família
        </h2>
        <ul className="grid grid-cols-1 gap-3 sm:grid-cols-[repeat(auto-fit,minmax(240px,1fr))] sm:gap-5">
          {SITE_CONFIG.familyTips.map((tip) => (
            <li key={tip.id} className="flex flex-col gap-2 rounded-[20px] bg-white p-5 sm:gap-2.5 sm:p-6">
              <span className="font-display text-[28px] font-semibold leading-tight text-[#B5480A] sm:text-[32px]">
                {tip.highlight}
              </span>
              <span className="text-[17px] font-extrabold">{tip.title}</span>
              <span className="text-[15px] text-[#4A5578]">{tip.detail}</span>
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}

// Acordeão nativo: <details name="faq"> abre um por vez, sem JavaScript
export function FaqSection() {
  return (
    <section id="duvidas" className="scroll-mt-16 border-t border-[#DCE2EC] bg-[#F3F5F9] text-[#0B2257]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap gap-6 px-4 py-12 sm:gap-12 sm:px-6 sm:py-[88px]">
        <div className="min-w-0 flex-[1_1_300px]">
          <h2 className="text-[28px] font-semibold leading-[1.1] sm:text-[40px]">Perguntas frequentes</h2>
        </div>
        <div className="flex min-w-0 flex-[2_1_520px] flex-col gap-2.5">
          {SITE_CONFIG.faqs.map((faq, index) => (
            <details
              key={faq.id}
              name="faq"
              open={index === 0}
              className="faq-item group rounded-2xl bg-white"
            >
              <summary className="flex min-h-[60px] cursor-pointer list-none items-center justify-between gap-4 px-5 py-4 text-base font-bold sm:text-[17px]">
                {faq.question}
                <Plus
                  className="h-[22px] w-[22px] flex-none text-[#B5480A] transition-transform group-open:rotate-45"
                  aria-hidden="true"
                />
              </summary>
              <p className="px-5 pb-5 text-[15px] leading-relaxed text-[#4A5578]">{faq.answer}</p>
            </details>
          ))}
        </div>
      </div>
    </section>
  )
}
