import React, { useState } from 'react'
import { createPortal } from 'react-dom'
import { Type, X } from 'lucide-react'
import { LivePresentationState, OutputProfile, TextStyle } from '@shared/types'
import { TextStyleControls } from './TextStyleControls'
import { TextAdjustment } from './TextAdjustment'
import { TEXT_RANGES } from '@shared/textRanges'
import { DEFAULT_TEXT_LAYOUT, normalizeTextLayout } from '@shared/textLayout'
import { PRESENTATION_THEMES } from './presentationThemes'
import { ScaledMonitorFrame } from '../outputs/ScaledMonitorFrame'

interface Props {
  profiles: OutputProfile[]
  liveState: LivePresentationState
  onChange: (target: string, patch: Partial<OutputProfile>) => Promise<void>
  onClose: () => void
}
const textSettings = (profile: OutputProfile): Partial<OutputProfile> => ({
  languageMode: profile.languageMode, verticalAlign: profile.verticalAlign,
  primaryFontSize: profile.primaryFontSize, secondaryFontSize: profile.secondaryFontSize,
  primaryColor: profile.primaryColor, secondaryColor: profile.secondaryColor,
  primaryTextStyle: { ...profile.primaryTextStyle }, secondaryTextStyle: { ...profile.secondaryTextStyle },
  customTextLayout: { ...normalizeTextLayout(profile.customTextLayout) }
})

export const TextFormattingPopover: React.FC<Props> = ({ profiles, liveState, onChange, onClose }) => {
  const [drafts, setDrafts] = useState(() => Object.fromEntries(profiles.map(profile => [profile.id, { ...profile, ...textSettings(profile) }])))
  const [target, setTarget] = useState('all')
  const [tab, setTab] = useState<'basic' | 'advanced' | 'position'>('basic')
  const [error, setError] = useState('')
  const [status, setStatus] = useState('')
  const [busy, setBusy] = useState(false)
  const [revision, setRevision] = useState(0)
  const [sample] = useState(() => ({ ...liveState, currentSlide: liveState.currentSlide ?? {
    id: 'text-preview', primaryText: 'Ngợi khen Chúa\nBằng cả tấm lòng', secondaryText: 'Praise the Lord\nWith all my heart',
    sectionId: 'preview', sectionLabel: 'Preview', sectionType: 'Verse' as const, globalIndex: 0
  }, blackout: false, clearText: false, showLogo: false, foregroundMedia: null }))
  const targets = profiles.filter(profile => target === 'all' || profile.id === target)
  const profile = targets[0] ? drafts[targets[0].id] : undefined
  const dirty = targets.some(p => JSON.stringify(textSettings(drafts[p.id])) !== JSON.stringify(textSettings(p)))
  const update = (patch: Partial<OutputProfile>): void => {
    setStatus(''); setError('')
    setDrafts(current => {
      const next = { ...current }
      for (const item of targets) next[item.id] = { ...current[item.id], ...patch }
      return next
    })
  }
  const updateStyle = async (key: 'primaryTextStyle' | 'secondaryTextStyle', patch: TextStyle): Promise<void> => {
    setStatus('')
    setDrafts(current => {
      const next = { ...current }
      for (const item of targets) next[item.id] = { ...current[item.id], [key]: { ...current[item.id][key], ...patch } }
      return next
    })
  }
  const layout = normalizeTextLayout(profile?.customTextLayout)
  const move = (element: HTMLDivElement, x: number, y: number): void => {
    const bounds = element.getBoundingClientRect()
    update({ verticalAlign: 'custom', customTextLayout: normalizeTextLayout({ ...layout,
      x: Math.round((x - bounds.left) / bounds.width * 100), y: Math.round((y - bounds.top) / bounds.height * 100) }) })
  }
  return createPortal(<div className="fixed inset-0 z-[100] bg-black/75 flex items-center justify-center p-4 app-no-drag">
    <section role="dialog" aria-modal="true" aria-label="Text formatting" className="studio-text-window bg-[#232529] border border-[#454852] rounded-xl shadow-2xl flex flex-col overflow-hidden text-zinc-200">
      <header className="flex justify-between items-center px-5 py-3 border-b border-[#3b3e47]"><h2 className="font-semibold flex items-center gap-2"><Type size={18} />Text settings</h2><button aria-label="Close text formatting" disabled={busy} onClick={onClose} className="studio-icon-button"><X size={18} /></button></header>
      <div className="flex-1 min-h-0 grid grid-cols-2">
        <div className="p-5 border-r border-[#3b3e47] flex flex-col gap-4 min-h-0 overflow-y-auto">
          <label className="text-xs space-y-2"><span className="block text-zinc-400">Apply to audience screen</span><select disabled={busy} aria-label="Formatting target" value={target} onChange={event => { setTarget(event.target.value); setStatus(''); setRevision(value => value + 1) }} className="studio-field w-full"><option value="all">All audience screens</option>{profiles.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
          <div className="text-xs text-cyan-300">Draft preview · {target === 'all' ? `previewing ${profile?.name ?? 'audience'}` : profile?.name}</div>
          {profile && <div role={tab === 'position' ? 'button' : undefined} tabIndex={tab === 'position' ? 0 : undefined} aria-label="Drag to position audience text" className={`relative ${tab === 'position' ? 'cursor-move touch-none' : ''}`}
            onPointerDown={event => { if (tab !== 'position') return; event.currentTarget.setPointerCapture(event.pointerId); move(event.currentTarget,event.clientX,event.clientY) }}
            onPointerMove={event => { if (event.currentTarget.hasPointerCapture(event.pointerId)) move(event.currentTarget,event.clientX,event.clientY) }}
            onPointerUp={event => { if(event.currentTarget.hasPointerCapture(event.pointerId)) event.currentTarget.releasePointerCapture(event.pointerId) }}
            onKeyDown={event => { if(tab !== 'position')return; const delta = {ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[event.key]; if(delta){event.preventDefault();update({verticalAlign:'custom',customTextLayout:normalizeTextLayout({...layout,x:layout.x+delta[0],y:layout.y+delta[1]})})} }}>
            <ScaledMonitorFrame staticMedia className="w-full aspect-video pointer-events-none rounded border border-[#454852]" profile={profile} liveState={sample} />
          </div>}
          <p className="text-xs leading-relaxed text-zinc-400">Changes stay in this preview until you click Apply. Cancel discards unapplied changes. Preview uses a still background.</p>
          {target === 'all' && profiles.length > 1 && <p className="text-xs text-zinc-400">Changes apply to every audience screen. Select one above for independent formatting.</p>}
        </div>
        <div className="min-h-0 flex flex-col">
          <div className="flex gap-1 px-3 pt-3 shrink-0" role="tablist" aria-label="Text settings sections">{([['basic','Basic'],['advanced','Advanced text settings'],['position','Custom position']] as const).map(([id,label]) => <button key={id} role="tab" aria-selected={tab===id} onClick={() => setTab(id)} className={`px-3 py-2 text-xs rounded ${tab===id ? 'bg-blue-600 text-white' : 'bg-[#32353e] text-zinc-300'}`}>{label}</button>)}</div>
          <fieldset disabled={busy} className="p-5 space-y-5 overflow-y-auto flex-1 min-h-0" role="tabpanel">
            {!profile ? <p>Add an audience screen in Screens to format text.</p> : <>
              {tab === 'basic' && <>
                <div><div className="studio-field-label">Languages</div><div className="studio-segmented grid grid-cols-3">{([['both','Both'],['primary','Language 1'],['secondary','Language 2']] as const).map(([id,label]) => <button key={id} aria-pressed={profile.languageMode===id} onClick={() => update({languageMode:id})}>{label}</button>)}</div></div>
                <div><div className="studio-field-label">Text position</div><div className="studio-segmented grid grid-cols-3">{(['top','center','bottom'] as const).map(id => <button key={id} aria-label={`Align text ${id}`} aria-pressed={profile.verticalAlign===id} onClick={() => update({verticalAlign:id})}>{id[0].toUpperCase()+id.slice(1)}</button>)}</div></div>
                {(['primary','secondary'] as const).map(language => {const size=language==='primary'?'primaryFontSize':'secondaryFontSize';const color=language==='primary'?'primaryColor':'secondaryColor';const label=language==='primary'?'Language 1':'Language 2';return <div key={language} className="space-y-2"><div className="studio-field-label">{label} · {profile[size]} px</div><TextAdjustment label="Font size" ariaLabel={`${label} font size`} value={profile[size]} {...TEXT_RANGES.fontSize} unit="px" defaultValue={language==='primary'?64:42} onChange={value => update({[size]:value})} trailing={<input aria-label={`${label} text color`} type="color" className="studio-color-input shrink-0" value={profile[color]} onChange={event => update({[color]:event.target.value})}/>}/></div>})}
              </>}
              {tab === 'advanced' && <><div className="grid grid-cols-2 gap-4">{(['primary','secondary'] as const).map(language => {const key=language==='primary'?'primaryTextStyle':'secondaryTextStyle';return <div key={language} className="space-y-3 min-w-0"><div className="studio-field-label">{language==='primary'?'Language 1':'Language 2'}</div><TextStyleControls key={`${target}-${language}-${revision}`} value={profile[key]} secondary={language==='secondary'} onChange={patch => updateStyle(key,patch)}/></div>})}</div><p className="text-xs text-zinc-400">Custom fonts must be installed on this PC. Width and height stretch are independent. Use the number boxes for precise values and ↺ to reset one control. Check long lyrics in the preview before applying.</p></>}
              {tab === 'position' && <><p className="text-xs text-zinc-400">Drag in the preview or use these controls. This updates only the draft.</p>{([['x','Horizontal position',TEXT_RANGES.position,'%'],['y','Vertical position',TEXT_RANGES.position,'%'],['width','Text box width',TEXT_RANGES.boxWidth,'%'],['languageGap','Language spacing',TEXT_RANGES.languageGap,'px']] as const).map(([key,label,range,unit]) => <TextAdjustment key={key} label={label} value={layout[key]} {...range} unit={unit} defaultValue={DEFAULT_TEXT_LAYOUT[key]} onChange={value => update({verticalAlign:'custom',customTextLayout:{...layout,[key]:value}})}/>)}<label className="flex items-center justify-between text-xs">Text alignment<select aria-label="Custom text alignment" className="studio-field" value={layout.align} onChange={event => update({verticalAlign:'custom',customTextLayout:{...layout,align:event.target.value as 'left'|'center'|'right'}})}><option value="left">Left</option><option value="center">Center</option><option value="right">Right</option></select></label></>}
            </>}
          </fieldset>
        </div>
      </div>
      <footer className="px-5 py-3 border-t border-[#3b3e47] flex items-center gap-3 text-xs">
        <button disabled={busy || !profile} className="studio-field" onClick={() => {update({...PRESENTATION_THEMES[0].settings,primaryTextStyle:{},secondaryTextStyle:{},customTextLayout:{...DEFAULT_TEXT_LAYOUT}});setRevision(value => value+1)}}>Reset text to defaults</button>
        <div className="flex-1" role="status">{error ? <span role="alert" className="text-red-300">{error}</span> : status || (dirty ? 'Unapplied changes' : 'No unapplied changes')}</div>
        <button disabled={busy} onClick={onClose} className="studio-field">Cancel</button>
        <button disabled={busy || !profile || !dirty} className="rounded bg-blue-600 px-5 py-2 font-semibold text-white disabled:opacity-40" onClick={async () => {setBusy(true);setError('');try{for(const item of targets)await onChange(item.id,textSettings(drafts[item.id]));setStatus('Applied to selected screen(s).')}catch(err){setError(err instanceof Error?err.message:'Could not apply text settings.')}finally{setBusy(false)}}}>{busy?'Applying…':'Apply'}</button>
      </footer>
    </section>
  </div>, document.body)
}
