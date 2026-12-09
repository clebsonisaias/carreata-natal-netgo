import { ChevronLeft, ChevronRight, Expand, X } from 'lucide-react'
import { useCallback, useEffect, useState } from 'react'
import { SITE_CONFIG } from '../data/carreata'

export function GallerySection() {
  const photos = SITE_CONFIG.galleryPhotos
  const [selectedIndex, setSelectedIndex] = useState<number | null>(null)

  const closeModal = useCallback(() => {
    setSelectedIndex(null)
  }, [])

  const showPrev = useCallback(() => {
    setSelectedIndex((prev) =>
      prev === null ? null : (prev - 1 + photos.length) % photos.length,
    )
  }, [photos.length])

  const showNext = useCallback(() => {
    setSelectedIndex((prev) =>
      prev === null ? null : (prev + 1) % photos.length,
    )
  }, [photos.length])

  useEffect(() => {
    if (selectedIndex === null) {
      return
    }
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        closeModal()
      } else if (event.key === 'ArrowLeft') {
        showPrev()
      } else if (event.key === 'ArrowRight') {
        showNext()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [selectedIndex, closeModal, showPrev, showNext])

  const activePhoto = selectedIndex !== null ? photos[selectedIndex] : null

  return (
    <section
      id="fotos"
      className="border-t border-slate-200 bg-[#F4F7FC] py-16 sm:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="max-w-2xl">
          <h2 className="font-display text-3xl font-semibold tracking-tight text-[#04379E] sm:text-4xl">
            Registros reais da nossa carreata
          </h2>
          <p className="mt-3 text-base leading-relaxed text-[#475569]">
            Papai Noel, Mamãe Noel e o carro iluminado da Netgo levando alegria pelos bairros. Compartilhe sua foto usando{' '}
            <span className="font-semibold text-[#FF5E10]">
              {SITE_CONFIG.hashtag}
            </span>
            .
          </p>
        </div>

        <div className="mt-8 grid grid-cols-1 gap-5 sm:grid-cols-3">
          {photos.map((photo, index) => (
            <button
              key={photo.id}
              type="button"
              onClick={() => setSelectedIndex(index)}
              className="group relative aspect-[4/5] w-full overflow-hidden rounded-2xl border border-slate-200 bg-[#031E5C] text-left shadow-[0_14px_34px_rgba(4,55,158,0.12)] transition-colors hover:border-[#FF5E10]"
            >
              <img
                src={photo.src}
                alt={photo.alt}
                loading="lazy"
                style={{ objectPosition: photo.objectPosition }}
                className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
              />

              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-t from-[#031E5C]/95 via-[#031E5C]/20 to-transparent"
              />

              <span
                aria-hidden="true"
                className="absolute right-3 top-3 inline-flex h-8 w-8 items-center justify-center rounded-full border border-white/25 bg-white/90 text-[#04379E] opacity-90 shadow-sm transition-opacity group-hover:opacity-100"
              >
                <Expand className="h-3.5 w-3.5" />
              </span>

              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-5">
                <p className="text-sm font-medium leading-snug text-white">
                  {photo.caption}
                </p>
              </div>
            </button>
          ))}
        </div>
      </div>

      {activePhoto && selectedIndex !== null && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={activePhoto.caption}
          onClick={closeModal}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#031E5C]/90 p-4 backdrop-blur-sm"
        >
          <div
            onClick={(event) => event.stopPropagation()}
            className="relative flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-white/20 bg-[#04379E] shadow-2xl"
          >
            <div className="flex items-center justify-between border-b border-white/15 px-4 py-3">
              <span className="text-xs font-medium text-[#DBE6FF]">
                Foto {selectedIndex + 1} de {photos.length}
              </span>
              <button
                type="button"
                onClick={closeModal}
                aria-label="Fechar foto"
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-white/20 bg-[#031E5C] text-white hover:border-[#FF5E10]"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative flex min-h-0 flex-1 items-center justify-center bg-[#031E5C] p-2 sm:p-4">
              <img
                src={activePhoto.src}
                alt={activePhoto.alt}
                className="max-h-[72vh] w-auto rounded-lg object-contain"
              />

              <button
                type="button"
                onClick={showPrev}
                aria-label="Foto anterior"
                className="absolute left-3 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-[#04379E]/90 p-2 text-white shadow-lg hover:border-[#FF5E10]"
              >
                <ChevronLeft className="h-5 w-5" />
              </button>

              <button
                type="button"
                onClick={showNext}
                aria-label="Próxima foto"
                className="absolute right-3 top-1/2 -translate-y-1/2 rounded-full border border-white/25 bg-[#04379E]/90 p-2 text-white shadow-lg hover:border-[#FF5E10]"
              >
                <ChevronRight className="h-5 w-5" />
              </button>
            </div>

            <div className="border-t border-white/15 px-4 py-3 text-sm text-white">
              {activePhoto.caption}
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
