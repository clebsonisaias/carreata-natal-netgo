import { SITE_CONFIG } from '../data/carreata'
import { NetgoMark } from './Navbar'

export function Footer() {
  return (
    <footer className="bg-[#031E5C] pb-20 pt-12 text-white">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="flex flex-col justify-between gap-8 md:flex-row md:items-start">
          <div className="max-w-sm">
            <NetgoMark variant="footer" />
            <p className="mt-4 text-sm leading-relaxed text-[#DBE6FF]">
              {SITE_CONFIG.campaignTitle} {SITE_CONFIG.editionYear} — levando luz, música e a melhor internet da sua vida pelas avenidas da Grande Natal.
            </p>
            <p className="mt-3 text-sm font-semibold text-[#FF5E10]">
              {SITE_CONFIG.hashtag}
            </p>
          </div>

          <div className="grid grid-cols-1 gap-6 sm:grid-cols-2">
            <div>
              <h4 className="text-sm font-semibold text-white">
                Agenda das noites
              </h4>
              <ul className="mt-2.5 space-y-1.5 text-sm text-[#DBE6FF]">
                {SITE_CONFIG.cities.map((city) => (
                  <li key={city.id}>
                    <span className="font-semibold text-white">{city.shortName}:</span>{' '}
                    {city.shortDate}, {city.timeWindow}
                  </li>
                ))}
              </ul>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-white">
                Canais Netgo
              </h4>
              <ul className="mt-2.5 space-y-1.5 text-sm text-[#DBE6FF]">
                <li>
                  Instagram:{' '}
                  <a
                    href="https://instagram.com/netgobr"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-white/30 underline-offset-2 transition hover:text-white"
                  >
                    {SITE_CONFIG.contactInstagram}
                  </a>
                </li>
                <li>
                  WhatsApp / Atendimento:{' '}
                  <a
                    href="https://wa.me/558431902360"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="underline decoration-white/30 underline-offset-2 transition hover:text-white"
                  >
                    {SITE_CONFIG.contactPhone}
                  </a>
                </li>
              </ul>
            </div>
          </div>
        </div>

        <div className="mt-10 flex flex-col justify-between gap-3 border-t border-white/15 pt-6 text-xs text-[#CBD8F6] sm:flex-row sm:items-center">
          <p>
            {SITE_CONFIG.brandName} Telecom — {SITE_CONFIG.campaignTitle}
          </p>
          <p>Natal, Macaíba e São Gonçalo do Amarante · RN</p>
        </div>
      </div>
    </footer>
  )
}
