import React, { useEffect, useId, useState } from 'react'

interface Props {
  label: string
  ariaLabel?: string
  value: number
  min: number
  max: number
  step?: number
  unit?: string
  defaultValue: number
  trailing?: React.ReactNode
  onChange: (value: number) => void
}

export const TextAdjustment: React.FC<Props> = ({ label, ariaLabel = label, value, min, max, step = 1, unit = '', defaultValue, trailing, onChange }) => {
  const inputId = useId()
  const [input, setInput] = useState(String(value))
  useEffect(() => setInput(String(value)), [value])
  const reset = (): void => { setInput(String(defaultValue)); onChange(defaultValue) }
  const resetHint = `Double-click to reset to ${defaultValue}${unit}`
  const doubleReset = (event: React.MouseEvent<HTMLElement>): void => {
    if (event.currentTarget.closest('fieldset[disabled]')) return
    event.preventDefault(); reset()
  }
  const commit = (): void => {
    const number = Number(input)
    if (input.trim() === '' || !Number.isFinite(number)) { setInput(String(value)); return }
    const bounded = Math.round(Math.max(min, Math.min(max, number)) * 100) / 100
    setInput(String(bounded)); if (bounded !== value) onChange(bounded)
  }
  return <div className="space-y-1 text-[11px] text-zinc-400">
    <label htmlFor={inputId} title={resetHint} onDoubleClick={doubleReset} className="block cursor-pointer">{label}</label>
    <div className="flex items-center gap-1.5">
      <input aria-label={ariaLabel} title={resetHint} onDoubleClick={doubleReset} type="range" className="flex-1 min-w-0 accent-blue-500" min={min} max={max} step={step} value={value} onChange={event => onChange(Number(event.target.value))} />
      <input id={inputId} aria-label={`${ariaLabel} value`} type="number" min={min} max={max} step={step}
        value={input} className="studio-field w-[62px] shrink-0 px-1 py-1 text-right" onChange={event => {
          setInput(event.target.value)
          const number = Number(event.target.value)
          if (event.target.value.trim() !== '' && Number.isFinite(number) && number >= min && number <= max) onChange(number)
        }} onBlur={commit} onKeyDown={event => { if(event.key === 'Enter'){event.preventDefault();event.currentTarget.blur()} }} />
      <span className="text-[10px] shrink-0">{unit}</span>
      <button aria-label={`Reset ${ariaLabel}`} title={`Reset to ${defaultValue}${unit}`} onClick={reset} className="px-1 shrink-0 text-zinc-500 hover:text-white">↺</button>
      {trailing}
    </div>
  </div>
}
