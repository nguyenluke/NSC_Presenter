export const TEXT_RANGES = {
  stretch: { min: 25, max: 300, step: 0.5 },
  verticalStretch: { min: 25, max: 400, step: 0.5 },
  tracking: { min: -8, max: 40, step: 0.1 },
  lineHeight: { min: 80, max: 250, step: 1 },
  fontSize: { min: 12, max: 240, step: 1 },
  boxWidth: { min: 10, max: 98, step: 0.5 },
  languageGap: { min: 0, max: 240, step: 1 },
  position: { min: 0, max: 100, step: 0.5 }
} as const

export function clampTextValue(value: unknown, range: { min: number; max: number }, fallback: number): number {
  return typeof value === 'number' && Number.isFinite(value) ? Math.max(range.min, Math.min(range.max, value)) : fallback
}
