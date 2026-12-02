// Original synthesized sounds; no third-party recordings or soundpacks are bundled.
interface PadLayer {
  octave: number
  fifth?: boolean
  wave: OscillatorType
  weight: number
}

export interface PadSound {
  id: string
  name: string
  description: string
  cutoff: number
  motion: number
  detune: number
  wet: number
  level: number
  layers: PadLayer[]
}

export const PAD_SOUNDS: PadSound[] = [
  { id: 'sanctuary', name: 'Warm Sanctuary', description: 'Warm, wide analog layers for full-band worship.',
    cutoff: 1050, motion: 180, detune: 7, wet: 0.45, level: 1,
    layers: [
      { octave: -1, wave: 'sine', weight: 0.2 },
      { octave: 0, wave: 'sawtooth', weight: 0.4 },
      { octave: 0, fifth: true, wave: 'triangle', weight: 0.22 },
      { octave: 1, wave: 'triangle', weight: 0.18 }
    ] },
  { id: 'waters', name: 'Still Waters', description: 'Soft, rounded tones for prayer and quiet moments.',
    cutoff: 800, motion: 90, detune: 4, wet: 0.55, level: 0.5,
    layers: [
      { octave: -1, wave: 'sine', weight: 0.18 },
      { octave: 0, wave: 'sine', weight: 0.48 },
      { octave: 0, fifth: true, wave: 'sine', weight: 0.2 },
      { octave: 1, wave: 'triangle', weight: 0.14 }
    ] },
  { id: 'sky', name: 'Open Sky', description: 'Airy, spacious layers with a gentle upper glow.',
    cutoff: 2700, motion: 450, detune: 9, wet: 0.7, level: 0.8,
    layers: [
      { octave: 0, wave: 'triangle', weight: 0.38 },
      { octave: 0, fifth: true, wave: 'triangle', weight: 0.24 },
      { octave: 1, wave: 'sine', weight: 0.24 },
      { octave: 2, wave: 'sine', weight: 0.14 }
    ] },
  { id: 'radiant', name: 'Radiant Shimmer', description: 'Bright octave layers that slowly bloom and sparkle.',
    cutoff: 3800, motion: 650, detune: 6, wet: 0.65, level: 1,
    layers: [
      { octave: 0, wave: 'triangle', weight: 0.3 },
      { octave: 1, wave: 'sine', weight: 0.3 },
      { octave: 1, fifth: true, wave: 'triangle', weight: 0.22 },
      { octave: 2, wave: 'sine', weight: 0.18 }
    ] },
  { id: 'deep', name: 'Deep Prayer', description: 'Dark, low, enveloping tones beneath speaking or prayer.',
    cutoff: 430, motion: 65, detune: 5, wet: 0.5, level: 1,
    layers: [
      { octave: -2, wave: 'sine', weight: 0.22 },
      { octave: -1, wave: 'triangle', weight: 0.38 },
      { octave: -1, fifth: true, wave: 'sine', weight: 0.2 },
      { octave: 0, wave: 'triangle', weight: 0.2 }
    ] }
]

const FADE_SECONDS = 2.8
export const PAD_FADE_OUT_SECONDS = 8
export const REVERB_SECONDS = 4.5

export type ChordQualityId =
  | 'maj'
  | 'min'
  | 'open5'
  | 'sus2'
  | 'sus4'
  | 'maj6'
  | 'm6'
  | 'six9'
  | 'mSix9'
  | 'maj7'
  | 'm7'
  | 'dom7'
  | 'add9'
  | 'madd9'
  | 'maj9'
  | 'm9'
  | 'dom9'
  | 'nineSus4'

export interface ChordQuality {
  id: ChordQualityId
  label: string
  suffix: string
  intervals: readonly number[]
}

export const CHORD_QUALITIES: readonly ChordQuality[] = [
  { id: 'maj', label: 'Maj', suffix: '', intervals: [0, 4, 7] },
  { id: 'min', label: 'm', suffix: 'm', intervals: [0, 3, 7] },
  { id: 'open5', label: '5', suffix: '5', intervals: [0, 7] },
  { id: 'sus2', label: 'sus2', suffix: 'sus2', intervals: [0, 2, 7] },
  { id: 'sus4', label: 'sus4', suffix: 'sus4', intervals: [0, 5, 7] },
  { id: 'maj6', label: '6', suffix: '6', intervals: [0, 4, 7, 9] },
  { id: 'm6', label: 'm6', suffix: 'm6', intervals: [0, 3, 7, 9] },
  { id: 'six9', label: '6/9', suffix: '6/9', intervals: [0, 4, 7, 9, 14] },
  { id: 'mSix9', label: 'm6/9', suffix: 'm6/9', intervals: [0, 3, 7, 9, 14] },
  { id: 'maj7', label: 'maj7', suffix: 'maj7', intervals: [0, 4, 7, 11] },
  { id: 'm7', label: 'm7', suffix: 'm7', intervals: [0, 3, 7, 10] },
  { id: 'dom7', label: '7', suffix: '7', intervals: [0, 4, 7, 10] },
  { id: 'add9', label: 'add9', suffix: 'add9', intervals: [0, 4, 7, 14] },
  { id: 'madd9', label: 'madd9', suffix: 'madd9', intervals: [0, 3, 7, 14] },
  { id: 'maj9', label: 'maj9', suffix: 'maj9', intervals: [0, 4, 7, 11, 14] },
  { id: 'm9', label: 'm9', suffix: 'm9', intervals: [0, 3, 7, 10, 14] },
  { id: 'dom9', label: '9', suffix: '9', intervals: [0, 4, 7, 10, 14] },
  { id: 'nineSus4', label: '9sus4', suffix: '9sus4', intervals: [0, 5, 7, 10, 14] }
]

export interface PadPlayOptions {
  intervals?: readonly number[]
  fadeSeconds?: number
}

export function formatChordSymbol(rootKey: string, qualityId: ChordQualityId): string {
  const quality = CHORD_QUALITIES.find((item) => item.id === qualityId) ?? CHORD_QUALITIES[0]
  return `${rootKey.replace('#', '♯')}${quality.suffix}`
}

export function chordFadeSeconds(bpm: number, beats: number): number {
  const safeBpm = Math.max(30, Math.min(240, Number.isFinite(bpm) ? bpm : 72))
  const safeBeats = Math.max(1, Math.min(16, Number.isFinite(beats) ? beats : 4))
  const stepDuration = (60 / safeBpm) * safeBeats
  return Math.max(0.65, Math.min(3.6, stepDuration * 0.85))
}

const ENVELOPE_CURVE_STEPS = 16

function foldToOctaveWindow(frequency: number, minHz: number): number {
  if (!Number.isFinite(frequency) || frequency <= 0) return minHz
  let folded = frequency
  const maxHz = minHz * 2
  while (folded < minHz) folded *= 2
  while (folded >= maxHz) folded /= 2
  return folded
}

function smoothEqualPowerAngle(u: number): number {
  const clamped = Math.max(0, Math.min(1, u))
  return (Math.PI / 2) * clamped * clamped * (3 - 2 * clamped)
}

function interpolateEnvelope(points: ReadonlyArray<readonly [number, number]>, time: number): number {
  if (points.length === 0) return 0
  if (time <= points[0][0]) return points[0][1]
  for (let i = 1; i < points.length; i++) {
    const [t1, v1] = points[i]
    if (time <= t1) {
      const [t0, v0] = points[i - 1]
      const span = t1 - t0
      return span > 0 ? v0 + ((v1 - v0) * (time - t0)) / span : v1
    }
  }
  return points[points.length - 1][1]
}

// Seeded, gently darkened stereo noise makes a repeatable diffuse reverb tail.
function createReverb(ctx: BaseAudioContext): AudioBuffer {
  const length = Math.ceil(ctx.sampleRate * REVERB_SECONDS)
  const buffer = ctx.createBuffer(2, length, ctx.sampleRate)
  let seed = 4291
  for (let channel = 0; channel < 2; channel++) {
    const samples = buffer.getChannelData(channel)
    let smooth = 0
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
      smooth = smooth * 0.72 + (seed / 2147483648 - 1) * 0.28
      const envelope = Math.min(1, i / (ctx.sampleRate * 0.025)) * Math.exp(-7 * i / length)
      samples[i] = smooth * envelope
    }
  }
  return buffer
}

interface PadVoice {
  release: (seconds: number) => void
  dispose: () => void
}

/** One engine per operator session. Volume is independent of voice fade envelopes. */
export class WorshipPadEngine {
  private volume: GainNode
  private compressor: DynamicsCompressorNode
  private reverb: ConvolverNode
  private reverbTone: BiquadFilterNode
  private voices = new Set<PadVoice>()
  private active: PadVoice | null = null
  private disposed = false

  constructor(private ctx: BaseAudioContext, initialVolume = 0.55) {
    this.volume = ctx.createGain()
    this.volume.gain.value = initialVolume
    this.compressor = ctx.createDynamicsCompressor()
    this.compressor.threshold.value = -10
    this.compressor.knee.value = 12
    this.compressor.ratio.value = 3
    this.compressor.attack.value = 0.02
    this.compressor.release.value = 0.4
    this.volume.connect(this.compressor)
    this.compressor.connect(ctx.destination)
    this.reverb = ctx.createConvolver()
    this.reverb.buffer = createReverb(ctx)
    this.reverbTone = ctx.createBiquadFilter()
    this.reverbTone.type = 'lowpass'
    this.reverbTone.frequency.value = 3600
    this.reverb.connect(this.reverbTone)
    this.reverbTone.connect(this.volume)
  }

  setVolume(volume: number): void {
    if (this.disposed) return
    this.volume.gain.setTargetAtTime(Math.max(0, Math.min(1, volume)), this.ctx.currentTime, 0.15)
  }

  play(rootFrequency: number, sound: PadSound, options?: PadPlayOptions): void {
    if (this.disposed) return
    const ctx = this.ctx
    const now = ctx.currentTime
    const isChord = Boolean(options?.intervals && options.intervals.length > 0)
    const fadeSeconds =
      options?.fadeSeconds !== undefined && Number.isFinite(options.fadeSeconds)
        ? Math.max(0.25, Math.min(PAD_FADE_OUT_SECONDS, options.fadeSeconds))
        : FADE_SECONDS
    // Overlapping legato release keeps the previous chord warm underneath the incoming chord.
    const releaseSeconds = isChord
      ? Math.min(PAD_FADE_OUT_SECONDS, fadeSeconds * 1.25)
      : fadeSeconds
    this.stop(releaseSeconds)
    // A new key/sound crossfades any remaining long stop-fade into the new voice.
    for (const voice of this.voices) voice.release(releaseSeconds)
    // Rapid clicking must not accumulate an unlimited number of fading voices.
    for (const voice of [...this.voices].slice(0, Math.max(0, this.voices.size - 5))) {
      voice.release(0.25)
    }

    const nodes: AudioNode[] = []
    const sources: OscillatorNode[] = []
    const targetGain = 0.55 * sound.level
    const envelope = ctx.createGain()
    envelope.gain.setValueAtTime(0, now)
    const schedulePoints: Array<[number, number]> = [[now, 0]]
    for (let step = 1; step <= ENVELOPE_CURVE_STEPS; step++) {
      const u = step / ENVELOPE_CURVE_STEPS
      const t = now + fadeSeconds * u
      const v = targetGain * Math.sin(smoothEqualPowerAngle(u))
      envelope.gain.linearRampToValueAtTime(v, t)
      schedulePoints.push([t, v])
    }
    const dry = ctx.createGain()
    dry.gain.value = 1 - sound.wet * 0.45
    const wet = ctx.createGain()
    wet.gain.value = sound.wet
    envelope.connect(dry).connect(this.volume)
    envelope.connect(wet).connect(this.reverb)
    nodes.push(envelope, dry, wet)

    const filter = ctx.createBiquadFilter()
    filter.type = 'lowpass'
    if (isChord) {
      filter.frequency.setValueAtTime(sound.cutoff * 0.82, now)
      filter.frequency.linearRampToValueAtTime(sound.cutoff, now + fadeSeconds * 0.75)
    } else {
      filter.frequency.value = sound.cutoff
    }
    filter.Q.value = 0.45
    filter.connect(envelope)
    const breath = ctx.createOscillator()
    breath.frequency.value = 0.045
    const breathDepth = ctx.createGain()
    breathDepth.gain.value = sound.motion
    breath.connect(breathDepth).connect(filter.frequency)
    breath.start(now)
    sources.push(breath)
    nodes.push(filter, breathDepth)

    const bassMinHz = 82.4069 * 2 ** ((sound.layers[0]?.octave ?? -1) + 1)
    const midMinHz = 184.9972 * 2 ** Math.max(0, sound.layers[1]?.octave ?? 0)
    const extMinHz = midMinHz * 1.5
    const shimmerMinHz = 369.9944 * 2 ** Math.max(0, (sound.layers[3]?.octave ?? 1) - 1)

    const voicedLayers: Array<{ frequency: number; wave: OscillatorType; weight: number }> =
      isChord
        ? [
            {
              frequency: foldToOctaveWindow(rootFrequency, bassMinHz),
              wave: sound.layers[0]?.wave ?? 'sine',
              weight: 0.22
            },
            ...options!.intervals!.map((interval, idx) => ({
              frequency: foldToOctaveWindow(
                rootFrequency * 2 ** (interval / 12),
                interval >= 12 ? extMinHz : midMinHz
              ),
              wave:
                interval >= 12
                  ? (sound.layers[2]?.wave ?? 'sine')
                  : idx <= 1
                    ? (sound.layers[1]?.wave ?? 'triangle')
                    : (sound.layers[2]?.wave ?? 'sine'),
              weight: 0.6 / options!.intervals!.length
            })),
            {
              frequency: foldToOctaveWindow(rootFrequency, shimmerMinHz),
              wave: sound.layers[3]?.wave ?? 'triangle',
              weight: 0.18
            }
          ]
        : sound.layers.map((layer) => ({
            frequency: rootFrequency * 2 ** (layer.octave + (layer.fifth ? 7 / 12 : 0)),
            wave: layer.wave,
            weight: layer.weight
          }))

    const panStep = 0.45 / Math.max(1, voicedLayers.length - 1)
    voicedLayers.forEach((layer, index) => {
      const frequency = layer.frequency
      for (const side of [-1, 1]) {
        const osc = ctx.createOscillator()
        osc.type = layer.wave
        osc.frequency.value = frequency
        osc.detune.value = side * sound.detune
        const gain = ctx.createGain()
        gain.gain.value = layer.weight / 2
        const pan = ctx.createStereoPanner()
        pan.pan.value = side * Math.min(0.85, 0.35 + index * panStep)
        osc.connect(gain).connect(pan).connect(filter)
        const drift = ctx.createOscillator()
        drift.frequency.value = 0.065 + index * 0.017 + (side + 1) * 0.009
        const driftDepth = ctx.createGain()
        driftDepth.gain.value = 2.5
        drift.connect(driftDepth).connect(osc.detune)
        osc.start(now)
        drift.start(now)
        sources.push(osc, drift)
        nodes.push(gain, pan, driftDepth)
      }
    })

    let stopAt = Infinity
    let finished = false
    const voice: PadVoice = {
      release: (seconds) => {
        const time = ctx.currentTime
        if (finished || time + seconds >= stopAt) return
        stopAt = time + seconds
        const heldGain = interpolateEnvelope(schedulePoints, time)
        // Hold the in-progress attack/release value before scheduling a smooth equal-power release curve.
        envelope.gain.cancelAndHoldAtTime(time)
        schedulePoints.length = 0
        schedulePoints.push([time, heldGain])
        for (let step = 1; step <= ENVELOPE_CURVE_STEPS; step++) {
          const u = step / ENVELOPE_CURVE_STEPS
          const t = time + seconds * u
          const v = step === ENVELOPE_CURVE_STEPS ? 0 : heldGain * Math.cos(smoothEqualPowerAngle(u))
          envelope.gain.linearRampToValueAtTime(v, t)
          schedulePoints.push([t, v])
        }
        sources.forEach((source) => source.stop(stopAt + 0.02))
      },
      dispose: () => {
        if (finished) return
        finished = true
        sources.forEach((source) => { try { source.stop() } catch { /* already ended */ }; source.disconnect() })
        nodes.forEach((node) => node.disconnect())
        this.voices.delete(voice)
      }
    }
    sources[0].onended = voice.dispose
    this.voices.add(voice)
    this.active = voice
  }

  stop(seconds = PAD_FADE_OUT_SECONDS): void {
    this.active?.release(seconds)
    this.active = null
  }

  dispose(): void {
    if (this.disposed) return
    this.disposed = true
    for (const voice of this.voices) voice.dispose()
    this.active = null
    this.reverb.disconnect()
    this.reverb.buffer = null
    this.reverbTone.disconnect()
    this.volume.disconnect()
    this.compressor.disconnect()
  }
}
