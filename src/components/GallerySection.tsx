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
    <section id="fotos" className="scroll-mt-16 bg-[#081A47]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 py-12 sm:px-6 sm:py-[88px]">
        <div className="flex flex-wrap items-end justify-between gap-4">
          <div className="flex max-w-[600px] flex-col gap-2 sm:gap-3">
            <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#F7A21B] sm:text-[13px]">
              Registros reais
            </span>
            <h2 className="text-[32px] font-semibold leading-[1.06] text-white sm:text-5xl">
              Noites que viram lembrança
            </h2>
          </div>
          <p className="max-w-[380px] text-[#C9D2EE]">
            Compartilhe a sua foto com{' '}
            <strong className="text-white">{SITE_CONFIG.hashtag}</strong> e marque{' '}
            <strong className="text-white">{SITE_CONFIG.contactInstagram}</strong>.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-[repeat(auto-fit,minmax(280px,1fr))]">
          {photos.map((photo, index) => (
            <figure key={photo.id} className="flex flex-col gap-3">
              <button
                type="button"
                onClick={() => setSelectedIndex(index)}
                aria-label={`Ampliar foto: ${photo.caption}`}
                className="group relative aspect-[4/5] w-full overflow-hidden rounded-[20px] bg-[#16357A]"
              >
                <img
                  src={photo.src}
                  alt={photo.alt}
                  loading="lazy"
                  style={{ objectPosition: photo.objectPosition }}
                  className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                />
                <span
                  aria-hidden="true"
                  className="absolute right-3 top-3 inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#081A47]/80 text-white opacity-90 transition-opacity group-hover:opacity-100"
                >
                  <Expand className="h-4 w-4" />
                </span>
              </button>
              <figcaption className="text-sm text-[#C9D2EE]">{photo.caption}</figcaption>
            </figure>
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
