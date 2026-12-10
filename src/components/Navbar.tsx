import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { SITE_CONFIG } from '../data/carreata'

export function NetgoMark() {
  return (
    <span className="inline-flex items-center gap-3">
      <img src="/logo-netgo.png" alt="Netgo" className="h-8 w-auto sm:h-9" />
      <span className="text-xs font-bold uppercase tracking-[0.06em] text-[#F7A21B]">
        Natal {SITE_CONFIG.editionYear}
      </span>
    </span>
  )
}

const LINKS = [
  { href: '#roteiro', label: 'Roteiro' },
  { href: '#fotos', label: 'Fotos' },
  { href: '#atracoes', label: 'Atrações' },
  { href: '#duvidas', label: 'Dúvidas' },
]

const CTA_CLASS =
  'inline-flex min-h-11 items-center justify-center rounded-full bg-[#F07A10] px-5 text-[15px] font-extrabold text-[#081A47] transition-colors hover:bg-[#F7A21B]'

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)
  const close = () => setMenuOpen(false)

  return (
    <header className="sticky top-0 z-40 border-b border-white/[0.08] bg-[#081A47]/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-[1200px] items-center justify-between gap-4 px-4 py-3 sm:px-6">
        <a href="#topo" className="rounded-lg py-1" aria-label="Início da Carreata de Natal Netgo">
          <NetgoMark />
        </a>

        <nav className="hidden items-center gap-6 md:flex" aria-label="Seções">
          {LINKS.map((link) => (
            <a
              key={link.href}
              href={link.href}
              className="text-[15px] font-semibold text-[#DCE3F7] transition-colors hover:text-[#F7A21B]"
            >
              {link.label}
            </a>
          ))}
          <a href="#roteiro" className={CTA_CLASS}>
            Onde está o Noel?
          </a>
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex h-11 w-11 items-center justify-center rounded-xl border-[1.5px] border-[#2A3A6B] text-white md:hidden"
          aria-expanded={menuOpen}
          aria-controls="mobile-nav"
          aria-label={menuOpen ? 'Fechar menu' : 'Abrir menu'}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav
          id="mobile-nav"
          aria-label="Seções"
          className="border-t border-white/[0.08] px-4 pb-5 pt-2 md:hidden"
        >
          <div className="flex flex-col gap-1">
            {LINKS.map((link) => (
              <a
                key={link.href}
                href={link.href}
                onClick={close}
                className="flex min-h-11 items-center rounded-lg px-2 text-base font-semibold text-[#DCE3F7] hover:bg-white/5 hover:text-[#F7A21B]"
              >
                {link.label}
              </a>
            ))}
            <a href="#roteiro" onClick={close} className={`mt-2 ${CTA_CLASS}`}>
              Onde está o Noel?
            </a>
          </div>
        </nav>
      )}
    </header>
  )
}
