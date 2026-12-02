import { useEffect, useRef, useState } from 'react'
import { AudioTrack } from '@shared/types'
import { PAD_KEYS } from './padKeys'
import {
  CHORD_QUALITIES,
  ChordQualityId,
  PAD_FADE_OUT_SECONDS,
  PAD_SOUNDS,
  REVERB_SECONDS,
  WorshipPadEngine,
  chordFadeSeconds,
  formatChordSymbol
} from './worshipPads'

export type PadMode = 'single' | 'progression'

export interface ProgressionChord {
  id: string
  rootKey: string
  quality: ChordQualityId
  beats: number
}

export const MIN_PAD_BPM = 40
export const MAX_PAD_BPM = 180
export const DEFAULT_PAD_BPM = 72
export const BEATS_PER_CHORD_OPTIONS = [1, 2, 3, 4, 6, 8] as const

const MAX_PROGRESSION_CHORDS = 16

function clampBpm(bpm: number): number {
  if (!Number.isFinite(bpm)) return DEFAULT_PAD_BPM
  return Math.max(MIN_PAD_BPM, Math.min(MAX_PAD_BPM, Math.round(bpm)))
}

function clampBeats(beats: number): number {
  if (!Number.isFinite(beats)) return 4
  return Math.max(1, Math.min(16, Math.round(beats)))
}

/** Playback belongs to the operator session, independent of menus and drawers. */
export function useOperatorAudio() {
  const [audioError, setAudioError] = useState('')
  const [padMode, setPadMode] = useState<PadMode>('single')
  const [activePadKey, setActivePadKey] = useState<string | null>(null)
  const [padSoundId, setPadSoundId] = useState(PAD_SOUNDS[0].id)
  const [playingTrackId, setPlayingTrackId] = useState<number | null>(null)
  const [volume, setVolume] = useState(0.55)

  const [progressionChords, setProgressionChords] = useState<ProgressionChord[]>([])
  const [builderQuality, setBuilderQuality] = useState<ChordQualityId>('maj')
  const [builderBeats, setBuilderBeats] = useState<number>(4)
  const [progressionBpm, setProgressionBpm] = useState<number>(DEFAULT_PAD_BPM)
  const [progressionPlaying, setProgressionPlaying] = useState(false)
  const [activeChordIndex, setActiveChordIndex] = useState(0)
  const [activeChordBeat, setActiveChordBeat] = useState(1)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const padEngineRef = useRef<WorshipPadEngine | null>(null)
  const activePadRef = useRef<string | null>(null)
  const padSoundIdRef = useRef(PAD_SOUNDS[0].id)
  const padRequestRef = useRef(0)

  const progressionChordsRef = useRef<ProgressionChord[]>([])
  const progressionBpmRef = useRef(DEFAULT_PAD_BPM)
  const progressionPlayingRef = useRef(false)
  const activeChordIndexRef = useRef(0)
  const elapsedBeatsRef = useRef(0)
  const lastTickMsRef = useRef(0)
  const progressionTimerRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const chordIdCounterRef = useRef(0)

  const htmlAudioRef = useRef<HTMLAudioElement | null>(null)
  const trackFadeRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [playingTrackTitle, setPlayingTrackTitle] = useState('')
  const cancelTrackFade = (): void => { if (trackFadeRef.current) clearInterval(trackFadeRef.current); trackFadeRef.current = null }

  const cancelProgressionTimer = (): void => {
    if (progressionTimerRef.current) {
      clearInterval(progressionTimerRef.current)
      progressionTimerRef.current = null
    }
    progressionPlayingRef.current = false
    setProgressionPlaying(false)
    setActiveChordBeat(1)
  }

  const stopAmbientPadSmoothly = (): void => {
    padRequestRef.current++
    cancelProgressionTimer()
    padEngineRef.current?.stop()
    activePadRef.current = null
    setActivePadKey(null)
  }

  const ensureAudioEngine = async (): Promise<WorshipPadEngine> => {
    const ctx = audioCtxRef.current || new AudioContext()
    audioCtxRef.current = ctx
    if (!padEngineRef.current) padEngineRef.current = new WorshipPadEngine(ctx, volume)
    if (ctx.state === 'suspended') await ctx.resume()
    return padEngineRef.current
  }

  const startPad = async (keyName: string, rootFreq: number, soundId: string): Promise<void> => {
    const request = ++padRequestRef.current
    cancelProgressionTimer()
    setAudioError('')
    try {
      const engine = await ensureAudioEngine()
      if (request !== padRequestRef.current) return
      engine.play(rootFreq, PAD_SOUNDS.find((sound) => sound.id === soundId) ?? PAD_SOUNDS[0])
      activePadRef.current = keyName
      setActivePadKey(keyName)
    } catch {
      if (request !== padRequestRef.current) return
      stopAmbientPadSmoothly()
      setAudioError('Audio could not start. Check your audio output and try again.')
    }
  }

  const triggerChordStep = async (chord: ProgressionChord, soundId: string, bpm: number): Promise<void> => {
    const request = ++padRequestRef.current
    setAudioError('')
    try {
      const engine = await ensureAudioEngine()
      if (request !== padRequestRef.current) return
      const keyInfo = PAD_KEYS.find((item) => item.key === chord.rootKey) ?? PAD_KEYS[0]
      const quality = CHORD_QUALITIES.find((item) => item.id === chord.quality) ?? CHORD_QUALITIES[0]
      const sound = PAD_SOUNDS.find((item) => item.id === soundId) ?? PAD_SOUNDS[0]
      engine.play(keyInfo.freq, sound, {
        intervals: quality.intervals,
        fadeSeconds: chordFadeSeconds(bpm, chord.beats)
      })
    } catch {
      if (request !== padRequestRef.current) return
      stopAmbientPadSmoothly()
      setAudioError('Audio could not start. Check your audio output and try again.')
    }
  }

  const startProgression = (startIndex = 0): void => {
    const chords = progressionChordsRef.current
    if (chords.length === 0) return
    if (progressionTimerRef.current) {
      clearInterval(progressionTimerRef.current)
      progressionTimerRef.current = null
    }
    activePadRef.current = null
    setActivePadKey(null)

    const safeIndex = ((startIndex % chords.length) + chords.length) % chords.length
    progressionPlayingRef.current = true
    setProgressionPlaying(true)
    activeChordIndexRef.current = safeIndex
    setActiveChordIndex(safeIndex)
    elapsedBeatsRef.current = 0
    setActiveChordBeat(1)
    lastTickMsRef.current = performance.now()

    void triggerChordStep(chords[safeIndex], padSoundIdRef.current, progressionBpmRef.current)

    progressionTimerRef.current = setInterval(() => {
      if (!progressionPlayingRef.current) {
        cancelProgressionTimer()
        return
      }
      const currentChords = progressionChordsRef.current
      if (currentChords.length === 0) {
        stopAmbientPadSmoothly()
        return
      }
      const now = performance.now()
      const dtSeconds = Math.max(0, Math.min(0.5, (now - lastTickMsRef.current) / 1000))
      lastTickMsRef.current = now

      if (activeChordIndexRef.current >= currentChords.length) {
        activeChordIndexRef.current = 0
        setActiveChordIndex(0)
      }
      const currentChord = currentChords[activeChordIndexRef.current]
      const targetBeats = Math.max(1, currentChord.beats)
      elapsedBeatsRef.current += dtSeconds * (progressionBpmRef.current / 60)

      if (elapsedBeatsRef.current >= targetBeats) {
        elapsedBeatsRef.current = Math.min(0.25, elapsedBeatsRef.current - targetBeats)
        const nextIndex = (activeChordIndexRef.current + 1) % currentChords.length
        const nextChord = currentChords[nextIndex]
        const sameVoicing =
          nextChord.rootKey === currentChord.rootKey && nextChord.quality === currentChord.quality
        activeChordIndexRef.current = nextIndex
        setActiveChordIndex(nextIndex)
        setActiveChordBeat(1)
        if (!sameVoicing) {
          void triggerChordStep(nextChord, padSoundIdRef.current, progressionBpmRef.current)
        }
      } else {
        const beat = Math.min(targetBeats, Math.floor(elapsedBeatsRef.current) + 1)
        setActiveChordBeat((prev) => (prev === beat ? prev : beat))
      }
    }, 40)
  }

  const toggleProgressionPlayback = (): void => {
    if (progressionPlayingRef.current) {
      stopAmbientPadSmoothly()
    } else {
      startProgression(0)
    }
  }

  const jumpToProgressionChord = (index: number): void => {
    if (index < 0 || index >= progressionChordsRef.current.length) return
    if (progressionPlayingRef.current) {
      startProgression(index)
    } else {
      activeChordIndexRef.current = index
      setActiveChordIndex(index)
    }
  }

  const togglePadKey = (keyName: string, rootFreq: number): void => {
    if (!progressionPlayingRef.current && activePadRef.current === keyName) {
      stopAmbientPadSmoothly()
    } else {
      void startPad(keyName, rootFreq, padSoundIdRef.current)
    }
  }

  const changePadSound = (soundId: string): void => {
    padSoundIdRef.current = soundId
    setPadSoundId(soundId)
    if (progressionPlayingRef.current) {
      const currentChord = progressionChordsRef.current[activeChordIndexRef.current]
      if (currentChord) void triggerChordStep(currentChord, soundId, progressionBpmRef.current)
      return
    }
    const key = PAD_KEYS.find((item) => item.key === activePadRef.current)
    if (key) void startPad(key.key, key.freq, soundId)
  }

  const changeProgressionBpm = (bpm: number): void => {
    const nextBpm = clampBpm(bpm)
    progressionBpmRef.current = nextBpm
    setProgressionBpm(nextBpm)
  }

  const addChordToProgression = (rootKey: string, quality = builderQuality, beats = builderBeats): void => {
    if (progressionChordsRef.current.length >= MAX_PROGRESSION_CHORDS) return
    const next: ProgressionChord[] = [
      ...progressionChordsRef.current,
      {
        id: `chord-${++chordIdCounterRef.current}`,
        rootKey,
        quality,
        beats: clampBeats(beats)
      }
    ]
    progressionChordsRef.current = next
    setProgressionChords(next)
  }

  const removeProgressionChord = (id: string): void => {
    const prev = progressionChordsRef.current
    const removedIdx = prev.findIndex((item) => item.id === id)
    if (removedIdx < 0) return
    const next = prev.filter((item) => item.id !== id)
    progressionChordsRef.current = next
    setProgressionChords(next)
    if (next.length === 0) {
      if (progressionPlayingRef.current) stopAmbientPadSmoothly()
      activeChordIndexRef.current = 0
      setActiveChordIndex(0)
      return
    }
    if (removedIdx < activeChordIndexRef.current) {
      activeChordIndexRef.current = Math.max(0, activeChordIndexRef.current - 1)
      setActiveChordIndex(activeChordIndexRef.current)
    } else if (activeChordIndexRef.current >= next.length) {
      activeChordIndexRef.current = 0
      setActiveChordIndex(0)
      if (progressionPlayingRef.current) {
        elapsedBeatsRef.current = 0
        setActiveChordBeat(1)
        void triggerChordStep(next[0], padSoundIdRef.current, progressionBpmRef.current)
      }
    } else if (removedIdx === activeChordIndexRef.current && progressionPlayingRef.current) {
      elapsedBeatsRef.current = 0
      setActiveChordBeat(1)
      void triggerChordStep(next[activeChordIndexRef.current], padSoundIdRef.current, progressionBpmRef.current)
    }
  }

  const moveProgressionChord = (id: string, direction: -1 | 1): void => {
    const items = [...progressionChordsRef.current]
    const idx = items.findIndex((item) => item.id === id)
    const swapIdx = idx + direction
    if (idx < 0 || swapIdx < 0 || swapIdx >= items.length) return
    const activeId = items[activeChordIndexRef.current]?.id
    const temp = items[idx]
    items[idx] = items[swapIdx]
    items[swapIdx] = temp
    progressionChordsRef.current = items
    setProgressionChords(items)
    if (activeId) {
      const nextActiveIdx = items.findIndex((item) => item.id === activeId)
      if (nextActiveIdx >= 0) {
        activeChordIndexRef.current = nextActiveIdx
        setActiveChordIndex(nextActiveIdx)
      }
    }
  }

  const updateProgressionChordBeats = (id: string, beats: number): void => {
    const safeBeats = clampBeats(beats)
    const next = progressionChordsRef.current.map((item) =>
      item.id === id ? { ...item, beats: safeBeats } : item
    )
    progressionChordsRef.current = next
    setProgressionChords(next)
  }

  const clearProgression = (): void => {
    if (progressionPlayingRef.current) stopAmbientPadSmoothly()
    progressionChordsRef.current = []
    setProgressionChords([])
    activeChordIndexRef.current = 0
    setActiveChordIndex(0)
  }

  useEffect(() => {
    padEngineRef.current?.setVolume(volume)
    if (htmlAudioRef.current) {
      htmlAudioRef.current.volume = volume
    }
  }, [volume])

  useEffect(() => () => {
    padRequestRef.current++
    activePadRef.current = null
    cancelProgressionTimer()
    const engine = padEngineRef.current
    const ctx = audioCtxRef.current
    padEngineRef.current = null; audioCtxRef.current = null
    engine?.stop(); cancelTrackFade(); htmlAudioRef.current?.pause()
    // Only closing the operator session releases the audio engine.
    if (ctx) setTimeout(() => { engine?.dispose(); void ctx.close().catch(() => {}) }, (PAD_FADE_OUT_SECONDS + REVERB_SECONDS + 0.3) * 1000)
  }, [])

  const fadeOutTrack = (): void => {
    if (trackFadeRef.current) return
    const el = htmlAudioRef.current
    if (!el) return
    const startVolume = el.volume
    const startedAt = performance.now()
    trackFadeRef.current = setInterval(() => {
      const progress = Math.min(1, (performance.now() - startedAt) / (PAD_FADE_OUT_SECONDS * 1000))
      // A cosine envelope eases into and out of the fade instead of dropping in coarse steps.
      el.volume = Math.max(0, Math.min(1, startVolume * (1 + Math.cos(Math.PI * progress)) / 2))
      if (progress >= 1) {
        cancelTrackFade(); el.pause()
        if (htmlAudioRef.current === el) { setPlayingTrackId(null); setPlayingTrackTitle('') }
      }
    }, 32)
  }

  const playOrFadeOutTrack = (track: AudioTrack): void => {
    if (playingTrackId === track.id && htmlAudioRef.current) { fadeOutTrack(); return }
    cancelTrackFade(); htmlAudioRef.current?.pause(); setAudioError('')
    const audio = new Audio(track.url)
    audio.loop = track.category === 'Worship Pads'
    audio.volume = volume
    htmlAudioRef.current = audio
    setPlayingTrackId(track.id); setPlayingTrackTitle(track.title)
    audio.onended = () => { if (htmlAudioRef.current === audio) { cancelTrackFade(); setPlayingTrackId(null); setPlayingTrackTitle('') } }
    void audio.play().catch(() => {
      if (htmlAudioRef.current !== audio) return
      audio.pause(); setPlayingTrackId(null); setPlayingTrackTitle('')
      setAudioError('This audio track could not play. Check the file and audio output.')
    })
  }

  const fadeOutAll = (): void => { stopAmbientPadSmoothly(); fadeOutTrack() }

  const activePadLabel =
    progressionPlaying && progressionChords.length > 0
      ? `${progressionChords.map((c) => formatChordSymbol(c.rootKey, c.quality)).join(' → ')} (${
          formatChordSymbol(
            (progressionChords[activeChordIndex] ?? progressionChords[0]).rootKey,
            (progressionChords[activeChordIndex] ?? progressionChords[0]).quality
          )
        } · ${progressionBpm} BPM)`
      : activePadKey

  return {
    audioError,
    padMode,
    setPadMode,
    activePadKey,
    activePadLabel,
    padSoundId,
    playingTrackId,
    playingTrackTitle,
    volume,
    setVolume,
    progressionChords,
    builderQuality,
    setBuilderQuality,
    builderBeats,
    setBuilderBeats,
    progressionBpm,
    changeProgressionBpm,
    progressionPlaying,
    activeChordIndex,
    activeChordBeat,
    addChordToProgression,
    removeProgressionChord,
    moveProgressionChord,
    updateProgressionChordBeats,
    clearProgression,
    toggleProgressionPlayback,
    jumpToProgressionChord,
    stopAmbientPadSmoothly,
    togglePadKey,
    changePadSound,
    playOrFadeOutTrack,
    fadeOutAll,
    padSoundName: PAD_SOUNDS.find((sound) => sound.id === padSoundId)?.name ?? 'Ambient pad'
  }
}

export type OperatorAudioPlayback = ReturnType<typeof useOperatorAudio>
