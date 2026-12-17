import type { CSSProperties } from 'react'
import type {
  BackgroundEffectSettings,
  LineOverflowMode,
  OutputProfile,
  ScreenType,
  SlideTransitionStyle,
  TextEffectSettings
} from './types'
import { DEFAULT_TEXT_LAYOUT } from './textLayout'
import { TEXT_RANGES, clampTextValue } from './textRanges'

export const DEFAULT_TEXT_EFFECT: Required<TextEffectSettings> = {
  shadowBlur: 18,
  shadowOpacity: 92,
  outlineWidth: 0,
  outlineColor: '#000000',
  glowIntensity: 0,
  glowColor: '#ffffff',
  backdropOpacity: 0,
  backdropBlur: 0
}

export const DEFAULT_BACKGROUND_EFFECT: Required<BackgroundEffectSettings> = {
  blur: 0,
  brightness: 100,
  contrast: 100,
  saturation: 100
}

export const DEFAULT_SCREEN_BEHAVIOR = {
  preserveLineBreaks: true,
  maxLines: 0,
  lineOverflowMode: 'fit' as LineOverflowMode,
  balanceLines: true,
  transitionStyle: 'fade' as SlideTransitionStyle,
  transitionDurationMs: 300,
  bgTransitionDurationMs: 500,
  nextPrimaryFontSize: 36,
  nextSecondaryFontSize: 30
}

const TRANSITION_STYLES: readonly SlideTransitionStyle[] = ['fade', 'slide-up', 'zoom', 'cut']
const OVERFLOW_MODES: readonly LineOverflowMode[] = ['fit', 'clip']

function safeColor(value: unknown, fallback: string): string {
  return typeof value === 'string' && /^#[0-9a-fA-F]{6}$/.test(value.trim()) ? value.trim() : fallback
}

export function normalizeTextEffect(effect?: TextEffectSettings): Required<TextEffectSettings> {
  return {
    shadowBlur: clampTextValue(effect?.shadowBlur, TEXT_RANGES.shadowBlur, DEFAULT_TEXT_EFFECT.shadowBlur),
    shadowOpacity: clampTextValue(effect?.shadowOpacity, TEXT_RANGES.shadowOpacity, DEFAULT_TEXT_EFFECT.shadowOpacity),
    outlineWidth: clampTextValue(effect?.outlineWidth, TEXT_RANGES.outlineWidth, DEFAULT_TEXT_EFFECT.outlineWidth),
    outlineColor: safeColor(effect?.outlineColor, DEFAULT_TEXT_EFFECT.outlineColor),
    glowIntensity: clampTextValue(effect?.glowIntensity, TEXT_RANGES.glowIntensity, DEFAULT_TEXT_EFFECT.glowIntensity),
    glowColor: safeColor(effect?.glowColor, DEFAULT_TEXT_EFFECT.glowColor),
    backdropOpacity: clampTextValue(effect?.backdropOpacity, TEXT_RANGES.backdropOpacity, DEFAULT_TEXT_EFFECT.backdropOpacity),
    backdropBlur: clampTextValue(effect?.backdropBlur, TEXT_RANGES.backdropBlur, DEFAULT_TEXT_EFFECT.backdropBlur)
  }
}

export function normalizeBackgroundEffect(effect?: BackgroundEffectSettings): Required<BackgroundEffectSettings> {
  return {
    blur: clampTextValue(effect?.blur, TEXT_RANGES.bgBlur, DEFAULT_BACKGROUND_EFFECT.blur),
    brightness: clampTextValue(effect?.brightness, TEXT_RANGES.bgBrightness, DEFAULT_BACKGROUND_EFFECT.brightness),
    contrast: clampTextValue(effect?.contrast, TEXT_RANGES.bgContrast, DEFAULT_BACKGROUND_EFFECT.contrast),
    saturation: clampTextValue(effect?.saturation, TEXT_RANGES.bgSaturation, DEFAULT_BACKGROUND_EFFECT.saturation)
  }
}

export function normalizeScreenBehavior(profile?: Partial<OutputProfile>) {
  const style = TRANSITION_STYLES.includes(profile?.transitionStyle as SlideTransitionStyle)
    ? (profile!.transitionStyle as SlideTransitionStyle)
    : DEFAULT_SCREEN_BEHAVIOR.transitionStyle
  const overflowMode = OVERFLOW_MODES.includes(profile?.lineOverflowMode as LineOverflowMode)
    ? (profile!.lineOverflowMode as LineOverflowMode)
    : DEFAULT_SCREEN_BEHAVIOR.lineOverflowMode
  return {
    preserveLineBreaks: profile?.preserveLineBreaks ?? DEFAULT_SCREEN_BEHAVIOR.preserveLineBreaks,
    maxLines: Math.round(clampTextValue(profile?.maxLines, TEXT_RANGES.maxLines, DEFAULT_SCREEN_BEHAVIOR.maxLines)),
    lineOverflowMode: overflowMode,
    balanceLines: profile?.balanceLines ?? DEFAULT_SCREEN_BEHAVIOR.balanceLines,
    transitionStyle: style,
    transitionDurationMs: Math.round(
      clampTextValue(profile?.transitionDurationMs, TEXT_RANGES.transitionDurationMs, DEFAULT_SCREEN_BEHAVIOR.transitionDurationMs)
    ),
    bgTransitionDurationMs: Math.round(
      clampTextValue(profile?.bgTransitionDurationMs, TEXT_RANGES.bgTransitionDurationMs, DEFAULT_SCREEN_BEHAVIOR.bgTransitionDurationMs)
    ),
    nextPrimaryFontSize: Math.round(
      clampTextValue(profile?.nextPrimaryFontSize, TEXT_RANGES.nextPrimaryFontSize, DEFAULT_SCREEN_BEHAVIOR.nextPrimaryFontSize)
    ),
    nextSecondaryFontSize: Math.round(
      clampTextValue(profile?.nextSecondaryFontSize, TEXT_RANGES.nextSecondaryFontSize, DEFAULT_SCREEN_BEHAVIOR.nextSecondaryFontSize)
    )
  }
}

/** Formats lyrics according to per-screen line-break preference and optional line cap. */
export function formatLyricLines(
  text: string,
  preserveLineBreaks = true,
  maxLines = 0,
  lineOverflowMode: LineOverflowMode = 'fit'
): string {
  if (!text) return ''
  const limit = Math.max(0, Math.round(maxLines))
  if (!preserveLineBreaks) {
    return text.replace(/\r?\n+/g, ' ').replace(/\s{2,}/g, ' ').trim()
  }
  if (limit > 0) {
    const lines = text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean)
    if (lines.length <= limit) return lines.join('\n')
    if (lineOverflowMode === 'clip') {
      return lines.slice(0, limit).join('\n')
    }
    if (limit === 1) return lines.join(' ')
    // Regroup extra lines evenly into `limit` lines so no lyrics are lost.
    const groups: string[] = []
    for (let i = 0; i < limit; i++) {
      const start = Math.round((i * lines.length) / limit)
      const end = Math.round(((i + 1) * lines.length) / limit)
      const chunk = lines.slice(start, end).join(' ').trim()
      if (chunk) groups.push(chunk)
    }
    return groups.join('\n')
  }
  return text
}

/** CSS clamp that keeps wrapped lines within maxLines even when a single line wraps. */
export function lineClampStyle(maxLines = 0): CSSProperties | undefined {
  const limit = Math.max(0, Math.round(maxLines))
  if (limit <= 0) return undefined
  return {
    display: '-webkit-box',
    WebkitLineClamp: limit,
    WebkitBoxOrient: 'vertical',
    overflow: 'hidden'
  }
}

export function buildLyricTextShadow(effect?: TextEffectSettings): string {
  const e = normalizeTextEffect(effect)
  const parts: string[] = []
  if (e.shadowOpacity > 0 && e.shadowBlur > 0) {
    const alpha = Math.round((e.shadowOpacity / 100) * 100) / 100
    parts.push(`0 4px ${e.shadowBlur}px rgba(0,0,0,${alpha})`)
    parts.push(`0 2px 6px rgba(0,0,0,${Math.min(1, alpha + 0.05)})`)
  }
  if (e.glowIntensity > 0) {
    parts.push(`0 0 ${e.glowIntensity}px ${e.glowColor}`)
    parts.push(`0 0 ${Math.round(e.glowIntensity * 1.8)}px ${e.glowColor}`)
  }
  return parts.length > 0 ? parts.join(', ') : 'none'
}

export function buildLyricTextStroke(effect?: TextEffectSettings): string | undefined {
  const e = normalizeTextEffect(effect)
  if (e.outlineWidth <= 0) return undefined
  return `${e.outlineWidth}px ${e.outlineColor}`
}

export function buildLyricBackdropStyle(effect?: TextEffectSettings): CSSProperties | undefined {
  const e = normalizeTextEffect(effect)
  if (e.backdropOpacity <= 0 && e.backdropBlur <= 0) return undefined
  return {
    backgroundColor: `rgba(0, 0, 0, ${e.backdropOpacity / 100})`,
    backdropFilter: e.backdropBlur > 0 ? `blur(${e.backdropBlur}px)` : undefined,
    padding: '28px 44px',
    borderRadius: '24px'
  }
}

export function buildBackgroundFilter(effect?: BackgroundEffectSettings): string | undefined {
  const e = normalizeBackgroundEffect(effect)
  const parts: string[] = []
  if (e.blur > 0) parts.push(`blur(${e.blur}px)`)
  if (e.brightness !== 100) parts.push(`brightness(${e.brightness}%)`)
  if (e.contrast !== 100) parts.push(`contrast(${e.contrast}%)`)
  if (e.saturation !== 100) parts.push(`saturate(${e.saturation}%)`)
  return parts.length > 0 ? parts.join(' ') : undefined
}

export function defaultProfileResetPatch(screenType: ScreenType): Partial<OutputProfile> {
  if (screenType === 'stage') {
    return {
      languageMode: 'both',
      verticalAlign: 'center',
      primaryFontSize: 60,
      secondaryFontSize: 40,
      primaryColor: '#FFFFFF',
      secondaryColor: '#FDE047',
      dimOpacity: 0,
      primaryTextStyle: {},
      secondaryTextStyle: {},
      customTextLayout: { ...DEFAULT_TEXT_LAYOUT },
      preserveLineBreaks: DEFAULT_SCREEN_BEHAVIOR.preserveLineBreaks,
      maxLines: DEFAULT_SCREEN_BEHAVIOR.maxLines,
      lineOverflowMode: DEFAULT_SCREEN_BEHAVIOR.lineOverflowMode,
      balanceLines: DEFAULT_SCREEN_BEHAVIOR.balanceLines,
      transitionStyle: DEFAULT_SCREEN_BEHAVIOR.transitionStyle,
      transitionDurationMs: DEFAULT_SCREEN_BEHAVIOR.transitionDurationMs,
      bgTransitionDurationMs: DEFAULT_SCREEN_BEHAVIOR.bgTransitionDurationMs,
      textEffect: { ...DEFAULT_TEXT_EFFECT },
      backgroundEffect: { ...DEFAULT_BACKGROUND_EFFECT },
      nextPrimaryFontSize: DEFAULT_SCREEN_BEHAVIOR.nextPrimaryFontSize,
      nextSecondaryFontSize: DEFAULT_SCREEN_BEHAVIOR.nextSecondaryFontSize
    }
  }
  return {
    languageMode: 'both',
    verticalAlign: 'center',
    primaryFontSize: 64,
    secondaryFontSize: 42,
    primaryColor: '#FFFFFF',
    secondaryColor: '#FCD34D',
    dimOpacity: 0.35,
    primaryTextStyle: {},
    secondaryTextStyle: {},
    customTextLayout: { ...DEFAULT_TEXT_LAYOUT },
    preserveLineBreaks: DEFAULT_SCREEN_BEHAVIOR.preserveLineBreaks,
    maxLines: DEFAULT_SCREEN_BEHAVIOR.maxLines,
    lineOverflowMode: DEFAULT_SCREEN_BEHAVIOR.lineOverflowMode,
    balanceLines: DEFAULT_SCREEN_BEHAVIOR.balanceLines,
    transitionStyle: DEFAULT_SCREEN_BEHAVIOR.transitionStyle,
    transitionDurationMs: DEFAULT_SCREEN_BEHAVIOR.transitionDurationMs,
    bgTransitionDurationMs: DEFAULT_SCREEN_BEHAVIOR.bgTransitionDurationMs,
    textEffect: { ...DEFAULT_TEXT_EFFECT },
    backgroundEffect: { ...DEFAULT_BACKGROUND_EFFECT },
    nextPrimaryFontSize: DEFAULT_SCREEN_BEHAVIOR.nextPrimaryFontSize,
    nextSecondaryFontSize: DEFAULT_SCREEN_BEHAVIOR.nextSecondaryFontSize
  }
}
