import React, { useEffect, useState } from 'react'
import { ArrowDown, ArrowUp, FolderPlus, Music, Play, Square, Trash2, Volume2, X } from 'lucide-react'
import { PAD_KEYS } from './padKeys'
import { CHORD_QUALITIES, PAD_SOUNDS, formatChordSymbol } from './worshipPads'
import {
  BEATS_PER_CHORD_OPTIONS,
  MAX_PAD_BPM,
  MIN_PAD_BPM,
  OperatorAudioPlayback
} from './useOperatorAudio'
import { AudioCategory, AudioTrack } from '@shared/types'

interface AudioBinDrawerProps {
  playback: OperatorAudioPlayback
  tracks: AudioTrack[]
  onImportAudio: (category: AudioCategory) => Promise<void>
  onDeleteAudio: (id: number) => Promise<void>
}

/**
 * ProPresenter 7 "Audio Bin" + Built-In Worship Leader Ambient Prayer Pads & Chord Progressions!
 * 1. Five original stereo pad sounds in Single Key mode or custom Chord Progression mode with live BPM control.
 * 2. Import `.mp3` / `.wav` / `.m4a` walk-in music or backing pads with smooth fade-out!
 */
export const AudioBinDrawer: React.FC<AudioBinDrawerProps> = ({
  tracks,
  playback,
  onImportAudio,
  onDeleteAudio
}) => {
  const {
    audioError,
    padMode,
    setPadMode,
    activePadKey,
    padSoundId,
    playingTrackId,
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
    playOrFadeOutTrack
  } = playback

  const [bpmDraft, setBpmDraft] = useState(() => String(progressionBpm))
  useEffect(() => {
    setBpmDraft(String(progressionBpm))
  }, [progressionBpm])

  const commitBpmDraft = (): void => {
    const parsed = Number(bpmDraft)
    if (!Number.isFinite(parsed) || bpmDraft.trim() === '') {
      setBpmDraft(String(progressionBpm))
      return
    }
    changeProgressionBpm(parsed)
    setBpmDraft(String(Math.max(MIN_PAD_BPM, Math.min(MAX_PAD_BPM, Math.round(parsed)))))
  }

  const isAnyPadPlaying = Boolean(activePadKey || progressionPlaying)
  const currentProgChord = progressionChords[activeChordIndex] ?? progressionChords[0]

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <span className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
          Audio Bin & Worship Pads
        </span>
        <div className="flex items-center gap-1.5 w-28">
          <Volume2 className="w-3.5 h-3.5 text-zinc-400 shrink-0" />
          <input
            type="range"
            aria-label="Audio volume"
            min={0}
            max={1}
            step={0.05}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            className="w-full accent-orange-500 h-1"
          />
        </div>
      </div>

      {/* 1. Built-in Instant Worship Prayer Pads & Chord Progressions */}
      <div className="p-3 rounded-lg bg-[#18191c] border border-[#32353e] space-y-2.5">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-200">
            Worship Ambient Pads
          </span>
          {isAnyPadPlaying && (
            <button
              onClick={stopAmbientPadSmoothly}
              className="text-[10px] font-bold text-amber-400 hover:text-amber-300 flex items-center gap-1"
            >
              <Square className="w-2.5 h-2.5 fill-current" /> Fade Out
            </button>
          )}
        </div>

        <div
          role="tablist"
          aria-label="Worship pad mode"
          className="grid grid-cols-2 gap-1 p-0.5 rounded-md bg-[#23262d] border border-[#32353e]"
        >
          <button
            role="tab"
            aria-selected={padMode === 'single'}
            onClick={() => setPadMode('single')}
            className={`py-1 px-2 rounded text-[11px] font-semibold transition ${
              padMode === 'single'
                ? 'bg-[#363a45] text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Single Key
          </button>
          <button
            role="tab"
            aria-selected={padMode === 'progression'}
            onClick={() => setPadMode('progression')}
            className={`py-1 px-2 rounded text-[11px] font-semibold transition ${
              padMode === 'progression'
                ? 'bg-[#363a45] text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            Chord Progression
          </button>
        </div>

        <label className="block text-[10px] font-semibold text-zinc-400 space-y-1">
          <span>Pad sound</span>
          <select
            aria-label="Pad sound"
            value={padSoundId}
            onChange={(event) => changePadSound(event.target.value)}
            className="w-full rounded bg-[#262930] border border-[#42454e] px-2 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
          >
            {PAD_SOUNDS.map((sound) => (
              <option key={sound.id} value={sound.id}>
                {sound.name}
              </option>
            ))}
          </select>
        </label>
        <p className="text-[10px] text-zinc-400">
          {PAD_SOUNDS.find((sound) => sound.id === padSoundId)?.description}
        </p>

        {padMode === 'single' ? (
          <>
            <p className="text-[10px] text-zinc-400">
              Choose a sound and key. Changing either crossfades gently; click the playing key for an 8-second fade-out.
            </p>
            <p className="text-[10px] text-zinc-500">
              Root, fifth and octaves suit major or minor songs. Sharp/flat pairs share a pitch.
            </p>
            <div role="group" aria-label="Prayer pad keys" className="grid grid-cols-4 gap-1.5">
              {PAD_KEYS.map(({ key, label, freq }) => {
                const isPlaying = activePadKey === key
                return (
                  <button
                    key={key}
                    aria-label={`${isPlaying ? 'Fade out' : 'Play'} ${label} pad`}
                    aria-pressed={isPlaying}
                    data-pad-key={key}
                    title={`${label} · ${freq.toFixed(2)} Hz`}
                    onClick={() => togglePadKey(key, freq)}
                    className={`min-h-[44px] px-1 py-1.5 rounded font-mono text-xs font-bold flex flex-col items-center justify-center leading-tight transition ${
                      isPlaying
                        ? 'bg-[#ff6b00] text-white shadow-[0_0_10px_rgba(255,107,0,0.5)]'
                        : 'bg-[#262930] hover:bg-[#323640] text-zinc-200'
                    }`}
                  >
                    <span>{label.split(' / ')[0]}</span>
                    {label.includes(' / ') && (
                      <span className="text-[9px] font-medium opacity-75 mt-0.5">
                        {label.split(' / ')[1]}
                      </span>
                    )}
                  </button>
                )
              })}
            </div>
          </>
        ) : (
          <div className="space-y-2.5 pt-1 border-t border-[#2b2e37]">
            {/* Tempo (BPM) Control */}
            <div className="space-y-1">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-zinc-300">Tempo (BPM)</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    aria-label="Chord progression tempo BPM"
                    min={MIN_PAD_BPM}
                    max={MAX_PAD_BPM}
                    value={bpmDraft}
                    onChange={(e) => {
                      const raw = e.target.value
                      setBpmDraft(raw)
                      const num = Number(raw)
                      if (raw.trim() !== '' && Number.isFinite(num) && num >= MIN_PAD_BPM && num <= MAX_PAD_BPM) {
                        changeProgressionBpm(num)
                      }
                    }}
                    onBlur={commitBpmDraft}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        commitBpmDraft()
                        e.currentTarget.blur()
                      }
                    }}
                    className="w-14 px-1.5 py-0.5 rounded bg-[#262930] border border-[#42454e] text-right font-mono text-xs text-white focus:outline-none focus:border-orange-500"
                  />
                  <span className="text-[10px] text-zinc-400">BPM</span>
                </div>
              </div>
              <input
                type="range"
                aria-label="Chord progression tempo slider"
                min={MIN_PAD_BPM}
                max={MAX_PAD_BPM}
                step={1}
                value={progressionBpm}
                onChange={(e) => changeProgressionBpm(Number(e.target.value))}
                className="w-full accent-orange-500 h-1"
              />
            </div>

            {/* Chord Type & Default Beats Selector */}
            <div className="space-y-1.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[10px] font-semibold text-zinc-300">Chord type</span>
                <label className="flex items-center gap-1 text-[10px] text-zinc-400">
                  <span>Beats:</span>
                  <select
                    aria-label="Beats per chord"
                    value={builderBeats}
                    onChange={(e) => setBuilderBeats(Number(e.target.value))}
                    className="rounded bg-[#262930] border border-[#42454e] px-1.5 py-0.5 text-[11px] font-mono text-white focus:outline-none focus:border-orange-500"
                  >
                    {BEATS_PER_CHORD_OPTIONS.map((b) => (
                      <option key={b} value={b}>
                        {b}
                      </option>
                    ))}
                  </select>
                </label>
              </div>

              <div role="group" aria-label="Chord quality" className="grid grid-cols-6 gap-1">
                {CHORD_QUALITIES.map((q) => {
                  const selected = builderQuality === q.id
                  return (
                    <button
                      key={q.id}
                      type="button"
                      aria-pressed={selected}
                      data-chord-quality={q.id}
                      onClick={() => setBuilderQuality(q.id)}
                      className={`py-1 px-0.5 rounded text-[9.5px] font-mono font-semibold truncate transition ${
                        selected
                          ? 'bg-orange-500 text-white'
                          : 'bg-[#262930] hover:bg-[#323640] text-zinc-300'
                      }`}
                      title={`Chord quality: ${q.label}`}
                    >
                      {q.label}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* 12-Key Chord Quick-Add Grid */}
            <div className="space-y-1">
              <span className="block text-[10px] text-zinc-400">
                Tap a key to add chord to progression:
              </span>
              <div role="group" aria-label="Add chord to progression" className="grid grid-cols-4 gap-1">
                {PAD_KEYS.map(({ key, label }) => {
                  const symbol = formatChordSymbol(key, builderQuality)
                  return (
                    <button
                      key={key}
                      type="button"
                      aria-label={`Add ${symbol} chord`}
                      data-add-chord-key={key}
                      title={`Add ${symbol} (${builderBeats} beats) · ${label}`}
                      disabled={progressionChords.length >= 16}
                      onClick={() => addChordToProgression(key, builderQuality, builderBeats)}
                      className="min-h-[34px] px-1 py-1 rounded bg-[#262930] hover:bg-[#323640] disabled:opacity-40 font-mono text-[10px] font-bold text-zinc-100 truncate transition"
                    >
                      +{symbol}
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Assembled Progression Sequence */}
            <div className="space-y-1.5 pt-1 border-t border-[#2b2e37]">
              <div className="flex items-center justify-between">
                <span className="text-[10px] font-semibold text-zinc-300">
                  Progression ({progressionChords.length})
                </span>
                {progressionChords.length > 0 && (
                  <button
                    type="button"
                    onClick={clearProgression}
                    className="text-[10px] text-zinc-400 hover:text-red-300"
                  >
                    Clear all
                  </button>
                )}
              </div>

              {progressionChords.length === 0 ? (
                <div className="p-2.5 rounded border border-dashed border-[#343741] text-[10px] text-zinc-500 text-center">
                  Choose a chord type and tap keys above (e.g. C → G → Am → F) to build your progression.
                </div>
              ) : (
                <div role="list" aria-label="Chord progression sequence" className="space-y-1 max-h-44 overflow-y-auto pr-0.5">
                  {progressionChords.map((chord, idx) => {
                    const symbol = formatChordSymbol(chord.rootKey, chord.quality)
                    const isActiveStep = progressionPlaying && activeChordIndex === idx
                    return (
                      <div
                        key={chord.id}
                        role="listitem"
                        data-progression-index={idx}
                        data-active={isActiveStep}
                        onClick={() => jumpToProgressionChord(idx)}
                        className={`px-2 py-1.5 rounded border flex items-center justify-between gap-1.5 cursor-pointer text-xs transition ${
                          isActiveStep
                            ? 'bg-[#ff6b00]/20 border-[#ff6b00] text-white'
                            : 'bg-[#23262d] border-[#32353e] hover:border-zinc-500 text-zinc-200'
                        }`}
                      >
                        <div className="flex items-center gap-1.5 min-w-0">
                          <span className="text-[10px] font-mono text-zinc-400 w-4">
                            {idx + 1}.
                          </span>
                          <span className="font-mono font-bold truncate">{symbol}</span>
                          {isActiveStep && (
                            <span className="px-1 py-0.5 rounded bg-[#ff6b00] text-[9px] font-mono font-bold text-white">
                              Beat {activeChordBeat}/{chord.beats}
                            </span>
                          )}
                        </div>

                        <div
                          className="flex items-center gap-0.5 shrink-0"
                          onClick={(e) => e.stopPropagation()}
                        >
                          <select
                            aria-label={`Beats for chord ${idx + 1} ${symbol}`}
                            value={chord.beats}
                            onChange={(e) => updateProgressionChordBeats(chord.id, Number(e.target.value))}
                            className="rounded bg-[#18191c] border border-[#3a3e48] px-1 py-0.5 text-[10px] font-mono text-zinc-200 focus:outline-none"
                          >
                            {BEATS_PER_CHORD_OPTIONS.map((b) => (
                              <option key={b} value={b}>
                                {b}b
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            aria-label={`Move ${symbol} earlier`}
                            disabled={idx === 0}
                            onClick={() => moveProgressionChord(chord.id, -1)}
                            className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-30"
                          >
                            <ArrowUp className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Move ${symbol} later`}
                            disabled={idx === progressionChords.length - 1}
                            onClick={() => moveProgressionChord(chord.id, 1)}
                            className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-30"
                          >
                            <ArrowDown className="w-3 h-3" />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${symbol} from progression`}
                            onClick={() => removeProgressionChord(chord.id)}
                            className="p-0.5 text-zinc-400 hover:text-red-400"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}

              <button
                type="button"
                aria-label={progressionPlaying ? 'Fade out chord progression' : 'Play chord progression'}
                disabled={!progressionPlaying && progressionChords.length === 0}
                onClick={toggleProgressionPlayback}
                className={`w-full py-2 px-3 rounded font-semibold text-xs flex items-center justify-center gap-1.5 transition disabled:opacity-40 ${
                  progressionPlaying
                    ? 'bg-amber-600 hover:bg-amber-500 text-white'
                    : 'bg-[#ff6b00] hover:bg-orange-500 text-white'
                }`}
              >
                {progressionPlaying ? (
                  <>
                    <Square className="w-3 h-3 fill-current" />
                    Fade Out ({currentProgChord ? formatChordSymbol(currentProgChord.rootKey, currentProgChord.quality) : ''} · {progressionBpm} BPM)
                  </>
                ) : (
                  <>
                    <Play className="w-3.5 h-3.5 fill-current" />
                    Play Progression ({progressionBpm} BPM)
                  </>
                )}
              </button>
            </div>
          </div>
        )}
      </div>

      {audioError && <p role="alert" className="text-xs text-red-300">{audioError}</p>}

      {/* 2. Imported MP3 / WAV Pre-Service & Worship Tracks */}
      <div className="space-y-2">
        <div className="flex items-center justify-between">
          <span className="text-xs font-semibold text-zinc-300">MP3 / WAV Audio Tracks</span>
          <button
            onClick={() => onImportAudio('Pre-Service Music')}
            className="px-2.5 py-1 rounded bg-[#2e323c] hover:bg-[#3a3f4b] text-[11px] font-semibold text-cyan-300 flex items-center gap-1"
          >
            <FolderPlus className="w-3 h-3" /> + Import Audio
          </button>
        </div>

        {tracks.length === 0 ? (
          <div className="p-3 rounded border border-dashed border-[#343741] text-[11px] text-zinc-500 text-center">
            Import pre-service background songs or MP3 worship pads here.
          </div>
        ) : (
          <div className="space-y-1">
            {tracks.map((t) => {
              const active = playingTrackId === t.id
              return (
                <div
                  key={t.id}
                  data-audio-track-id={t.id}
                  onClick={() => playOrFadeOutTrack(t)}
                  className={`group px-2.5 py-2 rounded cursor-pointer flex items-center justify-between text-xs ${
                    active
                      ? 'bg-emerald-600/25 border border-emerald-500/50 text-emerald-200'
                      : 'bg-[#18191c] hover:bg-[#262930] text-zinc-200'
                  }`}
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Music className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    <span className="truncate">{t.title}</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {active && <span className="text-[10px] font-bold">Fade Out</span>}
                    <button
                      onClick={(e) => {
                        e.stopPropagation()
                        onDeleteAudio(t.id)
                      }}
                      className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-red-400"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>
    </div>
  )
}
