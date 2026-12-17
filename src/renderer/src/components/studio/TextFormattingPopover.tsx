import React, { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Play, Type, X } from 'lucide-react'
import {
  BackgroundEffectSettings,
  LineOverflowMode,
  LivePresentationState,
  OutputProfile,
  SlideTransitionStyle,
  TextEffectSettings,
  TextStyle
} from '@shared/types'
import { TextStyleControls } from './TextStyleControls'
import { TextAdjustment } from './TextAdjustment'
import { TEXT_RANGES } from '@shared/textRanges'
import { DEFAULT_TEXT_LAYOUT, normalizeTextLayout } from '@shared/textLayout'
import {
  DEFAULT_BACKGROUND_EFFECT,
  DEFAULT_SCREEN_BEHAVIOR,
  DEFAULT_TEXT_EFFECT,
  defaultProfileResetPatch,
  normalizeBackgroundEffect,
  normalizeScreenBehavior,
  normalizeTextEffect
} from '@shared/screenEffects'
import { ScaledMonitorFrame } from '../outputs/ScaledMonitorFrame'

interface Props {
  profiles: OutputProfile[]
  liveState: LivePresentationState
  onChange: (target: string, patch: Partial<OutputProfile>) => Promise<void>
  onClose: () => void
}

const textSettings = (profile: OutputProfile): Partial<OutputProfile> => {
  const behavior = normalizeScreenBehavior(profile)
  return {
    languageMode: profile.languageMode,
    verticalAlign: profile.verticalAlign,
    primaryFontSize: profile.primaryFontSize,
    secondaryFontSize: profile.secondaryFontSize,
    primaryColor: profile.primaryColor,
    secondaryColor: profile.secondaryColor,
    dimOpacity: profile.dimOpacity,
    primaryTextStyle: { ...profile.primaryTextStyle },
    secondaryTextStyle: { ...profile.secondaryTextStyle },
    customTextLayout: { ...normalizeTextLayout(profile.customTextLayout) },
    preserveLineBreaks: behavior.preserveLineBreaks,
    maxLines: behavior.maxLines,
    lineOverflowMode: behavior.lineOverflowMode,
    balanceLines: behavior.balanceLines,
    transitionStyle: behavior.transitionStyle,
    transitionDurationMs: behavior.transitionDurationMs,
    bgTransitionDurationMs: behavior.bgTransitionDurationMs,
    textEffect: normalizeTextEffect(profile.textEffect),
    backgroundEffect: normalizeBackgroundEffect(profile.backgroundEffect),
    nextPrimaryFontSize: behavior.nextPrimaryFontSize,
    nextSecondaryFontSize: behavior.nextSecondaryFontSize
  }
}

export const TextFormattingPopover: React.FC<Props> = ({ profiles, liveState, onChange, onClose }) => {
  const [drafts, setDrafts] = useState(() =>
    Object.fromEntries(profiles.map((profile) => [profile.id, { ...profile, ...textSettings(profile) }]))
  )
  const [target, setTarget] = useState('all')
  const [tab, setTab] = useState<'basic' | 'effects' | 'advanced' | 'position'>('basic')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const [previewAlt, setPreviewAlt] = useState(false)
  const [previewAnimating, setPreviewAnimating] = useState(false)
  const previewTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => () => {
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current)
  }, [])
  const [baseSlideA] = useState(() => liveState.currentSlide ?? {
    id: 'text-preview',
    primaryText: 'Ngợi khen Chúa\nBằng cả tấm lòng',
    secondaryText: 'Praise the Lord\nWith all my heart',
    sectionId: 'preview',
    sectionLabel: 'Preview',
    sectionType: 'Verse' as const,
    globalIndex: 0
  })
  const sampleSlideB = {
    id: 'text-preview-alt',
    primaryText: 'Đấng mở đường, Đấng làm phép lạ\nÁnh sáng trong bóng đêm',
    secondaryText: 'Way maker, miracle worker\nLight in the darkness',
    sectionId: 'preview-alt',
    sectionLabel: 'Preview 2',
    sectionType: 'Chorus' as const,
    globalIndex: 1
  }
  const sampleBgA = liveState.activeBackground ?? {
    id: -1,
    title: 'Preview Night',
    bin: 'Worship Designs' as const,
    mediaType: 'atmosphere' as const,
    url: 'radial-gradient(circle at 30% 30%, #1e3a8a 0%, #090b12 80%)',
    fitMode: 'cover' as const
  }
  const sampleBgB = {
    id: -2,
    title: 'Preview Worship',
    bin: 'Worship Designs' as const,
    mediaType: 'atmosphere' as const,
    url: 'radial-gradient(circle at 70% 35%, #581c87 0%, #0f172a 85%)',
    fitMode: 'cover' as const
  }
  const sample = {
    ...liveState,
    currentSlide: previewAlt ? sampleSlideB : baseSlideA,
    nextSlide: liveState.nextSlide ?? sampleSlideB,
    activeBackground: previewAlt ? sampleBgB : (liveState.activeBackground ?? sampleBgA),
    blackout: false,
    clearText: false,
    clearBackground: false,
    showLogo: false,
    foregroundMedia: null
  }

  const targets = profiles.filter((profile) =>
    target === 'all' ? profile.screenType === 'audience' : profile.id === target
  )
  const profile = targets[0] ? drafts[targets[0].id] : undefined
  const isStage = profile?.screenType === 'stage'
  const dirty = targets.some(
    (p) => JSON.stringify(textSettings(drafts[p.id])) !== JSON.stringify(textSettings(p))
  )

  const update = (patch: Partial<OutputProfile>): void => {
    setStatus('')
    setError('')
    setDrafts((current) => {
      const next = { ...current }
      for (const item of targets) next[item.id] = { ...current[item.id], ...patch }
      return next
    })
  }

  const updateStyle = async (key: 'primaryTextStyle' | 'secondaryTextStyle', patch: TextStyle): Promise<void> => {
    setStatus('')
    setDrafts((current) => {
      const next = { ...current }
      for (const item of targets) {
        next[item.id] = { ...current[item.id], [key]: { ...current[item.id][key], ...patch } }
      }
      return next
    })
  }

  const updateTextEffect = (patch: Partial<TextEffectSettings>): void => {
    setStatus('')
    setError('')
    setDrafts((current) => {
      const next = { ...current }
      for (const item of targets) {
        next[item.id] = {
          ...current[item.id],
          textEffect: { ...normalizeTextEffect(current[item.id].textEffect), ...patch }
        }
      }
      return next
    })
  }

  const updateBgEffect = (patch: Partial<BackgroundEffectSettings>): void => {
    setStatus('')
    setError('')
    setDrafts((current) => {
      const next = { ...current }
      for (const item of targets) {
        next[item.id] = {
          ...current[item.id],
          backgroundEffect: { ...normalizeBackgroundEffect(current[item.id].backgroundEffect), ...patch }
        }
      }
      return next
    })
  }

  const layout = normalizeTextLayout(profile?.customTextLayout)
  const behavior = normalizeScreenBehavior(profile)
  const tEffect = normalizeTextEffect(profile?.textEffect)
  const bEffect = normalizeBackgroundEffect(profile?.backgroundEffect)

  const triggerFadePreview = (): void => {
    if (previewTimerRef.current) clearTimeout(previewTimerRef.current)
    setPreviewAnimating(true)
    setPreviewAlt((prev) => !prev)
    const waitMs = Math.max(behavior.transitionDurationMs, behavior.bgTransitionDurationMs) + 250
    previewTimerRef.current = setTimeout(() => {
      setPreviewAnimating(false)
      previewTimerRef.current = null
    }, waitMs)
  }

  const move = (element: HTMLDivElement, x: number, y: number): void => {
    const bounds = element.getBoundingClientRect()
    update({
      verticalAlign: 'custom',
      customTextLayout: normalizeTextLayout({
        ...layout,
        x: Math.round(((x - bounds.left) / bounds.width) * 100),
        y: Math.round(((y - bounds.top) / bounds.height) * 100)
      })
    })
  }

  const tabs = (
    isStage
      ? ([['basic', 'Basic']] as const)
      : ([
          ['basic', 'Basic'],
          ['effects', 'Effects & Fade'],
          ['advanced', 'Advanced text settings'],
          ['position', 'Custom position']
        ] as const)
  )
  const activeTab = isStage && tab !== 'basic' ? 'basic' : tab

  return createPortal(
    <div className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-4 app-no-drag">
      <section
        role="dialog"
        aria-modal="true"
        aria-label="Text formatting"
        className="studio-text-window bg-[#232529] border border-[#454852] rounded-xl shadow-2xl flex flex-col overflow-hidden text-zinc-200"
      >
        <header className="flex justify-between items-center px-5 py-3 border-b border-[#3b3e47]">
          <h2 className="font-semibold flex items-center gap-2">
            <Type size={18} />
            Text & Screen Settings
          </h2>
          <button
            aria-label="Close text formatting"
            disabled={busy}
            onClick={onClose}
            className="studio-icon-button"
          >
            <X size={18} />
          </button>
        </header>

        <div className="flex-1 min-h-0 grid grid-cols-2">
          <div className="p-5 border-r border-[#3b3e47] flex flex-col gap-4 min-h-0 overflow-y-auto">
            <label className="text-xs space-y-2">
              <span className="block text-zinc-400">Apply to screen</span>
              <select
                disabled={busy}
                aria-label="Formatting target"
                value={target}
                onChange={(event) => {
                  const nextTarget = event.target.value
                  setTarget(nextTarget)
                  setStatus('')
                  setRevision((value) => value + 1)
                  const picked = profiles.find((p) => p.id === nextTarget)
                  if (picked?.screenType === 'stage') setTab('basic')
                }}
                className="studio-field w-full"
              >
                <option value="all">All audience screens</option>
                {profiles.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} ({p.screenType === 'stage' ? 'Stage' : 'Audience'})
                  </option>
                ))}
              </select>
            </label>

            <div className="flex items-center justify-between gap-2 text-xs text-cyan-300">
              <span>Draft preview · {target === 'all' ? `previewing ${profile?.name ?? 'audience'}` : profile?.name}</span>
              {!isStage && profile && (
                <button
                  type="button"
                  onClick={triggerFadePreview}
                  className="px-2.5 py-1 rounded bg-[#2e323c] hover:bg-[#3c414e] text-[11px] font-semibold text-white flex items-center gap-1"
                  title="Switch between two sample slides and backgrounds to preview your fade timing"
                >
                  <Play className="w-3 h-3 fill-current text-orange-400" />
                  Preview fade
                </button>
              )}
            </div>

            {profile && (
              <div
                role={!isStage && activeTab === 'position' ? 'button' : undefined}
                tabIndex={!isStage && activeTab === 'position' ? 0 : undefined}
                aria-label="Drag to position audience text"
                className={`relative ${!isStage && activeTab === 'position' ? 'cursor-move touch-none' : ''}`}
                onPointerDown={(event) => {
                  if (isStage || activeTab !== 'position') return
                  event.currentTarget.setPointerCapture(event.pointerId)
                  move(event.currentTarget, event.clientX, event.clientY)
                }}
                onPointerMove={(event) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    move(event.currentTarget, event.clientX, event.clientY)
                  }
                }}
                onPointerUp={(event) => {
                  if (event.currentTarget.hasPointerCapture(event.pointerId)) {
                    event.currentTarget.releasePointerCapture(event.pointerId)
                  }
                }}
                onKeyDown={(event) => {
                  if (isStage || activeTab !== 'position') return
                  const delta = {
                    ArrowLeft: [-1, 0],
                    ArrowRight: [1, 0],
                    ArrowUp: [0, -1],
                    ArrowDown: [0, 1]
                  }[event.key]
                  if (delta) {
                    event.preventDefault()
                    update({
                      verticalAlign: 'custom',
                      customTextLayout: normalizeTextLayout({
                        ...layout,
                        x: layout.x + delta[0],
                        y: layout.y + delta[1]
                      })
                    })
                  }
                }}
              >
                <ScaledMonitorFrame
                  staticMedia={!previewAnimating}
                  className="w-full aspect-video pointer-events-none rounded border border-[#454852]"
                  profile={profile}
                  liveState={sample}
                />
              </div>
            )}

            <p className="text-xs leading-relaxed text-zinc-400">
              Changes stay in this preview until you click Apply. Cancel discards unapplied changes. Preview uses a still background.
            </p>
            {target === 'all' && profiles.filter((p) => p.screenType === 'audience').length > 1 && (
              <p className="text-xs text-zinc-400">
                Changes apply to every audience screen. Select one screen above (e.g. LED or Stage) for independent line breaks, effects, or sizes.
              </p>
            )}
          </div>

          <div className="min-h-0 flex flex-col">
            <div className="flex gap-1 px-3 pt-3 shrink-0 flex-wrap" role="tablist" aria-label="Text settings sections">
              {tabs.map(([id, label]) => (
                <button
                  key={id}
                  role="tab"
                  aria-selected={activeTab === id}
                  onClick={() => setTab(id)}
                  className={`px-3 py-2 text-xs rounded ${
                    activeTab === id ? 'bg-blue-600 text-white' : 'bg-[#32353e] text-zinc-300'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <fieldset disabled={busy} className="p-5 space-y-5 overflow-y-auto flex-1 min-h-0" role="tabpanel">
              {!profile ? (
                <p>Add an audience or stage screen in Screens to format text.</p>
              ) : (
                <>
                  {activeTab === 'basic' && (
                    <>
                      <div>
                        <div className="studio-field-label">Languages</div>
                        <div className="studio-segmented grid grid-cols-3">
                          {(
                            [
                              ['both', 'Both'],
                              ['primary', 'Language 1'],
                              ['secondary', 'Language 2']
                            ] as const
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              aria-pressed={profile.languageMode === id}
                              onClick={() => update({ languageMode: id })}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      </div>

                      {!isStage && (
                        <div>
                          <div className="studio-field-label">Text position</div>
                          <div className="studio-segmented grid grid-cols-3">
                            {(['top', 'center', 'bottom'] as const).map((id) => (
                              <button
                                key={id}
                                aria-label={`Align text ${id}`}
                                aria-pressed={profile.verticalAlign === id}
                                onClick={() => update({ verticalAlign: id })}
                              >
                                {id[0].toUpperCase() + id.slice(1)}
                              </button>
                            ))}
                          </div>
                        </div>
                      )}

                      {(['primary', 'secondary'] as const).map((language) => {
                        const size = language === 'primary' ? 'primaryFontSize' : 'secondaryFontSize'
                        const color = language === 'primary' ? 'primaryColor' : 'secondaryColor'
                        const label = language === 'primary' ? 'Language 1' : 'Language 2'
                        const defSize = isStage ? (language === 'primary' ? 60 : 40) : language === 'primary' ? 64 : 42
                        return (
                          <div key={language} className="space-y-2">
                            <div className="studio-field-label">
                              {isStage ? `Current ${label}` : label} · {profile[size]} px
                            </div>
                            <TextAdjustment
                              label="Font size"
                              ariaLabel={`${label} font size`}
                              value={profile[size]}
                              {...TEXT_RANGES.fontSize}
                              unit="px"
                              defaultValue={defSize}
                              onChange={(value) => update({ [size]: value })}
                              trailing={
                                <input
                                  aria-label={`${label} text color`}
                                  type="color"
                                  className="studio-color-input shrink-0"
                                  value={profile[color]}
                                  onChange={(event) => update({ [color]: event.target.value })}
                                />
                              }
                            />
                          </div>
                        )
                      })}

                      {isStage && (
                        <div className="pt-3 border-t border-[#3b3e47] space-y-3">
                          <div className="studio-field-label font-semibold text-zinc-200">
                            Next Lyrics Preview Size (under LIVE lyrics)
                          </div>
                          <TextAdjustment
                            label="Next Language 1 font size"
                            ariaLabel="Next Language 1 font size"
                            value={behavior.nextPrimaryFontSize}
                            {...TEXT_RANGES.nextPrimaryFontSize}
                            unit="px"
                            defaultValue={DEFAULT_SCREEN_BEHAVIOR.nextPrimaryFontSize}
                            onChange={(value) => update({ nextPrimaryFontSize: value })}
                          />
                          <TextAdjustment
                            label="Next Language 2 font size"
                            ariaLabel="Next Language 2 font size"
                            value={behavior.nextSecondaryFontSize}
                            {...TEXT_RANGES.nextSecondaryFontSize}
                            unit="px"
                            defaultValue={DEFAULT_SCREEN_BEHAVIOR.nextSecondaryFontSize}
                            onChange={(value) => update({ nextSecondaryFontSize: value })}
                          />
                        </div>
                      )}

                      <div className="pt-3 border-t border-[#3b3e47] space-y-3">
                        <div className="flex items-center justify-between gap-2 flex-wrap">
                          <div className="studio-field-label font-semibold text-zinc-200 mb-0">
                            Lyrics Line Behavior (per screen)
                          </div>
                          <div className="flex gap-1">
                            <button
                              type="button"
                              onClick={() => update({ preserveLineBreaks: true, maxLines: 0, balanceLines: true, lineOverflowMode: 'fit' })}
                              className="px-2 py-0.5 rounded bg-[#32353e] hover:bg-[#3f434e] text-[10px] font-semibold text-zinc-200"
                              title="Keep Enter breaks from song editor (best for TVs)"
                            >
                              TV (Keep breaks)
                            </button>
                            <button
                              type="button"
                              onClick={() => update({ preserveLineBreaks: false, maxLines: 1, balanceLines: true, lineOverflowMode: 'fit' })}
                              className="px-2 py-0.5 rounded bg-[#32353e] hover:bg-[#3f434e] text-[10px] font-semibold text-cyan-300"
                              title="1 line for Language 1 + 1 line for Language 2 (2 lines total, auto-fitted)"
                            >
                              LED (1+1 lines)
                            </button>
                            <button
                              type="button"
                              onClick={() => update({ preserveLineBreaks: false, maxLines: 2, balanceLines: true, lineOverflowMode: 'fit' })}
                              className="px-2 py-0.5 rounded bg-[#32353e] hover:bg-[#3f434e] text-[10px] font-semibold text-zinc-200"
                              title="Up to 2 balanced lines per language"
                            >
                              Compact (2+2)
                            </button>
                          </div>
                        </div>
                        <div className="studio-segmented grid grid-cols-2">
                          <button
                            aria-label="Keep line breaks"
                            aria-pressed={behavior.preserveLineBreaks}
                            onClick={() => update({ preserveLineBreaks: true })}
                          >
                            Keep line breaks
                          </button>
                          <button
                            aria-label="No line breaks"
                            aria-pressed={!behavior.preserveLineBreaks}
                            onClick={() => update({ preserveLineBreaks: false })}
                          >
                            No line breaks (flow)
                          </button>
                        </div>

                        <label className="flex items-center justify-between gap-2 text-[11px] text-zinc-300 cursor-pointer">
                          <span>Balance wrapped lines (prevent 1–2 orphan words)</span>
                          <input
                            type="checkbox"
                            aria-label="Balance wrapped lines"
                            checked={behavior.balanceLines}
                            onChange={(e) => update({ balanceLines: e.target.checked })}
                            className="accent-blue-500"
                          />
                        </label>

                        <div className="space-y-1.5">
                          <div className="flex items-center justify-between text-[11px] text-zinc-400">
                            <span>
                              Max lines per language: <b className="text-zinc-200">{behavior.maxLines === 0 ? 'All lines' : `${behavior.maxLines} line${behavior.maxLines === 1 ? '' : 's'}`}</b>
                            </span>
                            <div className="flex gap-1">
                              {[0, 1, 2, 3, 4].map((n) => (
                                <button
                                  key={n}
                                  type="button"
                                  aria-label={n === 0 ? 'Show all lines' : `Limit to ${n} lines`}
                                  aria-pressed={behavior.maxLines === n}
                                  onClick={() => update({ maxLines: n })}
                                  className={`px-2 py-0.5 rounded text-[10px] font-semibold ${
                                    behavior.maxLines === n
                                      ? 'bg-blue-600 text-white'
                                      : 'bg-[#32353e] text-zinc-300 hover:bg-[#3f434e]'
                                  }`}
                                >
                                  {n === 0 ? 'All' : n}
                                </button>
                              ))}
                            </div>
                          </div>
                          <TextAdjustment
                            label="Max lines per language (0 = all)"
                            ariaLabel="Max lines per slide"
                            value={behavior.maxLines}
                            {...TEXT_RANGES.maxLines}
                            unit="lines"
                            defaultValue={DEFAULT_SCREEN_BEHAVIOR.maxLines}
                            onChange={(value) => update({ maxLines: Math.round(value) })}
                          />
                        </div>

                        {behavior.maxLines > 0 && (
                          <div>
                            <div className="studio-field-label">If lyrics have more than {behavior.maxLines} line{behavior.maxLines === 1 ? '' : 's'}</div>
                            <div className="studio-segmented grid grid-cols-2">
                              <button
                                aria-label="Auto-fit size to keep all words"
                                aria-pressed={behavior.lineOverflowMode === 'fit'}
                                onClick={() => update({ lineOverflowMode: 'fit' as LineOverflowMode })}
                              >
                                Auto-fit size (keep all words)
                              </button>
                              <button
                                aria-label="Cut extra lines"
                                aria-pressed={behavior.lineOverflowMode === 'clip'}
                                onClick={() => update({ lineOverflowMode: 'clip' as LineOverflowMode })}
                              >
                                Cut extra lines
                              </button>
                            </div>
                          </div>
                        )}
                      </div>
                    </>
                  )}

                  {activeTab === 'effects' && !isStage && (
                    <div className="space-y-5">
                      <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                          <div className="studio-field-label font-semibold text-zinc-200 mb-0">
                            Slide Transition & Fade Time
                          </div>
                          <button
                            type="button"
                            onClick={triggerFadePreview}
                            className="px-2.5 py-1 rounded bg-[#32353e] hover:bg-[#3e424e] text-[11px] font-semibold text-white flex items-center gap-1"
                          >
                            <Play className="w-3 h-3 fill-current text-orange-400" />
                            Preview fade
                          </button>
                        </div>
                        <div className="studio-segmented grid grid-cols-4">
                          {(
                            [
                              ['cut', 'Cut'],
                              ['fade', 'Fade'],
                              ['slide-up', 'Slide Up'],
                              ['zoom', 'Zoom']
                            ] as const
                          ).map(([id, label]) => (
                            <button
                              key={id}
                              aria-label={`Transition ${label}`}
                              aria-pressed={behavior.transitionStyle === id}
                              onClick={() => update({ transitionStyle: id as SlideTransitionStyle })}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        <TextAdjustment
                          label="Text fade time"
                          ariaLabel="Text fade time"
                          value={behavior.transitionDurationMs}
                          {...TEXT_RANGES.transitionDurationMs}
                          unit="ms"
                          defaultValue={DEFAULT_SCREEN_BEHAVIOR.transitionDurationMs}
                          onChange={(value) => update({ transitionDurationMs: Math.round(value) })}
                        />
                        <TextAdjustment
                          label="Background fade time"
                          ariaLabel="Background fade time"
                          value={behavior.bgTransitionDurationMs}
                          {...TEXT_RANGES.bgTransitionDurationMs}
                          unit="ms"
                          defaultValue={DEFAULT_SCREEN_BEHAVIOR.bgTransitionDurationMs}
                          onChange={(value) => update({ bgTransitionDurationMs: Math.round(value) })}
                        />
                      </div>

                      <div className="pt-3 border-t border-[#3b3e47] space-y-3">
                        <div className="studio-field-label font-semibold text-zinc-200">Text Effects</div>
                        <TextAdjustment
                          label="Shadow blur"
                          ariaLabel="Text shadow blur"
                          value={tEffect.shadowBlur}
                          {...TEXT_RANGES.shadowBlur}
                          unit="px"
                          defaultValue={DEFAULT_TEXT_EFFECT.shadowBlur}
                          onChange={(value) => updateTextEffect({ shadowBlur: value })}
                        />
                        <TextAdjustment
                          label="Shadow opacity"
                          ariaLabel="Text shadow opacity"
                          value={tEffect.shadowOpacity}
                          {...TEXT_RANGES.shadowOpacity}
                          unit="%"
                          defaultValue={DEFAULT_TEXT_EFFECT.shadowOpacity}
                          onChange={(value) => updateTextEffect({ shadowOpacity: value })}
                        />
                        <TextAdjustment
                          label="Outline / stroke"
                          ariaLabel="Text outline width"
                          value={tEffect.outlineWidth}
                          {...TEXT_RANGES.outlineWidth}
                          unit="px"
                          defaultValue={DEFAULT_TEXT_EFFECT.outlineWidth}
                          onChange={(value) => updateTextEffect({ outlineWidth: value })}
                          trailing={
                            <input
                              aria-label="Text outline color"
                              type="color"
                              className="studio-color-input shrink-0"
                              value={tEffect.outlineColor}
                              onChange={(event) => updateTextEffect({ outlineColor: event.target.value })}
                            />
                          }
                        />
                        <TextAdjustment
                          label="Glow intensity"
                          ariaLabel="Text glow intensity"
                          value={tEffect.glowIntensity}
                          {...TEXT_RANGES.glowIntensity}
                          unit="px"
                          defaultValue={DEFAULT_TEXT_EFFECT.glowIntensity}
                          onChange={(value) => updateTextEffect({ glowIntensity: value })}
                          trailing={
                            <input
                              aria-label="Text glow color"
                              type="color"
                              className="studio-color-input shrink-0"
                              value={tEffect.glowColor}
                              onChange={(event) => updateTextEffect({ glowColor: event.target.value })}
                            />
                          }
                        />
                        <TextAdjustment
                          label="Lyric box darkness"
                          ariaLabel="Lyric box darkness"
                          value={tEffect.backdropOpacity}
                          {...TEXT_RANGES.backdropOpacity}
                          unit="%"
                          defaultValue={DEFAULT_TEXT_EFFECT.backdropOpacity}
                          onChange={(value) => updateTextEffect({ backdropOpacity: value })}
                        />
                        <TextAdjustment
                          label="Lyric box blur"
                          ariaLabel="Lyric box blur"
                          value={tEffect.backdropBlur}
                          {...TEXT_RANGES.backdropBlur}
                          unit="px"
                          defaultValue={DEFAULT_TEXT_EFFECT.backdropBlur}
                          onChange={(value) => updateTextEffect({ backdropBlur: value })}
                        />
                      </div>

                      <div className="pt-3 border-t border-[#3b3e47] space-y-3">
                        <div className="studio-field-label font-semibold text-zinc-200">Background Effects</div>
                        <TextAdjustment
                          label="Background dim"
                          ariaLabel="Background dim"
                          value={Math.round(profile.dimOpacity * 100)}
                          {...TEXT_RANGES.dimPercent}
                          unit="%"
                          defaultValue={35}
                          onChange={(value) => update({ dimOpacity: Math.round(value) / 100 })}
                        />
                        <TextAdjustment
                          label="Background blur"
                          ariaLabel="Background blur"
                          value={bEffect.blur}
                          {...TEXT_RANGES.bgBlur}
                          unit="px"
                          defaultValue={DEFAULT_BACKGROUND_EFFECT.blur}
                          onChange={(value) => updateBgEffect({ blur: value })}
                        />
                        <TextAdjustment
                          label="Brightness"
                          ariaLabel="Background brightness"
                          value={bEffect.brightness}
                          {...TEXT_RANGES.bgBrightness}
                          unit="%"
                          defaultValue={DEFAULT_BACKGROUND_EFFECT.brightness}
                          onChange={(value) => updateBgEffect({ brightness: value })}
                        />
                        <TextAdjustment
                          label="Contrast"
                          ariaLabel="Background contrast"
                          value={bEffect.contrast}
                          {...TEXT_RANGES.bgContrast}
                          unit="%"
                          defaultValue={DEFAULT_BACKGROUND_EFFECT.contrast}
                          onChange={(value) => updateBgEffect({ contrast: value })}
                        />
                        <TextAdjustment
                          label="Saturation"
                          ariaLabel="Background saturation"
                          value={bEffect.saturation}
                          {...TEXT_RANGES.bgSaturation}
                          unit="%"
                          defaultValue={DEFAULT_BACKGROUND_EFFECT.saturation}
                          onChange={(value) => updateBgEffect({ saturation: value })}
                        />
                      </div>
                    </div>
                  )}

                  {activeTab === 'advanced' && !isStage && (
                    <>
                      <div className="grid grid-cols-2 gap-4">
                        {(['primary', 'secondary'] as const).map((language) => {
                          const key = language === 'primary' ? 'primaryTextStyle' : 'secondaryTextStyle'
                          return (
                            <div key={language} className="space-y-3 min-w-0">
                              <div className="studio-field-label">
                                {language === 'primary' ? 'Language 1' : 'Language 2'}
                              </div>
                              <TextStyleControls
                                key={`${target}-${language}-${revision}`}
                                value={profile[key]}
                                secondary={language === 'secondary'}
                                onChange={(patch) => updateStyle(key, patch)}
                              />
                            </div>
                          )
                        })}
                      </div>
                      <p className="text-xs text-zinc-400">
                        Custom fonts must be installed on this PC. Width and height stretch are independent. Use the number boxes for precise values and ↺ to reset one control. Check long lyrics in the preview before applying.
                      </p>
                    </>
                  )}

                  {activeTab === 'position' && !isStage && (
                    <>
                      <p className="text-xs text-zinc-400">
                        Drag in the preview or use these controls. This updates only the draft.
                      </p>
                      {(
                        [
                          ['x', 'Horizontal position', TEXT_RANGES.position, '%'],
                          ['y', 'Vertical position', TEXT_RANGES.position, '%'],
                          ['width', 'Text box width', TEXT_RANGES.boxWidth, '%'],
                          ['languageGap', 'Language spacing', TEXT_RANGES.languageGap, 'px']
                        ] as const
                      ).map(([key, label, range, unit]) => (
                        <TextAdjustment
                          key={key}
                          label={label}
                          value={layout[key]}
                          {...range}
                          unit={unit}
                          defaultValue={DEFAULT_TEXT_LAYOUT[key]}
                          onChange={(value) =>
                            update({
                              verticalAlign: 'custom',
                              customTextLayout: { ...layout, [key]: value }
                            })
                          }
                        />
                      ))}
                      <label className="flex items-center justify-between text-xs">
                        Text alignment
                        <select
                          aria-label="Custom text alignment"
                          className="studio-field"
                          value={layout.align}
                          onChange={(event) =>
                            update({
                              verticalAlign: 'custom',
                              customTextLayout: {
                                ...layout,
                                align: event.target.value as 'left' | 'center' | 'right'
                              }
                            })
                          }
                        >
                          <option value="left">Left</option>
                          <option value="center">Center</option>
                          <option value="right">Right</option>
                        </select>
                      </label>
                    </>
                  )}
                </>
              )}
            </fieldset>
          </div>
        </div>

        <footer className="px-5 py-3 border-t border-[#3b3e47] flex items-center gap-3 text-xs">
          <button
            disabled={busy || !profile}
            className="studio-field"
            onClick={() => {
              if (!profile) return
              update(defaultProfileResetPatch(profile.screenType))
              setRevision((value) => value + 1)
            }}
          >
            Reset text to defaults
          </button>
          <div className="flex-1" role="status">
            {error ? (
              <span role="alert" className="text-red-300">
                {error}
              </span>
            ) : (
              status || (dirty ? 'Unapplied changes' : 'No unapplied changes')
            )}
          </div>
          <button disabled={busy} onClick={onClose} className="studio-field">
            Cancel
          </button>
          <button
            disabled={busy || !profile || !dirty}
            className="rounded bg-blue-600 px-5 py-2 font-semibold text-white disabled:opacity-40"
            onClick={async () => {
              setBusy(true)
              setError('')
              try {
                for (const item of targets) await onChange(item.id, textSettings(drafts[item.id]))
                setStatus('Applied to selected screen(s).')
              } catch (err) {
                setError(err instanceof Error ? err.message : 'Could not apply text settings.')
              } finally {
                setBusy(false)
              }
            }}
          >
            {busy ? 'Applying…' : 'Apply'}
          </button>
        </footer>
      </section>
    </div>,
    document.body
  )
}
