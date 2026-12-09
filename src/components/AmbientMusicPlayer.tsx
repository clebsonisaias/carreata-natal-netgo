import { useEffect, useRef, useState } from 'react'
import { Music, SlidersHorizontal, Volume2, VolumeX } from 'lucide-react'

type MusicStatus = 'playing' | 'waiting' | 'paused'

const AUDIO_SRC = '/audio/a-magia-do-natal-conecta-a-gente.mp3'
const DEFAULT_VOLUME = 0.18
const MUTED_KEY = 'netgo_music_muted'

function readInitialMuted(): boolean {
  try {
    return sessionStorage.getItem(MUTED_KEY) === '1'
  } catch {
    return false
  }
}

function writeMutedPreference(muted: boolean): void {
  try {
    if (muted) {
      sessionStorage.setItem(MUTED_KEY, '1')
    } else {
      sessionStorage.removeItem(MUTED_KEY)
    }
  } catch {
    // Ignore storage failures
  }
}

export function AmbientMusicPlayer() {
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const containerRef = useRef<HTMLDivElement | null>(null)
  const [status, setStatus] = useState<MusicStatus>(() =>
    readInitialMuted() ? 'paused' : 'waiting',
  )
  const [volume, setVolume] = useState<number>(DEFAULT_VOLUME)
  const [showSlider, setShowSlider] = useState(false)

  useEffect(() => {
    const audio = audioRef.current
    if (!audio) {
      return
    }
    audio.volume = volume
  }, [volume])

  useEffect(() => {
    const audio = audioRef.current
    if (!audio || readInitialMuted()) {
      return
    }

    let cancelled = false
    let listenersAttached = false

    const removeUnlockListeners = () => {
      if (!listenersAttached) {
        return
      }
      listenersAttached = false
      window.removeEventListener('pointerdown', handleFirstInteraction, true)
      window.removeEventListener('keydown', handleFirstInteraction, true)
      window.removeEventListener('touchstart', handleFirstInteraction, true)
    }

    const handleFirstInteraction = (event: Event) => {
      if (cancelled || readInitialMuted()) {
        removeUnlockListeners()
        return
      }
      if (
        event.target instanceof Node &&
        containerRef.current?.contains(event.target)
      ) {
        return
      }
      audio.volume = volume
      void audio
        .play()
        .then(() => {
          if (!cancelled) {
            setStatus('playing')
            removeUnlockListeners()
          }
        })
        .catch(() => {
          // Keep listeners active until a valid audio-unlocking gesture succeeds
        })
    }

    const attachUnlockListeners = () => {
      if (listenersAttached) {
        return
      }
      listenersAttached = true
      window.addEventListener('pointerdown', handleFirstInteraction, {
        capture: true,
        passive: true,
      })
      window.addEventListener('keydown', handleFirstInteraction, {
        capture: true,
        passive: true,
      })
      window.addEventListener('touchstart', handleFirstInteraction, {
        capture: true,
        passive: true,
      })
    }

    audio.volume = DEFAULT_VOLUME
    void audio
      .play()
      .then(() => {
        if (!cancelled) {
          setStatus('playing')
        }
      })
      .catch(() => {
        if (!cancelled) {
          setStatus('waiting')
          attachUnlockListeners()
        }
      })

    return () => {
      cancelled = true
      removeUnlockListeners()
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const handleTogglePlay = async () => {
    const audio = audioRef.current
    if (!audio) {
      return
    }

    if (status === 'playing' && !audio.paused) {
      audio.pause()
      writeMutedPreference(true)
      setStatus('paused')
      setShowSlider(false)
      return
    }

    writeMutedPreference(false)
    audio.volume = volume
    try {
      await audio.play()
      setStatus('playing')
    } catch {
      setStatus('waiting')
    }
  }

  return (
    <div
      ref={containerRef}
      className="fixed bottom-4 right-4 z-[45] flex items-center gap-1.5 rounded-full border border-white/15 bg-[#031E5C]/92 px-3 py-2 text-white shadow-[0_12px_32px_rgba(3,18,56,0.45)] backdrop-blur-md"
    >
      <audio ref={audioRef} src={AUDIO_SRC} loop preload="auto" />

      <button
        type="button"
        onClick={() => void handleTogglePlay()}
        aria-pressed={status === 'playing'}
        aria-label={
          status === 'playing'
            ? 'Pausar música de Natal'
            : 'Tocar música A Magia do Natal Conecta a Gente'
        }
        className="flex cursor-pointer items-center gap-2 rounded-full pr-1 text-left transition hover:opacity-90"
      >
        {status === 'playing' ? (
          <>
            <span className="flex h-3.5 items-end gap-0.5" aria-hidden="true">
              <span className="music-bar-1 h-3 w-0.5 rounded-full bg-[#FF5E10]" />
              <span className="music-bar-2 h-3.5 w-0.5 rounded-full bg-[#FF5E10]" />
              <span className="music-bar-3 h-2.5 w-0.5 rounded-full bg-[#FF5E10]" />
            </span>
            <span className="hidden text-xs font-semibold text-white sm:inline">
              A Magia do Natal
            </span>
            <span className="text-xs font-semibold text-white sm:hidden">
              Música
            </span>
            <Volume2 className="h-3.5 w-3.5 text-white/80" aria-hidden="true" />
          </>
        ) : status === 'waiting' ? (
          <>
            <span className="relative flex h-2.5 w-2.5" aria-hidden="true">
              <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-[#FF5E10] opacity-75" />
              <span className="relative inline-flex h-2.5 w-2.5 rounded-full bg-[#FF5E10]" />
            </span>
            <span className="text-xs font-semibold text-white">
              Ativar música
            </span>
            <Music className="h-3.5 w-3.5 text-[#FF5E10]" aria-hidden="true" />
          </>
        ) : (
          <>
            <VolumeX className="h-3.5 w-3.5 text-white/70" aria-hidden="true" />
            <span className="hidden text-xs font-medium text-white/75 sm:inline">
              Música pausada
            </span>
            <span className="text-xs font-medium text-white/75 sm:hidden">
              Mudo
            </span>
          </>
        )}
      </button>

      {status === 'playing' ? (
        <div className="flex items-center gap-1.5 border-l border-white/15 pl-1.5">
          {showSlider ? (
            <input
              type="range"
              min={0.05}
              max={0.7}
              step={0.05}
              value={volume}
              onChange={(e) => setVolume(Number(e.target.value))}
              aria-label="Volume da música"
              className="h-1.5 w-16 cursor-pointer accent-[#FF5E10]"
            />
          ) : null}
          <button
            type="button"
            onClick={() => setShowSlider((prev) => !prev)}
            aria-expanded={showSlider}
            aria-label="Ajustar volume da música"
            className="flex h-6 w-6 cursor-pointer items-center justify-center rounded-full text-white/75 transition hover:bg-white/10 hover:text-white"
          >
            <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </div>
  )
}
