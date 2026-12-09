import { Menu, X } from 'lucide-react'
import { useState } from 'react'
import { SITE_CONFIG } from '../data/carreata'

interface NetgoMarkProps {
  variant?: 'default' | 'footer'
}

export function NetgoMark({ variant = 'default' }: NetgoMarkProps) {
  if (variant === 'footer') {
    return (
      <span className="inline-flex items-center gap-3">
        <span className="inline-flex items-center rounded-xl bg-white px-3 py-1.5 shadow-sm">
          <img
            src="/logo-netgo.png"
            alt="Netgo"
            className="h-7 w-auto sm:h-8"
          />
        </span>
        <span className="rounded-full border border-white/25 bg-white/10 px-2.5 py-1 text-xs font-semibold text-white">
          Natal {SITE_CONFIG.editionYear}
        </span>
      </span>
    )
  }

  return (
    <span className="inline-flex items-center gap-2.5">
      <img
        src="/logo-netgo.png"
        alt="Netgo"
        className="h-8 w-auto sm:h-9"
      />
      <span className="rounded-full bg-[#04379E]/10 px-2.5 py-0.5 text-xs font-semibold text-[#04379E]">
        Natal {SITE_CONFIG.editionYear}
      </span>
    </span>
  )
}

export function Navbar() {
  const [menuOpen, setMenuOpen] = useState(false)

  const handleLinkClick = () => {
    setMenuOpen(false)
  }

  return (
    <header className="fixed inset-x-0 top-0 z-50 border-b border-slate-200/90 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex max-w-6xl items-center justify-between px-4 py-3 sm:px-6">
        <a
          href="#topo"
          className="rounded-lg py-1"
          aria-label="Início da Carreata de Natal Netgo"
        >
          <NetgoMark />
        </a>

        <nav className="hidden items-center gap-7 md:flex" aria-label="Navegação principal">
          <a
            href="#roteiro"
            className="text-sm font-semibold text-[#0B1B3B] transition-colors hover:text-[#FF5E10]"
          >
            Roteiro e mapa
          </a>
          <a
            href="#fotos"
            className="text-sm font-semibold text-[#0B1B3B] transition-colors hover:text-[#FF5E10]"
          >
            Fotos
          </a>
          <a
            href="#atracoes"
            className="text-sm font-semibold text-[#0B1B3B] transition-colors hover:text-[#FF5E10]"
          >
            Atrações
          </a>
          <a
            href="#duvidas"
            className="text-sm font-semibold text-[#0B1B3B] transition-colors hover:text-[#FF5E10]"
          >
            Dúvidas
          </a>
          <a
            href="#roteiro"
            className="rounded-full bg-[#FF5E10] px-5 py-2 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-[#E54E05]"
          >
            Ver mapa
          </a>
        </nav>

        <button
          type="button"
          onClick={() => setMenuOpen((prev) => !prev)}
          className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-[#F4F7FC] text-[#04379E] md:hidden"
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
          aria-label="Navegação móvel"
          className="border-t border-slate-200 bg-white px-4 pb-5 pt-3 md:hidden"
        >
          <div className="flex flex-col gap-2">
            <a
              href="#roteiro"
              onClick={handleLinkClick}
              className="rounded-lg px-2 py-2 text-sm font-semibold text-[#0B1B3B] hover:bg-[#F4F7FC] hover:text-[#FF5E10]"
            >
              Roteiro e mapa
            </a>
            <a
              href="#fotos"
              onClick={handleLinkClick}
              className="rounded-lg px-2 py-2 text-sm font-semibold text-[#0B1B3B] hover:bg-[#F4F7FC] hover:text-[#FF5E10]"
            >
              Fotos
            </a>
            <a
              href="#atracoes"
              onClick={handleLinkClick}
              className="rounded-lg px-2 py-2 text-sm font-semibold text-[#0B1B3B] hover:bg-[#F4F7FC] hover:text-[#FF5E10]"
            >
              Atrações
            </a>
            <a
              href="#duvidas"
              onClick={handleLinkClick}
              className="rounded-lg px-2 py-2 text-sm font-semibold text-[#0B1B3B] hover:bg-[#F4F7FC] hover:text-[#FF5E10]"
            >
              Dúvidas
            </a>
            <a
              href="#roteiro"
              onClick={handleLinkClick}
              className="mt-1 inline-flex items-center justify-center rounded-full bg-[#FF5E10] px-4 py-2.5 text-sm font-semibold text-white hover:bg-[#E54E05]"
            >
              Ver mapa
            </a>
          </div>
        </nav>
      )}
    </header>
  )
}
