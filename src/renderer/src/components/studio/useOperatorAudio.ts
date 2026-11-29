import { useEffect, useRef, useState } from 'react'
import { AudioTrack } from '@shared/types'
import { PAD_KEYS } from './padKeys'
import { PAD_SOUNDS, PAD_FADE_OUT_SECONDS, REVERB_SECONDS, WorshipPadEngine } from './worshipPads'

/** Playback belongs to the operator session, independent of menus and drawers. */
export function useOperatorAudio() {
  const [audioError, setAudioError] = useState('')
  const [activePadKey, setActivePadKey] = useState<string | null>(null)
  const [padSoundId, setPadSoundId] = useState(PAD_SOUNDS[0].id)
  const [playingTrackId, setPlayingTrackId] = useState<number | null>(null)
  const [volume, setVolume] = useState(0.55)

  const audioCtxRef = useRef<AudioContext | null>(null)
  const padEngineRef = useRef<WorshipPadEngine | null>(null)
  const activePadRef = useRef<string | null>(null)
  const padRequestRef = useRef(0)
  const htmlAudioRef = useRef<HTMLAudioElement | null>(null)
  const trackFadeRef = useRef<ReturnType<typeof setInterval> | null>(null)
  const [playingTrackTitle, setPlayingTrackTitle] = useState('')
  const cancelTrackFade = (): void => { if (trackFadeRef.current) clearInterval(trackFadeRef.current); trackFadeRef.current = null }

  const stopAmbientPadSmoothly = (): void => {
    padRequestRef.current++
    padEngineRef.current?.stop()
    activePadRef.current = null
    setActivePadKey(null)
  }

  const startPad = async (keyName: string, rootFreq: number, soundId: string): Promise<void> => {
    const request = ++padRequestRef.current
    setAudioError('')
    try {
      const ctx = audioCtxRef.current || new AudioContext()
      audioCtxRef.current = ctx
      if (!padEngineRef.current) padEngineRef.current = new WorshipPadEngine(ctx, volume)
      if (ctx.state === 'suspended') await ctx.resume()
      if (request !== padRequestRef.current) return
      padEngineRef.current.play(rootFreq, PAD_SOUNDS.find((sound) => sound.id === soundId) ?? PAD_SOUNDS[0])
      activePadRef.current = keyName
      setActivePadKey(keyName)
    } catch {
      if (request !== padRequestRef.current) return
      stopAmbientPadSmoothly()
      setAudioError('Audio could not start. Check your audio output and try again.')
    }
  }

  const togglePadKey = (keyName: string, rootFreq: number): void => {
    if (activePadRef.current === keyName) {
      stopAmbientPadSmoothly()
    } else {
      void startPad(keyName, rootFreq, padSoundId)
    }
  }

  const changePadSound = (soundId: string): void => {
    setPadSoundId(soundId)
    const key = PAD_KEYS.find((key) => key.key === activePadRef.current)
    if (key) void startPad(key.key, key.freq, soundId)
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
  return { audioError, activePadKey, padSoundId, playingTrackId, playingTrackTitle, volume, setVolume,
    stopAmbientPadSmoothly, togglePadKey, changePadSound, playOrFadeOutTrack, fadeOutAll,
    padSoundName: PAD_SOUNDS.find(sound => sound.id === padSoundId)?.name ?? 'Ambient pad' }
}

export type OperatorAudioPlayback = ReturnType<typeof useOperatorAudio>
