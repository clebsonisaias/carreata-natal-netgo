import { useEffect, useRef, useState } from 'react'
import { SITE_CONFIG } from '../data/carreata'

// Link de post (instagram.com/p/…, /reel/…, /tv/…, com ou sem @ no caminho) → endereço do embed oficial
function toEmbedUrl(url: string): string | null {
  const match = url.match(/instagram\.com\/(?:[\w.]+\/)?(p|reel|tv)\/([\w-]+)/)
  return match ? `https://www.instagram.com/${match[1]}/${match[2]}/embed/` : null
}

export function InstagramMuralSection() {
  // Posts escolhidos pela equipe no app do GPS (servidor, /api/mural)
  const [postUrls, setPostUrls] = useState<string[]>([])
  const embeds = postUrls.map(toEmbedUrl).filter((url): url is string => url !== null)

  useEffect(() => {
    const controller = new AbortController()
    fetch('/api/mural', { signal: controller.signal })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { posts?: { url?: unknown }[] } | null) => {
        const urls = (data?.posts ?? []).map((p) => p.url).filter((u): u is string => typeof u === 'string')
        setPostUrls(urls)
      })
      .catch(() => {})
    return () => controller.abort()
  }, [])
  const listRef = useRef<HTMLUListElement | null>(null)

  // O embed avisa a própria altura ({type:'MEASURE', details:{height}}); sem isso o post fica cortado
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (event.origin !== 'https://www.instagram.com' || typeof event.data !== 'string') return
      let data: { type?: string; details?: { height?: unknown } }
      try {
        data = JSON.parse(event.data)
      } catch {
        return
      }
      const height = data.details?.height
      if (data.type !== 'MEASURE' || typeof height !== 'number' || height <= 0) return
      const frame = [...(listRef.current?.querySelectorAll('iframe') ?? [])].find(
        (f) => f.contentWindow === event.source,
      )
      if (frame) frame.style.height = `${Math.ceil(height)}px`
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  if (embeds.length === 0) return null

  return (
    <section id="mural" className="scroll-mt-16 bg-[#081A47]">
      <div className="mx-auto flex max-w-[1200px] flex-col gap-8 px-4 pb-12 sm:px-6 sm:pb-[88px]">
        <div className="flex max-w-[600px] flex-col gap-2 sm:gap-3">
          <span className="text-xs font-extrabold uppercase tracking-[0.08em] text-[#F7A21B] sm:text-[13px]">
            Mural da comunidade
          </span>
          <h2 className="text-[32px] font-semibold leading-[1.06] text-white sm:text-5xl">
            Quem marcou {SITE_CONFIG.hashtag}
          </h2>
          <p className="text-[#C9D2EE]">
            Posts de quem viu a carreata passar. Poste com a hashtag e marque{' '}
            <strong className="text-white">{SITE_CONFIG.contactInstagram}</strong> para aparecer aqui.
          </p>
        </div>

        <ul ref={listRef} className="grid grid-cols-1 gap-5 sm:grid-cols-[repeat(auto-fill,minmax(300px,1fr))]">
          {embeds.map((src, index) => (
            <li key={src} className="self-start overflow-hidden rounded-[20px] bg-white">
              <iframe
                src={src}
                title={`Post ${index + 1} com ${SITE_CONFIG.hashtag} no Instagram`}
                loading="lazy"
                className="block h-[560px] w-full border-0"
              />
            </li>
          ))}
        </ul>
      </div>
    </section>
  )
}
