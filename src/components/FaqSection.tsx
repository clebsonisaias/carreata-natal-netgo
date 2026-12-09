import { ChevronDown, ShieldCheck } from 'lucide-react'
import { useState } from 'react'
import { SITE_CONFIG } from '../data/carreata'

export function FaqSection() {
  const [openFaqId, setOpenFaqId] = useState<string | null>(
    SITE_CONFIG.faqs[0]?.id ?? null,
  )

  const toggleFaq = (id: string) => {
    setOpenFaqId((prev) => (prev === id ? null : id))
  }

  return (
    <section
      id="duvidas"
      className="border-t border-slate-200 bg-white py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid grid-cols-1 gap-10 lg:grid-cols-12">
          {/* Family guide */}
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl font-semibold tracking-tight text-[#04379E] sm:text-4xl">
              Guia para curtir com a família
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#475569]">
              Alguns cuidados simples ajudam todo mundo a aproveitar a passagem da carreata com tranquilidade.
            </p>

            <ul className="mt-6 space-y-3.5">
              {SITE_CONFIG.familyTips.map((tip) => (
                <li
                  key={tip.id}
                  className="flex items-start gap-3 rounded-xl border border-slate-200 bg-[#F4F7FC] p-4"
                >
                  <ShieldCheck
                    className="mt-0.5 h-5 w-5 shrink-0 text-[#FF5E10]"
                    aria-hidden="true"
                  />
                  <div>
                    <p className="text-sm font-semibold text-[#04379E]">
                      {tip.title}
                    </p>
                    <p className="mt-1 text-sm leading-relaxed text-[#475569]">
                      {tip.detail}
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          </div>

          {/* Accessible FAQ accordion */}
          <div className="lg:col-span-7">
            <h3 className="font-display text-2xl font-semibold text-[#04379E]">
              Perguntas frequentes
            </h3>

            <div className="mt-5 space-y-3">
              {SITE_CONFIG.faqs.map((faq) => {
                const isOpen = openFaqId === faq.id
                const panelId = `faq-panel-${faq.id}`
                const buttonId = `faq-btn-${faq.id}`

                return (
                  <div
                    key={faq.id}
                    className="overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xs"
                  >
                    <button
                      id={buttonId}
                      type="button"
                      aria-expanded={isOpen}
                      aria-controls={panelId}
                      onClick={() => toggleFaq(faq.id)}
                      className="flex w-full items-center justify-between gap-4 px-5 py-4 text-left transition-colors hover:bg-[#F4F7FC]"
                    >
                      <span className="text-sm font-semibold text-[#04379E] sm:text-base">
                        {faq.question}
                      </span>
                      <ChevronDown
                        className={`h-5 w-5 shrink-0 text-[#FF5E10] transition-transform duration-200 ${
                          isOpen ? 'rotate-180' : ''
                        }`}
                        aria-hidden="true"
                      />
                    </button>

                    {isOpen && (
                      <div
                        id={panelId}
                        role="region"
                        aria-labelledby={buttonId}
                        className="border-t border-slate-200 bg-[#F4F7FC]/55 px-5 pb-4 pt-3 text-sm leading-relaxed text-[#334155]"
                      >
                        {faq.answer}
                      </div>
                    )}
                  </div>
                )
              })}
            </div>
          </div>
        </div>
      </div>
    </section>
  )
}
