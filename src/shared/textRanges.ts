export const TEXT_RANGES = {
  stretch: { min: 25, max: 300, step: 0.5 },
  verticalStretch: { min: 25, max: 400, step: 0.5 },
  tracking: { min: -8, max: 40, step: 0.1 },
  lineHeight: { min: 80, max: 250, step: 1 },
  fontSize: { min: 12, max: 240, step: 1 },
  boxWidth: { min: 10, max: 98, step: 0.5 },
  languageGap: { min: 0, max: 240, step: 1 },
  position: { min: 0, max: 100, step: 0.5 },
  maxLines: { min: 0, max: 8, step: 1 },
  transitionDurationMs: { min: 0, max: 3000, step: 50 },
  bgTransitionDurationMs: { min: 0, max: 5000, step: 50 },
  dimPercent: { min: 0, max: 85, step: 5 },
  bgBlur: { min: 0, max: 30, step: 1 },
  bgBrightness: { min: 20, max: 160, step: 5 },
  bgContrast: { min: 50, max: 160, step: 5 },
  bgSaturation: { min: 0, max: 200, step: 5 },
  shadowBlur: { min: 0, max: 40, step: 1 },
  shadowOpacity: { min: 0, max: 100, step: 5 },
  outlineWidth: { min: 0, max: 8, step: 0.5 },
  glowIntensity: { min: 0, max: 40, step: 1 },
  backdropOpacity: { min: 0, max: 90, step: 5 },
  backdropBlur: { min: 0, max: 24, step: 1 },
  nextPrimaryFontSize: { min: 16, max: 110, step: 1 },
  nextSecondaryFontSize: { min: 14, max: 90, step: 1 }
} as const

export function clampTextValue(value: unknown, range: { min: number; max: number }, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(range.min, Math.min(range.max, value)) : fallback
}
