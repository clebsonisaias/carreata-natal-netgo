import { SITE_CONFIG } from '../data/carreata'

export function Footer() {
  return (
    <footer className="border-t border-white/[0.08] bg-[#081A47] pb-24 text-[#B8C3E6]">
      <div className="mx-auto flex max-w-[1200px] flex-wrap items-center justify-between gap-6 px-4 pt-12 sm:px-6">
        <div className="flex flex-col gap-3">
          <img src="/logo-netgo.png" alt="Netgo" className="h-8 w-auto self-start" />
          <span className="text-sm">
            {SITE_CONFIG.brandName} Telecom · Natal, Macaíba e São Gonçalo do Amarante
          </span>
          <span className="flex flex-wrap gap-x-5 gap-y-1 text-sm">
            <a
              href="https://instagram.com/netgobr"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#DCE3F7] underline decoration-white/30 underline-offset-2 hover:text-white"
            >
              {SITE_CONFIG.contactInstagram}
            </a>
            <a
              href="https://wa.me/558431902360"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#DCE3F7] underline decoration-white/30 underline-offset-2 hover:text-white"
            >
              WhatsApp {SITE_CONFIG.contactPhone}
            </a>
          </span>
        </div>
        <a
          href="https://netgo.net.br"
          className="inline-flex min-h-12 items-center rounded-full bg-[#F7A21B] px-6 font-extrabold text-[#081A47] transition-colors hover:bg-[#F07A10]"
        >
          Conheça a fibra Netgo
        </a>
      </div>
    </footer>
  )
}
