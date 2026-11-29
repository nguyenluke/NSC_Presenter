import type { TextStyle } from './types'

export const FONT_FAMILIES = ['Arial', 'Arial Black', 'Aptos', 'Calibri', 'Cambria', 'Georgia', 'Helvetica',
  'Impact', 'Segoe UI', 'Tahoma', 'Times New Roman', 'Trebuchet MS', 'Verdana', 'Courier New']

export function textStyle(style: TextStyle | undefined, secondary: boolean, baseFontSize?: number) {
  const horizontal = Math.max(70, Math.min(140, style?.stretch ?? 100)) / 100
  const vertical = Math.max(70, Math.min(160, style?.verticalStretch ?? 100)) / 100
  const scale = horizontal / vertical
  const transformed = scale !== 1
  return {
    fontFamily: style?.fontFamily ? `"${style.fontFamily.replace(/["\\\r\n]/g, '')}", sans-serif` : undefined,
    fontWeight: style?.bold === undefined ? (secondary ? 500 : 700) : style.bold ? 700 : 400,
    fontStyle: (style?.italic === undefined ? secondary : style.italic) ? 'italic' as const : 'normal' as const,
    letterSpacing: style?.tracking === undefined ? undefined : `${Math.max(-3, Math.min(12, style.tracking))}px`,
    // Size supplies real line-box height; horizontal compensation keeps glyph width independent.
    fontSize: baseFontSize === undefined ? undefined : `${baseFontSize * vertical}px`,
    transform: transformed ? `translateX(-50%) scaleX(${scale})` : undefined,
    width: transformed ? `${100 / scale}%` : undefined,
    position: transformed ? 'relative' as const : undefined,
    left: transformed ? '50%' : undefined,
    transformOrigin: 'center center'
  }
}
