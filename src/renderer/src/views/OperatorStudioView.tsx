import React, { useEffect, useMemo, useRef, useState } from 'react'
import {
  AlignLeft,
  ArrowDown,
  ArrowUp,
  BookMarked,
  BookOpen,
  Clock,
  Cloud,
  Edit3,
  Eraser,
  Film,
  Folder,
  FolderPlus,
  GripVertical,
  Image as ImageIcon,
  Keyboard,
  LayoutGrid,
  List,
  ListMusic,
  Square,
  Copy,
  MessageSquare,
  Minus,
  Monitor,
  Music2,
  Palette,
  Pause,
  Play,
  Plus,
  Repeat,
  RotateCcw,
  Search,
  Sliders,
  Trash2,
  Tv,
  Type,
  Volume2,
  VolumeX,
  X
} from 'lucide-react'
import { MediaBin, OutputProfile, SERVICE_SETS, Song } from '@shared/types'
import { timerDisplay } from '@shared/timer'
import { ScaledMonitorFrame } from '../components/outputs/ScaledMonitorFrame'
import { AudioBinDrawer } from '../components/studio/AudioBinDrawer'
import { useOperatorAudio } from '../components/studio/useOperatorAudio'
import { BibleView } from '../components/studio/BibleView'
import { DisplayMatrixModal } from '../components/studio/DisplayMatrixModal'
import { ThemePicker } from '../components/studio/ThemePicker'
import { TextFormattingPopover } from '../components/studio/TextFormattingPopover'
import { SongSlidePreview } from '../components/studio/SongSlidePreview'
import { PresentationTheme } from '../components/studio/presentationThemes'
import { SharedLibraryModal } from '../components/studio/SharedLibraryModal'
import { MediaStorageModal } from '../components/studio/MediaStorageModal'
import { DocumentImportModal } from '../components/studio/DocumentImportModal'
import { DocumentDeck } from '../components/studio/DocumentDeck'
import { KeyboardShortcutsModal } from '../components/studio/KeyboardShortcutsModal'
import { DEFAULT_SHORTCUTS, SHORTCUT_ACTIONS, ShortcutBindings, findShortcutAction, shortcutLabel } from '@shared/keyboardShortcuts'
import { QuickSearchModal } from '../components/studio/QuickSearchModal'
import { ReflowEditorView } from '../components/studio/ReflowEditorView'
import { getProPresenterBarColor, SongEditorView } from '../components/studio/SongEditorView'
import { flattenSongSlides, songSectionEntries, useStudioStore } from '../store/useStudioStore'

const MEDIA_BINS: MediaBin[] = ['Worship Designs', 'Motion Loops', 'Videos', 'Sermon & Events', 'Logos']

function formatVideoTime(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return '0:00'
  const whole = Math.floor(seconds)
  const mins = Math.floor(whole / 60)
  const secs = whole % 60
  return `${mins}:${secs.toString().padStart(2, '0')}`
}

type CenterMode = 'show' | 'edit' | 'reflow' | 'bible'
type ShowControlDrawer = 'audio' | 'timers' | 'messages' | 'stage' | 'keys'

export const OperatorStudioView: React.FC = () => {
  const {
    initialized,
    bootstrap,
    songs: savedSongs,
    temporarySongs,
    mediaAssets,
    audioTracks,
    serviceItems,
    outputProfiles,
    displays,
    newlyDetectedDisplayAlert,
    dismissDisplayAlert,
    storagePath,
    selectedSongId,
    recentSongIds,
    selectedDocumentId,
    foregroundAudioProfileId,
    selectDocumentDeck,
    activeMediaBin,
    activeServiceSet,
    setActiveServiceSet,
    liveState,
    selectSongForDeck,
    setActiveMediaBin,
    triggerSlide,
    triggerAdHocSlide,
    stepSlide,
    jumpToSectionNumber,
    triggerBackgroundMedia,
    triggerForegroundGraphic,
    triggerForegroundVideo,
    updateVideoPlayback,
    updateLiveFlags,
    saveSong,
    useSongTemporarily,
    discardTemporarySong,
    deleteSong,
    addToService,
    removeFromService,
    moveServiceItem,
    reorderServiceItem,
    importVisuals,
    deleteMedia,
    importAudioTracks,
    deleteAudioTrack,
    refreshDisplays,
    identifyDisplays,
    createScreenProfile,
    saveOutputProfile,
    deleteOutputProfile,
    exportBackup,
    importBackup
  } = useStudioStore()
  const audioPlayback = useOperatorAudio()
  const songs = useMemo(() => savedSongs.map((song) => temporarySongs[song.id] ?? song),
    [savedSongs, temporarySongs])
  const [songActionBusy, setSongActionBusy] = useState(false)
  const [songActionError, setSongActionError] = useState('')
  const runSongAction = async (action: () => Promise<unknown>): Promise<void> => {
    setSongActionBusy(true)
    setSongActionError('')
    try { await action() }
    catch (err) { setSongActionError(err instanceof Error ? err.message : 'Could not apply song edits.') }
    finally { setSongActionBusy(false) }
  }

  // 1. ProPresenter Toolbar States
  const [centerMode, setCenterMode] = useState<CenterMode>('show')
  const [editingSong, setEditingSong] = useState<Song | null>(null)
  const [showSharedLibrary, setShowSharedLibrary] = useState(false)
  const [showMediaStorage, setShowMediaStorage] = useState(false)
  const [showDocumentImport, setShowDocumentImport] = useState(false)
  const [showAudioOverlay, setShowAudioOverlay] = useState(false)
  const [visualImportBusy, setVisualImportBusy] = useState(false)
  const [visualImportMessage, setVisualImportMessage] = useState('')
  const [visualImportError, setVisualImportError] = useState('')
  useEffect(() => {
    if (!visualImportBusy) return
    return window.nscApi.onDocumentImportProgress(progress => setVisualImportMessage(progress.phase + (progress.total ? ' · ' + progress.completed + '/' + progress.total : '')))
  }, [visualImportBusy])
  const [showShortcutEditor, setShowShortcutEditor] = useState(false)
  const [shortcutBindings, setShortcutBindings] = useState<ShortcutBindings>(() => structuredClone(DEFAULT_SHORTCUTS))
  const [shortcutError, setShortcutError] = useState('')
  useEffect(() => {
    void window.nscApi.getShortcuts().then(setShortcutBindings).catch(err => setShortcutError(`Could not load shortcuts; defaults are active. ${err.message}`))
  }, [])
  const [showSearchModal, setShowSearchModal] = useState(false)
  const toolbarPopoverRef = useRef<HTMLDivElement>(null)
  const [showTextPopover, setShowTextPopover] = useState(false)
  const [windowMaximized, setWindowMaximized] = useState(false)
  useEffect(() => {
    void window.nscApi.getWindowMaximized().then(setWindowMaximized)
    return window.nscApi.onWindowMaximized(setWindowMaximized)
  }, [])
  const [showThemePopover, setShowThemePopover] = useState(false)
  const [showDisplayMatrix, setShowDisplayMatrix] = useState(false)
  const [mediaBinOpen, setMediaBinOpen] = useState(true)
  const [videoProgress, setVideoProgress] = useState<{ current: number; duration: number }>({ current: 0, duration: 0 })
  const foregroundFallbackVideoRef = useRef<HTMLVideoElement | null>(null)
  const fallbackSeekRef = useRef<number>(-1)

  const foregroundVideoAsset = liveState.foregroundMedia?.mediaType === 'video' ? liveState.foregroundMedia : null
  const videoPlayback = liveState.videoPlayback ?? {
    playing: true,
    loop: false,
    muted: false,
    volume: 1,
    positionSeconds: 0,
    seekToken: 0,
    updatedAt: 0
  }

  useEffect(() => {
    setVideoProgress({ current: 0, duration: 0 })
    fallbackSeekRef.current = -1
  }, [foregroundVideoAsset?.id, foregroundVideoAsset?.url])

  useEffect(() => {
    const el = foregroundFallbackVideoRef.current
    if (!el || !foregroundVideoAsset) return
    el.loop = videoPlayback.loop
    el.volume = Math.max(0, Math.min(1, videoPlayback.volume))
    el.muted = liveState.blackout || liveState.showLogo || videoPlayback.muted
    if (fallbackSeekRef.current !== videoPlayback.seekToken) {
      fallbackSeekRef.current = videoPlayback.seekToken
      try {
        el.currentTime = Math.max(0, videoPlayback.positionSeconds || 0)
      } catch {
        // Ignore before metadata load.
      }
    }
    if (liveState.blackout || liveState.showLogo || !videoPlayback.playing) el.pause()
    else void el.play().catch(() => undefined)
  }, [
    foregroundVideoAsset?.url,
    liveState.blackout,
    liveState.showLogo,
    videoPlayback.playing,
    videoPlayback.loop,
    videoPlayback.muted,
    videoPlayback.volume,
    videoPlayback.positionSeconds,
    videoPlayback.seekToken
  ])

  const handleForegroundVideoProgress = (current: number, duration: number): void => {
    setVideoProgress((prev) => {
      if (Math.abs(prev.current - current) < 0.2 && Math.abs(prev.duration - duration) < 0.2) return prev
      return { current, duration }
    })
  }

  const handleForegroundVideoEnded = (): void => {
    if (!videoPlayback.loop && videoPlayback.playing) {
      void updateVideoPlayback({ playing: false, positionSeconds: videoProgress.duration || videoProgress.current })
    }
  }

  // 2. ProPresenter Slide Grid & Filter States
  const [libraryFilter, setLibraryFilter] = useState('')
  const [slideCardWidth, setSlideCardWidth] = useState(230)
  const [slideViewStyle, setSlideViewStyle] = useState<'grid' | 'list'>('grid')
  const [draggedServiceItemId, setDraggedServiceItemId] = useState<number | null>(null)
  const activeSetItems = useMemo(
    () => serviceItems.filter((item) => (item.setId ?? 'sunday') === activeServiceSet),
    [serviceItems, activeServiceSet]
  )
  const activeSetMeta = SERVICE_SETS.find((s) => s.id === activeServiceSet) ?? SERVICE_SETS[0]

  // 3. Dynamic Preview Monitor & Show Controls Rail States
  const [previewProfileId, setPreviewProfileId] = useState<string>('')
  const [activeShowControl, setActiveShowControl] = useState<ShowControlDrawer>('timers')
  const [stageMsgDraft, setStageMsgDraft] = useState('')
  const [audienceMsgDraft, setAudienceMsgDraft] = useState('')

  const isMac = navigator.userAgent.toLowerCase().includes('mac')

  useEffect(() => {
    if (!initialized) {
      bootstrap()
    }
  }, [initialized, bootstrap])

  useEffect(() => {
    if (!showThemePopover) return
    const dismiss = (event: PointerEvent): void => {
      if (!toolbarPopoverRef.current?.contains(event.target as Node)) {
        setShowThemePopover(false)
      }
    }
    document.addEventListener('pointerdown', dismiss)
    return () => document.removeEventListener('pointerdown', dismiss)
  }, [showTextPopover, showThemePopover])

  // Global Booth Keyboard Shortcuts & Clicker Navigation
  useEffect(() => {
    const runShortcut = (input: Parameters<typeof findShortcutAction>[1], preventDefault?: () => void): void => {
      const action = findShortcutAction(shortcutBindings, input)
      if (!action) return
      if (action === 'search') { preventDefault?.(); setShowSearchModal(true); return }
      if (centerMode !== 'show' && centerMode !== 'bible') return
      preventDefault?.()
      if (action === 'next') void stepSlide(1)
      else if (action === 'previous') void stepSlide(-1)
      else if (action === 'clearText') void updateLiveFlags({ clearText: true, foregroundMedia: null })
      else if (action === 'clearMedia') void updateLiveFlags({ clearBackground: true, foregroundMedia: null })
      else if (action === 'logo') void updateLiveFlags({ showLogo: !liveState.showLogo, blackout: false })
      else if (action === 'blackout') void updateLiveFlags({ blackout: !liveState.blackout })
      else if (action.startsWith('section') && !selectedDocumentId) void jumpToSectionNumber(Number(action.slice(7)))
    }

    const isModalPaused = (): boolean =>
      showAudioOverlay || showSharedLibrary || showMediaStorage || showShortcutEditor ||
      showDocumentImport || visualImportBusy || showDisplayMatrix || showSearchModal ||
      showTextPopover || showThemePopover

    const onKeyDown = (e: KeyboardEvent): void => {
      if (showAudioOverlay) { if (e.key === 'Escape') { e.preventDefault(); setShowAudioOverlay(false) }; return }
      if (showSharedLibrary || showMediaStorage || showShortcutEditor || showDocumentImport || visualImportBusy) return
      if (showTextPopover || showThemePopover) {
        if (e.key === 'Escape') {
          e.preventDefault()
          setShowTextPopover(false)
          setShowThemePopover(false)
        }
        return
      }
      const target = e.target as HTMLElement | null
      const isTextEntryInput =
        target instanceof HTMLInputElement &&
        !['range', 'checkbox', 'radio', 'button', 'color', 'file'].includes(target.type)
      const isClickerPageKey =
        e.code === 'PageDown' || e.code === 'PageUp' ||
        e.key === 'PageDown' || e.key === 'PageUp' || e.key === 'Next' || e.key === 'Prior'
      if (
        e.repeat || e.isComposing || e.getModifierState('AltGraph') ||
        showDisplayMatrix ||
        showSearchModal ||
        (target &&
          (isTextEntryInput ||
            target.tagName === 'TEXTAREA' ||
            (target.tagName === 'SELECT' && !isClickerPageKey) ||
            target.isContentEditable ||
            target.closest('[role="dialog"]')))
      ) {
        return
      }

      runShortcut(e, () => e.preventDefault())
    }

    const unsubscribeForwarded = window.nscApi.onForwardedKey?.((input) => {
      if (isModalPaused()) return
      runShortcut(input)
    })

    window.addEventListener('keydown', onKeyDown)
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      unsubscribeForwarded?.()
    }
  }, [
    centerMode,
    showDisplayMatrix,
    showSharedLibrary,
    showMediaStorage,
    showShortcutEditor,
    showDocumentImport,
    showAudioOverlay,
    visualImportBusy,
    selectedDocumentId,
    foregroundAudioProfileId,
    shortcutBindings,
    showTextPopover,
    showThemePopover,
    showSearchModal,
    liveState,
    stepSlide,
    updateLiveFlags,
    jumpToSectionNumber
  ])

  const selectedSong = useMemo(
    () => songs.find((s) => s.id === selectedSongId) ?? songs[0] ?? null,
    [songs, selectedSongId]
  )

  const deckSlides = useMemo(() => flattenSongSlides(selectedSong), [selectedSong])
  const documentPages = useMemo(() => mediaAssets.filter(asset => asset.documentId === selectedDocumentId)
    .sort((a,b) => (a.documentPage ?? 0) - (b.documentPage ?? 0)), [mediaAssets, selectedDocumentId])

  const filteredSongs = useMemo(() => {
    const q = libraryFilter.trim().toLowerCase()
    if (q) {
      return songs.filter(
        (s) =>
          s.titlePrimary.toLowerCase().includes(q) ||
          s.titleSecondary.toLowerCase().includes(q)
      )
    }
    const byId = new Map(songs.map((s) => [s.id, s]))
    const seen = new Set<number>()
    const recent: Song[] = []
    for (const id of recentSongIds ?? []) {
      const match = byId.get(id)
      if (match && !seen.has(id)) {
        seen.add(id)
        recent.push(match)
        if (recent.length >= 10) return recent
      }
    }
    for (const song of songs) {
      if (!seen.has(song.id)) {
        seen.add(song.id)
        recent.push(song)
        if (recent.length >= 10) break
      }
    }
    return recent
  }, [songs, recentSongIds, libraryFilter])

  const binAssets = useMemo(
    () => {
      const assets = mediaAssets.filter((m) => m.bin === activeMediaBin)
      const seen = new Set<string>()
      return assets.flatMap(asset => {
        if (!asset.documentId) return [asset]
        if (seen.has(asset.documentId)) return []
        seen.add(asset.documentId)
        return [assets.filter(page => page.documentId === asset.documentId).sort((a,b)=>(a.documentPage ?? 0)-(b.documentPage ?? 0))[0]]
      })
    },
    [mediaAssets, activeMediaBin]
  )

  const audienceProfiles = outputProfiles.filter((p) => p.screenType === 'audience')
  const stageProfiles = outputProfiles.filter((p) => p.screenType === 'stage')
  const firstAudienceProfile = audienceProfiles[0] ?? outputProfiles[0]

  const activePreviewProfile =
    outputProfiles.find((p) => p.id === previewProfileId) ??
    firstAudienceProfile ??
    outputProfiles[0]

  const isAudienceOn = audienceProfiles.some((p) => p.enabled)
  const operatorOwnsForegroundAudio = foregroundAudioProfileId === null
  const isStageOn = stageProfiles.some((p) => p.enabled)

  // Active Layer Indicator States
  const isSlideLayerLive = Boolean(liveState.currentSlide && !liveState.clearText && !liveState.blackout)
  const isMediaLayerLive = Boolean(
    ((liveState.activeBackground && !liveState.clearBackground) || liveState.foregroundMedia) &&
      !liveState.blackout
  )
  const isMessageLayerLive = Boolean(
    liveState.stageAlert.trim() !== '' || liveState.audienceMessage.trim() !== ''
  )
  const isPropsLogoLive = Boolean(liveState.showLogo && !liveState.blackout)
  const isAnyLayerLive =
    isSlideLayerLive || isMediaLayerLive || isMessageLayerLive || isPropsLogoLive || liveState.blackout

  const toggleAudienceOutputs = async (): Promise<void> => {
    const next = !isAudienceOn
    for (const p of audienceProfiles) {
      await saveOutputProfile({ ...p, enabled: next })
    }
  }

  const toggleStageOutput = async (): Promise<void> => {
    const next = !isStageOn
    for (const p of stageProfiles) {
      await saveOutputProfile({ ...p, enabled: next })
    }
  }

  const applyQuickThemePreset = async (theme: PresentationTheme): Promise<void> => {
    for (const profile of audienceProfiles) {
      await saveOutputProfile({ ...profile, ...theme.settings, primaryTextStyle: {}, secondaryTextStyle: {} })
    }
    setShowThemePopover(false)
  }

  const updateScreenFormatting = async (target: string, patch: Partial<OutputProfile>): Promise<void> => {
    const currentProfiles = useStudioStore.getState().outputProfiles
    for (const profile of currentProfiles.filter((item) =>
      target === 'all' ? item.screenType === 'audience' : item.id === target
    )) {
      await saveOutputProfile({ ...profile, ...patch,
        primaryTextStyle: patch.primaryTextStyle ?? profile.primaryTextStyle,
        secondaryTextStyle: patch.secondaryTextStyle ?? profile.secondaryTextStyle })
    }
  }

  if (!initialized) {
    return (
      <div className="w-screen h-screen bg-[#1e1f22] flex items-center justify-center text-zinc-400 text-sm">
        Launching NSC Presenter...
      </div>
    )
  }

  return (
    <div className="nsc-studio w-screen h-screen bg-[#1e1f22] text-zinc-100 flex flex-col overflow-hidden select-none">
      {/* =====================================================================
          ZONE 1: OFFICIAL PROPRESENTER 7 TOP TOOLBAR
         ===================================================================== */}
      <header
        className={`studio-toolbar h-[60px] bg-[#2b2d31] border-b border-[#141517] flex items-center justify-between px-3 app-drag-region shrink-0 relative z-30 ${
          isMac ? 'pl-20' : 'pl-3'
        }`}
      >
        {/* LEFT GROUP: Search | Text | Theme | + New Song */}
        <div ref={toolbarPopoverRef} className="studio-toolbar-tools flex items-center gap-1 app-no-drag relative">
          <button
            onClick={() => setShowSearchModal(true)}
            className="px-3 py-1 rounded hover:bg-[#383a40] flex flex-col items-center gap-0.5 text-zinc-200"
            title={`Search Songs & Lyrics${shortcutBindings.search.length ? ` (${shortcutBindings.search.map(shortcutLabel).join(' / ')})` : ''}`}
          >
            <Search className="w-4 h-4" />
            <span className="text-[10px] font-medium text-zinc-300">Search</span>
          </button>

          <button
            aria-label="Text formatting"
            title="Text: manually adjust text size, color, language, and position"
            aria-expanded={showTextPopover}
            onClick={() => {
              setShowTextPopover(!showTextPopover)
              setShowThemePopover(false)
            }}
            className={`px-3 py-1 rounded flex flex-col items-center gap-0.5 ${
              showTextPopover ? 'bg-[#3f4249] text-white' : 'hover:bg-[#383a40] text-zinc-200'
            }`}
          >
            <Type className="w-4 h-4" />
            <span className="text-[10px] font-medium text-zinc-300">Text</span>
          </button>

          <button
            aria-label="Slide themes"
            title="Theme: apply a complete saved look to all audience screens"
            aria-expanded={showThemePopover}
            onClick={() => {
              setShowThemePopover(!showThemePopover)
              setShowTextPopover(false)
            }}
            className={`px-3 py-1 rounded flex flex-col items-center gap-0.5 ${
              showThemePopover ? 'bg-[#3f4249] text-white' : 'hover:bg-[#383a40] text-zinc-200'
            }`}
          >
            <Palette className="w-4 h-4" />
            <span className="text-[10px] font-medium text-zinc-300">Theme</span>
          </button>

          <div className="h-7 w-[1px] bg-[#3c3f46] mx-1" />

          <button
            onClick={() => {
              setEditingSong(null)
              selectDocumentDeck(null)
              setCenterMode('edit')
            }}
            className="px-3 py-1 rounded hover:bg-[#383a40] flex flex-col items-center gap-0.5 text-zinc-200"
          >
            <Plus className="w-4 h-4 text-emerald-400" />
            <span className="text-[10px] font-medium text-zinc-300">New Song</span>
          </button>

          {showTextPopover && (
            <TextFormattingPopover profiles={outputProfiles} liveState={liveState} onChange={updateScreenFormatting}
              onClose={() => setShowTextPopover(false)} />
          )}
          {showThemePopover && (
            <ThemePicker profile={audienceProfiles[0]} liveState={liveState} onApply={applyQuickThemePreset}
              onClose={() => setShowThemePopover(false)} />
          )}
        </div>

        {/* CENTER GROUP: Show | Edit | Reflow | Bible | Screens */}
        <div className="studio-mode-switch flex items-center bg-[#1b1c1f] p-1 rounded-lg border border-[#383a40] app-no-drag">
          <button
            onClick={() => setCenterMode('show')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              centerMode === 'show'
                ? 'bg-[#3b3e45] text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <LayoutGrid className="w-3.5 h-3.5" />
            Show
          </button>

          <button
            onClick={() => {
              setEditingSong(selectedSong)
              setCenterMode('edit')
            }}
            disabled={Boolean(selectedDocumentId)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              centerMode === 'edit'
                ? 'bg-[#3b3e45] text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <Edit3 className="w-3.5 h-3.5" />
            Edit
          </button>

          <button
            onClick={() => setCenterMode('reflow')}
            disabled={Boolean(selectedDocumentId)}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              centerMode === 'reflow'
                ? 'bg-[#3b3e45] text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <AlignLeft className="w-3.5 h-3.5" />
            Reflow
          </button>

          <button
            onClick={() => setCenterMode('bible')}
            className={`px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 transition ${
              centerMode === 'bible'
                ? 'bg-[#3b3e45] text-white shadow'
                : 'text-zinc-400 hover:text-zinc-200'
            }`}
          >
            <BookMarked className="w-3.5 h-3.5 text-emerald-400" />
            Bible
          </button>

          <button
            onClick={() => {
              dismissDisplayAlert()
              setShowDisplayMatrix(true)
            }}
            className="px-3.5 py-1.5 rounded-md text-xs font-semibold flex items-center gap-1.5 text-zinc-300 hover:text-white transition"
          >
            <Sliders className="w-3.5 h-3.5 text-orange-400" />
            Screens ({displays.length})
          </button>
        </div>

        {/* RIGHT GROUP: Media Bin Toggle + Audience & Stage Master Switches */}
        <div className="studio-toolbar-outputs flex items-center gap-2.5 app-no-drag">
          <button
            onClick={() => {
              setCenterMode('show')
              setMediaBinOpen(!mediaBinOpen)
            }}
            className={`px-3 py-1 rounded flex flex-col items-center gap-0.5 transition ${
              mediaBinOpen && centerMode === 'show'
                ? 'bg-blue-600/25 border border-blue-500/50 text-blue-200'
                : 'hover:bg-[#383a40] text-zinc-300'
            }`}
          >
            <Film className="w-4 h-4" />
            <span className="text-[10px] font-medium">Media</span>
          </button>

          <div className="h-7 w-[1px] bg-[#3c3f46]" />

          <div className="flex flex-col gap-1">
            <button
              onClick={toggleAudienceOutputs}
              className="flex items-center justify-between gap-2.5 px-2.5 py-0.5 rounded bg-[#1b1c1f] border border-[#383a40] hover:border-zinc-500 text-[10px] font-semibold"
              title="Toggle all Audience Screen Windows"
            >
              <span className="text-zinc-200">Audience ({audienceProfiles.length})</span>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isAudienceOn ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-red-500/70'
                }`}
              />
            </button>

            <button
              onClick={toggleStageOutput}
              className="flex items-center justify-between gap-2.5 px-2.5 py-0.5 rounded bg-[#1b1c1f] border border-[#383a40] hover:border-zinc-500 text-[10px] font-semibold"
              title="Toggle all Stage Screen Windows"
            >
              <span className="text-zinc-200">Stage ({stageProfiles.length})</span>
              <span
                className={`w-2.5 h-2.5 rounded-full ${
                  isStageOn ? 'bg-emerald-400 shadow-[0_0_6px_#34d399]' : 'bg-red-500/70'
                }`}
              />
            </button>
          </div>

          {!isMac && (
            <div className="flex items-center border-l border-[#3c3f46] pl-2">
              <button
                aria-label="Minimize window" title="Minimize" onClick={() => window.nscApi.windowControl('minimize')}
                className="window-caption-button"
              >
                <Minus className="w-3.5 h-3.5" />
              </button>
              <button
                aria-label={windowMaximized ? 'Restore window' : 'Maximize window'} title={windowMaximized ? 'Restore' : 'Maximize'} onClick={() => window.nscApi.windowControl('maximize')}
                className="window-caption-button"
              >
                {windowMaximized ? <Copy className="w-3 h-3" /> : <Square className="w-3 h-3" />}
              </button>
              <button
                aria-label="Close window" title="Close" onClick={() => window.nscApi.windowControl('close')}
                className="window-caption-button close"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            </div>
          )}
        </div>
      </header>

      {/* REAL-LIFE PLUG-AND-PLAY BANNER WHEN USER PLUGS IN AN EXTRA TV / PROJECTOR! */}
      {newlyDetectedDisplayAlert && (
        <div className="px-4 py-2 bg-emerald-600 text-white text-xs font-bold flex items-center justify-between shrink-0">
          <span>
            ✓ New External Monitor/TV Detected ({displays.length} total screens connected)! Choose how you want to use it:
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                dismissDisplayAlert()
                setShowDisplayMatrix(true)
              }}
              className="px-3 py-1 rounded bg-white text-emerald-900 font-bold"
            >
              Configure Screens
            </button>
            <button onClick={dismissDisplayAlert} className="opacity-80 hover:opacity-100">
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}

      {/* =====================================================================
          MAIN WORKSPACE ROUTING: Edit | Reflow | Show + Bible + Right Preview
         ===================================================================== */}
      {(audioPlayback.activePadLabel || audioPlayback.playingTrackId !== null) && <div role="status" aria-label="Now playing audio" className="flex items-center gap-3 px-4 py-1.5 border-b border-[#343741] bg-[#1d2a27] text-xs text-emerald-200 shrink-0">
        <Music2 size={14} className="shrink-0" />
        <span className="flex-1 truncate">Now playing: {[
          audioPlayback.activePadLabel ? audioPlayback.padSoundName + ' · ' + audioPlayback.activePadLabel : '',
          audioPlayback.playingTrackId !== null ? audioPlayback.playingTrackTitle : ''
        ].filter(Boolean).join(' + ')}</span>
        <button onClick={() => setShowAudioOverlay(true)} className="text-emerald-300 hover:text-white">Audio controls</button>
        <button onClick={audioPlayback.fadeOutAll} className="px-2 py-1 rounded bg-[#38413b] text-amber-200 hover:bg-[#4a514b]">Fade out audio</button>
      </div>}
      {songActionError && <p role="alert" className="px-4 py-2 text-xs text-red-300">{songActionError}</p>}
      {centerMode === 'edit' ? (
        <SongEditorView
          key={editingSong?.id ?? 'new'}
          initialSong={editingSong}
          previewProfile={audienceProfiles[0]}
          liveState={liveState}
          onCancel={() => void runSongAction(async () => {
            if (editingSong) await discardTemporarySong(editingSong.id)
            setCenterMode('show')
          })}
          onUseTemporarily={async (input) => {
            await useSongTemporarily(input)
            setCenterMode('show')
          }}
          onSave={async (input) => {
            await saveSong(input)
            setCenterMode('show')
          }}
        />
      ) : centerMode === 'reflow' ? (
        <ReflowEditorView
          key={selectedSong?.id ?? 'new'}
          song={selectedSong}
          previewProfile={audienceProfiles[0]}
          liveState={liveState}
          onSave={async (input) => {
            await saveSong(input)
          }}
          onUseTemporarily={useSongTemporarily}
          onDiscard={() => void runSongAction(async () => {
            if (selectedSong) await discardTemporarySong(selectedSong.id)
            setCenterMode('show')
          })}
          onSwitchToShow={() => setCenterMode('show')}
        />
      ) : (
        <div className="flex-1 flex min-h-0">
          {/* LEFT SIDEBAR + CENTER SLIDES OR BIBLE VIEW */}
          {centerMode === 'bible' ? (
            <BibleView
              onProjectSlide={triggerAdHocSlide}
              onSaveAsPlaylistItem={async (input) => {
                const saved = await saveSong(input)
                if (saved) {
                  await addToService('song', saved.id)
                  setCenterMode('show')
                }
              }}
            />
          ) : (
            <>
              {/* ZONE 2: LEFT SIDEBAR (Libraries Top + Playlists Bottom with Up/Down Reorder) */}
              <aside className="studio-sidebar w-[228px] bg-[#232428] border-r border-[#141517] flex flex-col min-h-0 shrink-0">
                <div className="h-[52%] flex flex-col min-h-0 border-b border-[#141517]">
                  <div className="px-3 py-1.5 bg-[#2b2d31] border-b border-[#191a1d] flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Libraries
                    </span>
                    <button
                      onClick={() => {
                        setEditingSong(null)
                        setCenterMode('edit')
                      }}
                      className="text-zinc-400 hover:text-white"
                    >
                      <Plus className="w-3.5 h-3.5" />
                    </button>
                  </div>

                  <div className="px-3 py-1.5 bg-[#282a2e] border-b border-[#1d1e22] flex items-center justify-between text-xs text-zinc-200 font-medium">
                    <span className="flex items-center gap-1.5">
                      <BookOpen className="w-3.5 h-3.5 text-blue-400" />
                      Worship Songs
                    </span>
                    <div className="flex items-center gap-2">
                      <button title="Shared song library" aria-label="Open shared song library" onClick={() => setShowSharedLibrary(true)} className="text-blue-400 hover:text-blue-200"><Cloud className="w-3.5 h-3.5" /></button>
                      <span className="text-[10px] text-zinc-400" title={libraryFilter.trim() ? 'Matching songs out of total library' : 'Showing up to 10 most recent songs'}>{libraryFilter.trim() ? `${filteredSongs.length}/${songs.length}` : `Recent ${filteredSongs.length}/${songs.length}`}</span>
                    </div>
                  </div>

                  <div className="p-1.5 border-b border-[#1d1e22]">
                    <input
                      value={libraryFilter}
                      onChange={(e) => setLibraryFilter(e.target.value)}
                      placeholder="Filter library..."
                      className="w-full px-2.5 py-1 rounded bg-[#18191c] border border-[#32343b] text-xs text-white placeholder:text-zinc-500 focus:outline-none focus:border-blue-500"
                    />
                  </div>

                  <div data-testid="recent-song-list" className="flex-1 overflow-y-auto py-1">
                    {filteredSongs.map((song) => {
                      const isSelected = selectedSong?.id === song.id
                      return (
                        <div
                          key={song.id}
                          onClick={() => selectSongForDeck(song.id)}
                          className={`group px-3 py-1.5 cursor-pointer flex items-center justify-between text-xs ${
                            isSelected
                              ? 'bg-[#2563eb] text-white'
                              : 'text-zinc-300 hover:bg-[#2d2f35]'
                          }`}
                        >
                          <div className="min-w-0 truncate pr-2">
                            <span className="font-medium">{song.titlePrimary}</span>
                            {song.titleSecondary && (
                              <span
                                className={`ml-1.5 text-[11px] ${
                                  isSelected ? 'text-blue-100' : 'text-zinc-500'
                                }`}
                              >
                                ({song.titleSecondary})
                              </span>
                            )}
                          </div>

                          <div className="flex items-center gap-1 shrink-0 opacity-0 group-hover:opacity-100">
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                addToService('song', song.id)
                              }}
                              className="px-1.5 py-0.5 rounded bg-black/30 hover:bg-black/50 text-[10px] font-semibold text-white"
                            >
                              +Play
                            </button>
                            <button
                              onClick={(e) => {
                                e.stopPropagation()
                                deleteSong(song.id)
                              }}
                              className="p-0.5 hover:text-red-300"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>

                {/* PLAYLISTS (3 Fixed Service Sets: Sunday Service, Worship Night, Event) */}
                <div className="flex-1 flex flex-col min-h-0">
                  <div className="px-3 py-1.5 bg-[#2b2d31] border-b border-[#191a1d] flex items-center justify-between">
                    <span className="text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                      Playlists
                    </span>
                    <span className="text-[10px] text-zinc-500">{activeSetItems.length} items</span>
                  </div>

                  <div role="tablist" aria-label="Service sets" className="grid grid-cols-3 gap-0.5 p-1 bg-[#1b1c20] border-b border-[#1d1e22]">
                    {SERVICE_SETS.map((setDef) => {
                      const active = activeServiceSet === setDef.id
                      const shortLabel = setDef.id === 'sunday' ? 'Sunday' : setDef.id === 'worship_night' ? 'Worship' : 'Event'
                      return (
                        <button
                          key={setDef.id}
                          role="tab"
                          aria-selected={active}
                          aria-label={setDef.label}
                          title={setDef.label}
                          onClick={() => setActiveServiceSet(setDef.id)}
                          className={`py-1 px-1 rounded text-[10px] font-semibold truncate transition ${
                            active
                              ? 'bg-[#363a45] text-amber-200 shadow'
                              : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#26282e]'
                          }`}
                        >
                          {shortLabel}
                        </button>
                      )
                    })}
                  </div>

                  <div className="px-3 py-1.5 bg-[#282a2e] border-b border-[#1d1e22] flex items-center gap-1.5 text-xs text-amber-200 font-medium">
                    <ListMusic className="w-3.5 h-3.5 text-orange-400 shrink-0" />
                    <span className="truncate">{activeSetMeta.label}</span>
                  </div>

                  <div className="flex-1 overflow-y-auto py-1">
                    {activeSetItems.length === 0 && (
                      <div className="p-4 text-center text-[11px] text-zinc-500">
                        Hover a song in Library above and click <b>+Play</b> to add it to <b>{activeSetMeta.label}</b>.
                      </div>
                    )}

                    {activeSetItems.map((item, idx) => {
                      const song =
                        item.itemType === 'song'
                          ? songs.find((s) => s.id === item.targetId)
                          : null
                      const asset =
                        item.itemType === 'media'
                          ? mediaAssets.find((m) => m.id === item.targetId)
                          : null
                      if (!song && !asset) return null

                      const isSelected = song ? selectedSong?.id === song.id : false
                      const isLive = song ? liveState.activeSongId === song.id : false
                      const isDragging = draggedServiceItemId === item.id

                      return (
                        <div
                          key={item.id}
                          draggable
                          onDragStart={(e) => {
                            setDraggedServiceItemId(item.id)
                            e.dataTransfer.effectAllowed = 'move'
                            e.dataTransfer.setData('text/plain', String(item.id))
                          }}
                          onDragOver={(e) => {
                            e.preventDefault()
                            e.dataTransfer.dropEffect = 'move'
                          }}
                          onDrop={(e) => {
                            e.preventDefault()
                            const raw = e.dataTransfer.getData('text/plain')
                            const sourceId = draggedServiceItemId ?? (raw ? Number(raw) : null)
                            setDraggedServiceItemId(null)
                            if (sourceId !== null && Number.isFinite(sourceId)) {
                              void reorderServiceItem(sourceId, item.id)
                            }
                          }}
                          onDragEnd={() => setDraggedServiceItemId(null)}
                          onClick={() => {
                            if (song) selectSongForDeck(song.id)
                            else if (asset) {
                              if (asset.bin === 'Videos' || asset.mediaType === 'video') triggerForegroundVideo(asset)
                              else if (asset.bin === 'Sermon & Events') triggerForegroundGraphic(asset)
                              else triggerBackgroundMedia(asset)
                            }
                          }}
                          className={`group px-2 py-1.5 cursor-pointer flex items-center justify-between gap-1 text-xs ${
                            isDragging ? 'opacity-50' : ''
                          } ${
                            isSelected
                              ? 'bg-[#363942] text-white'
                              : 'text-zinc-300 hover:bg-[#2d2f35]'
                          }`}
                        >
                          <div className="flex items-center gap-1.5 min-w-0">
                            <GripVertical className="w-3 h-3 text-zinc-500 shrink-0 cursor-grab" />
                            <span
                              className={`text-[10px] font-mono w-3.5 text-right shrink-0 ${
                                isLive ? 'text-orange-400 font-bold' : 'text-zinc-500'
                              }`}
                            >
                              {idx + 1}
                            </span>
                            {song ? (
                              <Music2 className="w-3.5 h-3.5 text-sky-400 shrink-0" />
                            ) : (
                              asset?.bin === 'Videos' || asset?.mediaType === 'video' ? (
                                <Film className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                              ) : (
                                <ImageIcon className="w-3.5 h-3.5 text-cyan-400 shrink-0" />
                              )
                            )}
                            <span className="truncate font-medium">
                              {song ? song.titlePrimary : asset?.title}
                            </span>
                          </div>

                          <div className="flex items-center gap-0.5 shrink-0">
                            <button
                              type="button"
                              aria-label={`Move ${song ? song.titlePrimary : asset?.title} up`}
                              disabled={idx === 0}
                              onClick={(e) => {
                                e.stopPropagation()
                                void moveServiceItem(item.id, -1)
                              }}
                              className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-25 disabled:pointer-events-none"
                              title="Move Up"
                            >
                              <ArrowUp className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Move ${song ? song.titlePrimary : asset?.title} down`}
                              disabled={idx === activeSetItems.length - 1}
                              onClick={(e) => {
                                e.stopPropagation()
                                void moveServiceItem(item.id, 1)
                              }}
                              className="p-0.5 text-zinc-400 hover:text-white disabled:opacity-25 disabled:pointer-events-none"
                              title="Move Down"
                            >
                              <ArrowDown className="w-3 h-3" />
                            </button>
                            <button
                              type="button"
                              aria-label={`Remove ${song ? song.titlePrimary : asset?.title}`}
                              onClick={(e) => {
                                e.stopPropagation()
                                void removeFromService(item.id)
                              }}
                              className="p-0.5 text-zinc-400 hover:text-red-400 opacity-60 group-hover:opacity-100"
                              title="Remove"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      )
                    })}
                  </div>
                </div>
              </aside>

              {/* ZONE 3 & 4: CENTER SLIDE CANVAS + MEDIA BIN */}
              <main className="studio-deck flex-1 flex flex-col min-w-0 min-h-0 bg-[#18191b]">
                {selectedDocumentId ? <DocumentDeck pages={documentPages} liveState={liveState}
                  onCue={asset => void triggerForegroundGraphic(asset)} onClose={() => selectDocumentDeck(null)} /> : <>
                {selectedSong && temporarySongs[selectedSong.id] && (
                  <div role="status" className="px-4 py-2 bg-cyan-950/50 border-b border-cyan-700/40 flex items-center gap-3 flex-wrap text-xs">
                    <span className="text-cyan-200 flex-1">Temporary song edits — not saved or queued for sync. Closing the app discards them.</span>
                    <button disabled={songActionBusy} onClick={() => void runSongAction(() => saveSong(selectedSong))}
                      className="rounded bg-orange-500 px-3 py-1 font-semibold text-white disabled:opacity-40">Save Song</button>
                    <button disabled={songActionBusy} onClick={() => void runSongAction(() => discardTemporarySong(selectedSong.id))}
                      className="rounded bg-[#32353d] px-3 py-1 font-semibold text-zinc-200 disabled:opacity-40">Don’t Save</button>
                  </div>
                )}
                {selectedSong && (
                  <div className="px-4 py-2 bg-[#232529] border-b border-[#141517] flex items-center justify-between gap-3 shrink-0">
                    <div className="flex items-center gap-3 min-w-0 flex-wrap">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white">
                          {selectedSong.titlePrimary}
                        </span>
                        {selectedSong.titleSecondary && (
                          <span className="text-xs text-zinc-400">
                            ({selectedSong.titleSecondary})
                          </span>
                        )}
                        {selectedSong.musicalKey && (
                          <span className="px-1.5 py-0.5 rounded bg-[#32353d] text-[10px] font-mono text-amber-300">
                            Key {selectedSong.musicalKey}
                          </span>
                        )}
                      </div>

                      <div className="flex items-center gap-1 flex-wrap">
                        {songSectionEntries(selectedSong).map(({ section: sec, orderIndex: arrIdx }) => {
                          return (
                            <button
                              key={`${sec.id}-${arrIdx}`}
                              title={`Section ${arrIdx + 1}: ${sec.label}${arrIdx < 9 ? ` · ${shortcutBindings[`section${arrIdx + 1}`].map(shortcutLabel).join(' / ') || 'No key assigned'}` : ' · Click to cue'}`}
                              onClick={() => jumpToSectionNumber(arrIdx + 1)}
                              className={`px-2 py-0.5 rounded-sm text-[10px] font-bold text-white ${getProPresenterBarColor(
                                sec.type
                              )}`}
                            >
                              <kbd className="mr-1.5 rounded bg-black/20 px-1 text-[9px]">{arrIdx < 9 ? (shortcutBindings[`section${arrIdx + 1}`]?.[0] ? shortcutLabel(shortcutBindings[`section${arrIdx + 1}`][0]) : '—') : `${arrIdx + 1}.`}</kbd>{sec.label}
                            </button>
                          )
                        })}
                      </div>
                    </div>

                    <button
                      onClick={() => {
                        setEditingSong(selectedSong)
                        setCenterMode('edit')
                      }}
                      className="px-2.5 py-1 rounded bg-[#32353d] hover:bg-[#3d414b] text-[11px] font-semibold text-zinc-200 shrink-0"
                    >
                      Edit Song
                    </button>
                  </div>
                )}

                <div className="flex-1 overflow-y-auto p-4">
                  {selectedSong ? (
                    slideViewStyle === 'grid' ? (
                      <div
                        className="grid gap-3.5"
                        style={{
                          gridTemplateColumns: `repeat(auto-fill, minmax(min(100%, ${slideCardWidth}px), 1fr))`
                        }}
                      >
                        {deckSlides.map((cue) => {
                          const isChosen =
                            liveState.activeSongId === selectedSong.id &&
                            liveState.activeSlideGlobalIndex === cue.globalIndex

                          return (
                            <button
                              key={`${cue.id}-${cue.globalIndex}`}
                              aria-pressed={isChosen}
                              data-selected={isChosen}
                              aria-label={`Show slide ${cue.globalIndex + 1}: ${cue.sectionLabel}`}
                              onClick={() => triggerSlide(selectedSong, cue.globalIndex)}
                              className="studio-slide-card text-left rounded overflow-hidden bg-black flex flex-col transition-all"
                            >
                              <SongSlidePreview slide={cue} profile={audienceProfiles[0]} liveState={liveState} />

                              <div
                                className={`px-2.5 py-1 ${getProPresenterBarColor(
                                  cue.sectionType
                                )} flex items-center justify-between text-[11px] font-bold text-white`}
                              >
                                <span className="truncate">
                                  <span className="opacity-80 mr-1.5">{cue.globalIndex + 1}</span>
                                  {cue.sectionLabel}
                                </span>
                                {cue.chords && (
                                  <span className="text-[9px] font-mono bg-black/30 px-1 rounded truncate max-w-[75px]">
                                    {cue.chords.split('\n')[0]}
                                  </span>
                                )}
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    ) : (
                      <div className="space-y-1.5">
                        {deckSlides.map((cue) => {
                          const isChosen =
                            liveState.activeSongId === selectedSong.id &&
                            liveState.activeSlideGlobalIndex === cue.globalIndex
                          return (
                            <button
                              key={`${cue.id}-${cue.globalIndex}`}
                              aria-label={`Show slide ${cue.globalIndex + 1}: ${cue.sectionLabel}`}
                              aria-pressed={isChosen}
                              data-selected={isChosen}
                              onClick={() => triggerSlide(selectedSong, cue.globalIndex)}
                              className={`studio-slide-row w-full text-left px-3 py-2 rounded cursor-pointer flex items-center gap-3 ${
                                isChosen
                                  ? 'bg-[#ff6b00]/20 border border-[#ff6b00]'
                                  : 'bg-[#232529] border border-[#2f323a] hover:bg-[#2b2e35]'
                              }`}
                            >
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold text-white w-24 text-center shrink-0 ${getProPresenterBarColor(
                                  cue.sectionType
                                )}`}
                              >
                                {cue.globalIndex + 1}. {cue.sectionLabel}
                              </span>
                              <div className="text-xs text-white font-medium flex-1">
                                {cue.primaryText.replace(/\n/g, ' / ')}
                              </div>
                              <div className="text-xs text-amber-300 italic flex-1">
                                {cue.secondaryText.replace(/\n/g, ' / ')}
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    )
                  ) : null}
                </div>

                {/* Slide Footer & Zoom */}
                <div className="h-7 px-3 bg-[#232529] border-t border-[#141517] flex items-center justify-between text-[11px] text-zinc-400 shrink-0">
                  <div className="flex items-center gap-1.5">
                    <button
                      aria-label="Grid view"
                      onClick={() => setSlideViewStyle('grid')}
                      className={`p-1 rounded ${
                        slideViewStyle === 'grid' ? 'bg-[#363942] text-white' : 'hover:text-white'
                      }`}
                    >
                      <LayoutGrid className="w-3.5 h-3.5" />
                    </button>
                    <button
                      aria-label="List view"
                      onClick={() => setSlideViewStyle('list')}
                      className={`p-1 rounded ${
                        slideViewStyle === 'list' ? 'bg-[#363942] text-white' : 'hover:text-white'
                      }`}
                    >
                      <List className="w-3.5 h-3.5" />
                    </button>
                    <span className="ml-2 text-zinc-500">
                      Section keys follow arrangement left → right • Customize in Keys
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <span className="text-[10px] text-zinc-500">Zoom</span>
                    <input
                      type="range"
                      min={170}
                      max={340}
                      value={slideCardWidth}
                      onChange={(e) => setSlideCardWidth(Number(e.target.value))}
                      className="w-24 accent-zinc-400 h-1"
                    />
                  </div>
                </div>

                </>}
                {/* MEDIA BIN */}
                {mediaBinOpen && (
                  <section className="studio-media-bin h-56 bg-[#1e1f23] border-t border-[#111214] flex min-h-0 shrink-0 overflow-hidden">
                    <div className="w-48 bg-[#232428] border-r border-[#141517] flex flex-col justify-between min-h-0 shrink-0">
                      <div>
                        <div className="px-3 py-1 bg-[#2b2d31] border-b border-[#191a1d] text-[10px] font-bold uppercase tracking-wider text-zinc-400">
                          Media Bin
                        </div>
                        <div className="py-1">
                          {MEDIA_BINS.map((bin) => (
                            <button
                              key={bin}
                              onClick={() => setActiveMediaBin(bin)}
                              className={`w-full px-3 py-1 text-left text-xs flex items-center gap-2 ${
                                activeMediaBin === bin
                                  ? 'bg-[#2563eb] text-white font-semibold'
                                  : 'text-zinc-300 hover:bg-[#2d2f35]'
                              }`}
                            >
                              {bin === 'Videos' ? (
                                <Film className="w-3.5 h-3.5 shrink-0 opacity-90" />
                              ) : (
                                <Folder className="w-3.5 h-3.5 shrink-0 opacity-85" />
                              )}
                              <span className="truncate">{bin}</span>
                            </button>
                          ))}
                        </div>
                      </div>

                      <div className="p-1.5 border-t border-[#191a1d] space-y-1 shrink-0">
                        <button
                          disabled={visualImportBusy}
                          onClick={async () => {
                            setVisualImportBusy(true); setVisualImportError(''); setVisualImportMessage('Importing…')
                            try { await importVisuals(activeMediaBin) }
                            catch (err) { setVisualImportError(err instanceof Error ? err.message : 'Import failed.'); }
                            finally { setVisualImportBusy(false); setVisualImportMessage('') }
                          }}
                          className="w-full py-1.5 px-2.5 rounded bg-[#32353e] hover:bg-[#3e424d] text-xs font-semibold text-white flex items-center justify-center gap-1.5"
                        >
                          <FolderPlus className="w-3.5 h-3.5 text-cyan-400" />
                          {visualImportBusy ? 'Importing…' : activeMediaBin === 'Videos' ? '+ Import Video' : '+ Import Media'}
                        </button>
                        <button onClick={() => setShowMediaStorage(true)}
                          className="w-full py-1 px-2.5 rounded hover:bg-[#32353e] text-[11px] text-zinc-400 flex items-center justify-center gap-1.5">
                          <Folder className="w-3 h-3" /> Media Folder
                        </button>
                      </div>
                    </div>

                    <div className="flex-1 flex flex-col min-w-0">
                      {visualImportBusy && <p role="status" className="px-3 py-1 text-xs text-cyan-300">{visualImportMessage}</p>}
                      {visualImportError && <p role="alert" className="px-3 py-1 text-xs text-red-300">{visualImportError}</p>}
                      {activeMediaBin === 'Videos' && (
                        <div data-testid="videos-transport-bar" className="px-3 py-1.5 bg-[#25272d] border-b border-[#32353e] flex items-center gap-2.5 text-xs">
                          {foregroundVideoAsset ? (
                            <>
                              <span className="text-[11px] font-semibold text-emerald-300 truncate max-w-[140px]" title={foregroundVideoAsset.title}>
                                {foregroundVideoAsset.title}
                              </span>
                              <button
                                aria-label={videoPlayback.playing ? 'Pause live video' : 'Play live video'}
                                onClick={() => void updateVideoPlayback({ playing: !videoPlayback.playing, positionSeconds: videoProgress.current })}
                                className="px-2 py-1 rounded bg-[#2563eb] hover:bg-blue-500 text-white font-semibold flex items-center gap-1 shrink-0"
                              >
                                {videoPlayback.playing ? <Pause className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                                {videoPlayback.playing ? 'Pause' : 'Play'}
                              </button>
                              <button
                                aria-label="Restart live video"
                                title="Restart video from beginning"
                                onClick={() => void updateVideoPlayback({ playing: true, positionSeconds: 0, seekToken: Date.now() })}
                                className="p-1 rounded bg-[#32353e] hover:bg-[#3f434e] text-zinc-200 shrink-0"
                              >
                                <RotateCcw className="w-3 h-3" />
                              </button>
                              <input
                                type="range"
                                aria-label="Seek live video"
                                min={0}
                                max={Math.max(1, videoProgress.duration || 1)}
                                step={0.5}
                                value={Math.min(videoProgress.current, Math.max(1, videoProgress.duration || 1))}
                                onChange={(e) => {
                                  const nextPos = Number(e.target.value)
                                  setVideoProgress((prev) => ({ ...prev, current: nextPos }))
                                  void updateVideoPlayback({ positionSeconds: nextPos, seekToken: Date.now() })
                                }}
                                className="flex-1 min-w-[80px] accent-blue-500 cursor-pointer"
                              />
                              <span className="text-[10px] font-mono text-zinc-300 shrink-0">
                                {formatVideoTime(videoProgress.current)} / {formatVideoTime(videoProgress.duration)}
                              </span>
                              <button
                                aria-label={videoPlayback.muted ? 'Unmute live video' : 'Mute live video'}
                                onClick={() => void updateVideoPlayback({ muted: !videoPlayback.muted })}
                                className={`p-1 rounded shrink-0 ${videoPlayback.muted ? 'bg-red-600/80 text-white' : 'bg-[#32353e] text-zinc-200 hover:bg-[#3f434e]'}`}
                              >
                                {videoPlayback.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                              </button>
                              <input
                                type="range"
                                aria-label="Live video volume"
                                min={0}
                                max={100}
                                value={Math.round((videoPlayback.muted ? 0 : videoPlayback.volume) * 100)}
                                onChange={(e) => {
                                  const v = Number(e.target.value) / 100
                                  void updateVideoPlayback({ volume: v, muted: v === 0 })
                                }}
                                className="w-16 accent-emerald-400 cursor-pointer shrink-0"
                              />
                              <button
                                aria-label="Toggle live video loop"
                                onClick={() => void updateVideoPlayback({ loop: !videoPlayback.loop })}
                                className={`px-2 py-1 rounded text-[10px] font-semibold flex items-center gap-1 shrink-0 ${
                                  videoPlayback.loop ? 'bg-emerald-600 text-white' : 'bg-[#32353e] text-zinc-300 hover:bg-[#3f434e]'
                                }`}
                              >
                                <Repeat className="w-3 h-3" />
                                {videoPlayback.loop ? 'Loop' : 'Once'}
                              </button>
                              <button
                                aria-label="Stop live video"
                                onClick={() => void updateLiveFlags({ foregroundMedia: null })}
                                className="px-2 py-1 rounded bg-red-600/90 hover:bg-red-500 text-white text-[10px] font-bold flex items-center gap-1 shrink-0"
                              >
                                <Square className="w-2.5 h-2.5" />
                                Stop
                              </button>
                            </>
                          ) : (
                            <span className="text-[11px] text-zinc-300">
                              Videos project full-screen <strong className="text-emerald-300">with sound</strong>. Background <em>Motion Loops</em> stay muted behind lyrics.
                            </span>
                          )}
                        </div>
                      )}
                      {activeMediaBin === 'Sermon & Events' && <div className="px-3 py-1 border-b border-[#32353e]">
                        <button onClick={() => setShowDocumentImport(true)} className="text-xs font-semibold text-cyan-300">Import PDF / PowerPoint</button>
                      </div>}
                      <div className="flex-1 overflow-y-auto p-3">
                        {binAssets.length === 0 ? (
                          <div className="h-full border border-dashed border-[#343741] rounded flex items-center justify-center text-xs text-zinc-400">
                            {activeMediaBin === 'Videos'
                              ? 'Click "+ Import Video" to add videos (.mp4, .webm, .mov) to project with sound.'
                              : 'Click "+ Import Media" to add images, videos, PDF or PowerPoint. Documents appear in Sermon & Events.'}
                          </div>
                        ) : (
                          <div className="grid grid-cols-4 xl:grid-cols-6 gap-3">
                            {binAssets.map((asset) => {
                              const isStandalone = activeMediaBin === 'Sermon & Events' || activeMediaBin === 'Videos'
                              const isActive = activeMediaBin === 'Logos' ? liveState.logoMedia?.id === asset.id : isStandalone
                                ? liveState.foregroundMedia?.id === asset.id
                                : liveState.activeBackground?.id === asset.id &&
                                  !liveState.clearBackground

                              return (
                                <div
                                  key={asset.id}
                                  onClick={() =>
                                    activeMediaBin === 'Logos' ? updateLiveFlags({ logoMedia: asset }) : asset.documentId ? selectDocumentDeck(asset.documentId) : isStandalone
                                      ? activeMediaBin === 'Videos' || asset.mediaType === 'video'
                                        ? triggerForegroundVideo(asset)
                                        : triggerForegroundGraphic(asset)
                                      : triggerBackgroundMedia(asset)
                                  }
                                  className={`group relative rounded overflow-hidden aspect-video bg-black cursor-pointer ${
                                    isActive
                                      ? 'ring-[3px] ring-[#ff6b00]'
                                      : 'ring-1 ring-[#343741] hover:ring-zinc-400'
                                  }`}
                                >
                                  {asset.mediaType === 'atmosphere' ? (
                                    <div
                                      className="absolute inset-0"
                                      style={{ background: asset.url }}
                                    />
                                  ) : asset.mediaType === 'video' ? (
                                    <video
                                      src={asset.url}
                                      muted
                                      loop
                                      onMouseEnter={(e) => e.currentTarget.play()}
                                      onMouseLeave={(e) => e.currentTarget.pause()}
                                      className="absolute inset-0 w-full h-full object-cover"
                                    />
                                  ) : (
                                    <img
                                      src={asset.url}
                                      alt={asset.title}
                                      className={`absolute inset-0 w-full h-full ${asset.documentId ? 'object-contain' : 'object-cover'}`}
                                    />
                                  )}

                                  {activeMediaBin === 'Videos' && (
                                    <div className="absolute top-1 right-1 px-1.5 py-0.5 rounded bg-emerald-600/90 text-[9px] font-bold text-white flex items-center gap-1">
                                      <Volume2 className="w-2.5 h-2.5" /> Sound
                                    </div>
                                  )}
                                  <div className="absolute inset-x-0 bottom-0 px-2 py-1 bg-black/75 flex items-center justify-between text-[10px] text-white">
                                    <span className="truncate">{asset.documentId ? `${asset.documentTitle} (${asset.documentPages} pages)` : asset.title}</span>
                                    <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100">
                                      <button
                                        onClick={(e) => {
                                          e.stopPropagation()
                                          addToService('media', asset.id)
                                        }}
                                        className="px-1 rounded bg-white/20 text-[9px] font-bold"
                                      >
                                        +Play
                                      </button>
                                      {asset.mediaType !== 'atmosphere' && (
                                        <button
                                          onClick={(e) => {
                                            e.stopPropagation()
                                            if (asset.documentId && !window.confirm(`Remove all ${asset.documentPages} pages of "${asset.documentTitle}" from the library? Files remain on disk.`)) return
                                            deleteMedia(asset.id)
                                          }}
                                          className="text-zinc-400 hover:text-red-400"
                                        >
                                          <Trash2 className="w-3 h-3" />
                                        </button>
                                      )}
                                    </div>
                                  </div>
                                </div>
                              )
                            })}
                          </div>
                        )}
                      </div>

                      <div className="h-6 px-3 bg-[#232529] border-t border-[#141517] flex items-center justify-between text-[10px] text-zinc-400">
                        <span>
                          {activeMediaBin === 'Videos' ? 'Mode: Standalone Video Playback (With Sound)' : activeMediaBin === 'Sermon & Events'
                            ? 'Mode: Standalone Presentation Slide'
                            : 'Mode: Background Layer (Plays smoothly behind lyrics)'}
                        </span>
                        <span>Transition: Dissolve (0.4s)</span>
                      </div>
                    </div>
                  </section>
                )}
              </main>
            </>
          )}

          {/* =================================================================
              ZONE 5: RIGHT QUADRANT (Dynamic Screen Preview + Clear Stack + Show Controls)
             ================================================================= */}
          <aside className="studio-inspector w-[340px] bg-[#232428] border-l border-[#141517] flex flex-col min-h-0 shrink-0">
            {/* UPPER RIGHT: DYNAMIC PREVIEW + VERTICAL CLEAR LAYER COLUMN */}
            <div className="studio-preview-panel p-2.5 bg-[#1d1e22] border-b border-[#141517] space-y-2">
              <div className="flex items-center justify-between text-[10px] text-zinc-400 uppercase tracking-wider"><span>Preview</span><span className={activePreviewProfile?.enabled ? 'text-emerald-400' : 'text-zinc-500'}>{activePreviewProfile?.enabled ? 'Output on' : 'Output off'}</span></div>
              <div className="flex gap-2 items-stretch">
                <div className="flex-1 flex flex-col gap-1.5 min-w-0">
                  <div className="rounded overflow-hidden border border-[#343741] bg-black shadow-lg">
                    {activePreviewProfile && (
                      <ScaledMonitorFrame
                        liveState={liveState}
                        profile={activePreviewProfile}
                        allowForegroundAudio={operatorOwnsForegroundAudio && activePreviewProfile?.screenType === 'audience'}
                        onForegroundVideoProgress={handleForegroundVideoProgress}
                        onForegroundVideoEnded={handleForegroundVideoEnded}
                        className="w-full aspect-video"
                      />
                    )}
                  </div>

                  {/* Dynamic Screen Selector (Lists ALL user-created Audience & Stage screens!) */}
                  <div className="flex items-center justify-between gap-2 bg-[#26282e] px-2 py-1 rounded border border-[#32353e]">
                    <select
                      value={activePreviewProfile?.id ?? ''}
                      onChange={(e) => setPreviewProfileId(e.target.value)}
                      className="bg-transparent text-[11px] font-semibold text-white focus:outline-none flex-1 min-w-0 w-0 truncate"
                    >
                      {outputProfiles.map((p) => (
                        <option key={p.id} value={p.id} className="bg-[#232529] text-white">
                          {p.enabled ? '● ' : '○ '} {p.name} ({p.screenType})
                        </option>
                      ))}
                    </select>
                    <button
                      onClick={() => setShowDisplayMatrix(true)}
                      className="text-[10px] font-bold text-orange-400 hover:text-orange-300 shrink-0"
                    >
                      + Screens
                    </button>
                  </div>
                </div>

                {/* VERTICAL CLEAR LAYER STACK */}
                <div className="studio-clear-stack w-[48px] flex flex-col gap-1 shrink-0">
                  <button
                    onClick={() =>
                      updateLiveFlags({
                        clearText: true,
                        clearBackground: true,
                        foregroundMedia: null,
                        showLogo: false,
                        audienceMessage: '',
                        stageAlert: '',
                        blackout: false
                      })
                    }
                    className={`flex-1 rounded border text-[9px] font-bold flex flex-col items-center justify-center gap-0.5 transition ${
                      isAnyLayerLive
                        ? 'bg-red-600 hover:bg-red-500 border-red-400 text-white shadow'
                        : 'bg-[#26282e] border-[#32353e] text-zinc-500'
                    }`}
                  >
                    <Eraser className="w-3.5 h-3.5" />
                    Clear All
                  </button>

                  <button
                    onClick={() =>
                      updateLiveFlags({ clearText: true, foregroundMedia: null })
                    }
                    className={`py-1.5 rounded border text-[9px] font-bold flex flex-col items-center justify-center transition ${
                      isSlideLayerLive
                        ? 'bg-[#ff6b00] border-orange-300 text-white'
                        : 'bg-[#26282e] border-[#32353e] text-zinc-500'
                    }`}
                  >
                    <Type className="w-3 h-3" />
                    Slide
                  </button>

                  <button
                    onClick={() =>
                      updateLiveFlags({ clearBackground: true, foregroundMedia: null })
                    }
                    className={`py-1.5 rounded border text-[9px] font-bold flex flex-col items-center justify-center transition ${
                      isMediaLayerLive
                        ? 'bg-cyan-600 border-cyan-400 text-white'
                        : 'bg-[#26282e] border-[#32353e] text-zinc-500'
                    }`}
                  >
                    <ImageIcon className="w-3 h-3" />
                    Media
                  </button>

                  <button
                    onClick={() =>
                      updateLiveFlags({ showLogo: !liveState.showLogo, blackout: false })
                    }
                    className={`py-1.5 rounded border text-[9px] font-bold flex flex-col items-center justify-center transition ${
                      isPropsLogoLive
                        ? 'bg-blue-600 border-blue-400 text-white'
                        : 'bg-[#26282e] border-[#32353e] text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Tv className="w-3 h-3" />
                    Logo
                  </button>

                  <button
                    onClick={() => updateLiveFlags({ blackout: !liveState.blackout })}
                    className={`py-1.5 rounded border text-[9px] font-bold flex flex-col items-center justify-center transition ${
                      liveState.blackout
                        ? 'bg-black border-red-500 text-red-400 ring-1 ring-red-500'
                        : 'bg-[#26282e] border-[#32353e] text-zinc-400 hover:text-white'
                    }`}
                  >
                    <Monitor className="w-3 h-3" />
                    Black
                  </button>
                </div>
              </div>
            </div>

            {foregroundVideoAsset && (
              <div className="px-2.5 py-2 bg-[#1a1c21] border-b border-[#141517] space-y-1.5">
                <div className="flex items-center justify-between gap-2 text-[10px]">
                  <span className="font-semibold text-emerald-300 truncate flex items-center gap-1">
                    <Volume2 className="w-3 h-3 shrink-0" />
                    {foregroundVideoAsset.title}
                  </span>
                  <span className="font-mono text-zinc-300 shrink-0">
                    {formatVideoTime(videoProgress.current)} / {formatVideoTime(videoProgress.duration)}
                  </span>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => void updateVideoPlayback({ playing: !videoPlayback.playing, positionSeconds: videoProgress.current })}
                    className="px-2 py-0.5 rounded bg-[#2563eb] hover:bg-blue-500 text-white text-[10px] font-semibold flex items-center gap-1"
                  >
                    {videoPlayback.playing ? <Pause className="w-2.5 h-2.5" /> : <Play className="w-2.5 h-2.5" />}
                    {videoPlayback.playing ? 'Pause' : 'Play'}
                  </button>
                  <button
                    onClick={() => void updateVideoPlayback({ muted: !videoPlayback.muted })}
                    className={`p-1 rounded ${videoPlayback.muted ? 'bg-red-600/80 text-white' : 'bg-[#32353e] text-zinc-200'}`}
                    title={videoPlayback.muted ? 'Unmute' : 'Mute'}
                  >
                    {videoPlayback.muted ? <VolumeX className="w-3 h-3" /> : <Volume2 className="w-3 h-3" />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={Math.max(1, videoProgress.duration || 1)}
                    step={0.5}
                    value={Math.min(videoProgress.current, Math.max(1, videoProgress.duration || 1))}
                    onChange={(e) => {
                      const nextPos = Number(e.target.value)
                      setVideoProgress((prev) => ({ ...prev, current: nextPos }))
                      void updateVideoPlayback({ positionSeconds: nextPos, seekToken: Date.now() })
                    }}
                    className="flex-1 min-w-0 accent-blue-500 cursor-pointer"
                  />
                  <button
                    onClick={() => void updateLiveFlags({ foregroundMedia: null })}
                    className="px-1.5 py-0.5 rounded bg-red-600/90 hover:bg-red-500 text-white text-[10px] font-bold"
                  >
                    Stop
                  </button>
                </div>
              </div>
            )}
            {operatorOwnsForegroundAudio && activePreviewProfile?.screenType !== 'audience' && foregroundVideoAsset && (
              <video
                ref={foregroundFallbackVideoRef}
                key={foregroundVideoAsset.url}
                src={foregroundVideoAsset.url}
                playsInline
                className="hidden"
                onLoadedMetadata={(e) => {
                  const el = e.currentTarget
                  handleForegroundVideoProgress(el.currentTime, Number.isFinite(el.duration) ? el.duration : 0)
                  if (!liveState.blackout && !liveState.showLogo && videoPlayback.playing) void el.play().catch(() => undefined)
                }}
                onTimeUpdate={(e) => handleForegroundVideoProgress(e.currentTarget.currentTime, Number.isFinite(e.currentTarget.duration) ? e.currentTarget.duration : 0)}
                onEnded={handleForegroundVideoEnded}
              />
            )}

            {/* LOWER RIGHT: SHOW CONTROLS DRAWER + FAR-RIGHT VERTICAL ICON RAIL */}
            <div className="studio-show-controls flex-1 flex min-h-0">
              <div className="flex-1 min-w-0 overflow-y-auto p-3">
                {activeShowControl === 'audio' && (
                  <AudioBinDrawer playback={audioPlayback}
                    tracks={audioTracks}
                    onImportAudio={importAudioTracks}
                    onDeleteAudio={deleteAudioTrack}
                  />
                )}

                {activeShowControl === 'timers' && (
                  <div className="space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Timers & Countdown
                    </div>

                    <div className="p-3.5 rounded-lg bg-[#18191c] border border-[#32353e] text-center space-y-3">
                      <div data-timer-state={timerDisplay(liveState.timerSeconds, liveState.timerMode).label}
                        className={`text-3xl font-mono font-extrabold ${timerDisplay(liveState.timerSeconds, liveState.timerMode).textClass}`}>
                        {liveState.timerMode === 'countdown' && liveState.timerSeconds < 0 && <div className="text-[11px] tracking-wider mb-1">OVERTIME</div>}
                        {timerDisplay(liveState.timerSeconds, liveState.timerMode).time}
                      </div>

                      <div className="flex gap-2">
                        <button
                          onClick={() =>
                            updateLiveFlags({ timerRunning: !liveState.timerRunning })
                          }
                          className={`flex-1 py-1.5 rounded text-xs font-bold flex items-center justify-center gap-1.5 ${
                            liveState.timerRunning
                              ? 'bg-amber-500 text-black'
                              : 'bg-emerald-600 hover:bg-emerald-500 text-white'
                          }`}
                        >
                          {liveState.timerRunning ? (
                            <>
                              <Pause className="w-3.5 h-3.5" /> Pause
                            </>
                          ) : (
                            <>
                              <Play className="w-3.5 h-3.5" /> Start
                            </>
                          )}
                        </button>
                        <button
                          onClick={() =>
                            updateLiveFlags({
                              timerSeconds: 0,
                              timerMode: 'elapsed',
                              timerRunning: false
                            })
                          }
                          className="px-2.5 py-1.5 rounded bg-[#2b2e36] text-zinc-300 hover:text-white"
                        >
                          <RotateCcw className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-1.5">
                      <div className="text-[11px] text-zinc-400">Countdown Presets:</div>
                      <div className="grid grid-cols-4 gap-1.5">
                        {Array.from({ length: 12 }, (_, index) => (index + 1) * 5).map((m) => (
                          <button
                            key={m}
                            aria-label={`${m} minute countdown`}
                            onClick={() =>
                              updateLiveFlags({
                                timerSeconds: m * 60,
                                timerMode: 'countdown',
                                timerRunning: false
                              })
                            }
                            className="py-1.5 rounded bg-[#2b2e36] hover:bg-[#363a44] text-xs font-mono text-zinc-200"
                          >
                            {m}:00
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}

                {activeShowControl === 'messages' && (
                  <div className="space-y-4">
                    {/* 1. Private Stage Message */}
                    <div className="space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-orange-300">
                        1. Stage Message (Back TV Only)
                      </div>
                      <textarea
                        aria-label="Stage message"
                        rows={3}
                        value={stageMsgDraft}
                        onChange={(e) => setStageMsgDraft(e.target.value)}
                        placeholder="e.g. Wrap up chorus — Pastor ready"
                        className="studio-message-input w-full px-3 py-2.5 rounded bg-[#18191c] border border-[#32353e] text-[13px] leading-relaxed text-white focus:outline-none focus:border-blue-400"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => updateLiveFlags({ stageAlert: stageMsgDraft })}
                          className="flex-1 py-1.5 rounded bg-[#ff6b00] hover:bg-orange-500 text-white text-xs font-bold"
                        >
                          Show on Stage
                        </button>
                        <button
                          onClick={() => {
                            setStageMsgDraft('')
                            updateLiveFlags({ stageAlert: '' })
                          }}
                          className="px-3 py-1.5 rounded bg-[#2b2e36] text-xs text-zinc-200"
                        >
                          Hide
                        </button>
                      </div>
                    </div>

                    {/* 2. Audience Notice / Childcare Number Banner */}
                    <div className="pt-3 border-t border-[#32353e] space-y-2">
                      <div className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                        2. Audience Notice (Top Banner)
                      </div>
                      <textarea
                        aria-label="Audience notice"
                        rows={3}
                        value={audienceMsgDraft}
                        onChange={(e) => setAudienceMsgDraft(e.target.value)}
                        placeholder="e.g. Parent #104 needed in Kids Room"
                        className="studio-message-input w-full px-3 py-2.5 rounded bg-[#18191c] border border-[#32353e] text-[13px] leading-relaxed text-white focus:outline-none focus:border-blue-400"
                      />
                      <div className="flex gap-2">
                        <button
                          onClick={() => updateLiveFlags({ audienceMessage: audienceMsgDraft })}
                          className="flex-1 py-1.5 rounded bg-amber-600 hover:bg-amber-500 text-white text-xs font-bold"
                        >
                          Show to Audience
                        </button>
                        <button
                          onClick={() => {
                            setAudienceMsgDraft('')
                            updateLiveFlags({ audienceMessage: '' })
                          }}
                          className="px-3 py-1.5 rounded bg-[#2b2e36] text-xs text-zinc-200"
                        >
                          Hide
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {activeShowControl === 'stage' && (
                  <div className="space-y-3">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400">
                      Screens & Stage Controls ({outputProfiles.length} Configured)
                    </div>

                    <div className="p-3 rounded bg-[#18191c] border border-[#32353e] flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-white">Band Chords on Stage</div>
                        <div className="text-[10px] text-zinc-400">
                          Show guitar/keys chords on Stage TVs
                        </div>
                      </div>
                      <button
                        onClick={() =>
                          updateLiveFlags({ stageShowChords: !liveState.stageShowChords })
                        }
                        className={`px-3 py-1 rounded text-xs font-bold ${
                          liveState.stageShowChords
                            ? 'bg-cyan-600 text-white'
                            : 'bg-[#2b2e36] text-zinc-400'
                        }`}
                      >
                        {liveState.stageShowChords ? 'ON' : 'OFF'}
                      </button>
                    </div>

                    <div className="space-y-1.5">
                      {outputProfiles.map((prof) => (
                        <div
                          key={prof.id}
                          className="px-3 py-2 rounded bg-[#18191c] border border-[#32353e] flex items-center justify-between gap-2"
                        >
                          <div className="min-w-0">
                            <div className="text-xs font-medium text-zinc-200 truncate">
                              {prof.name}
                            </div>
                            <div className="text-[10px] text-zinc-500 uppercase">
                              {prof.screenType} • {prof.windowMode}
                            </div>
                          </div>
                          <button
                            onClick={() =>
                              saveOutputProfile({ ...prof, enabled: !prof.enabled })
                            }
                            className={`px-2.5 py-1 rounded text-[10px] font-bold shrink-0 ${
                              prof.enabled
                                ? 'bg-emerald-600 text-white'
                                : 'bg-[#2b2e36] text-zinc-400 hover:text-white'
                            }`}
                          >
                            {prof.enabled ? 'LIVE' : 'OFF'}
                          </button>
                        </div>
                      ))}
                    </div>

                    <button
                      onClick={() => setShowDisplayMatrix(true)}
                      className="w-full py-2 rounded bg-[#2d3039] hover:bg-[#383c47] text-xs font-bold text-orange-300"
                    >
                      + Add / Choose Physical Screens...
                    </button>
                  </div>
                )}

                {activeShowControl === 'keys' && (
                  <div className="space-y-1.5 text-xs">
                    <div className="text-[11px] font-bold uppercase tracking-wider text-zinc-400 mb-2">
                      Keyboard Shortcuts
                    </div>
                    <p className="text-[11px] text-zinc-400">Section keys follow the selected song’s arrangement from left to right. Repeated choruses have separate positions.</p>
                    <button onClick={() => setShowShortcutEditor(true)} className="rounded bg-[#32353e] px-3 py-2 text-xs text-cyan-300">Customize shortcuts</button>
                    {shortcutError && <p role="alert" className="text-xs text-red-300">{shortcutError}</p>}
                    {SHORTCUT_ACTIONS.map(([id, action]) => (
                      <div
                        key={id}
                        className="px-2.5 py-1.5 rounded bg-[#18191c] flex items-center justify-between"
                      >
                        <span className="text-zinc-300">{action}</span>
                        <kbd className="px-1.5 py-0.5 rounded bg-[#2b2e36] font-mono text-[10px] text-orange-300">
                          {shortcutBindings[id]?.map(shortcutLabel).join(' / ') || 'Unassigned'}
                        </kbd>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* FAR-RIGHT VERTICAL SHOW CONTROLS STRIP (Audio | Timers | Msgs | Stage | Keys) */}
              <div className="w-12 bg-[#1b1c20] border-l border-[#141517] flex flex-col items-center py-2 gap-1.5 shrink-0">
                {(
                  [
                    { id: 'audio', icon: Volume2, label: 'Audio' },
                    { id: 'timers', icon: Clock, label: 'Timers' },
                    { id: 'messages', icon: MessageSquare, label: 'Msgs' },
                    { id: 'stage', icon: Tv, label: 'Screens' },
                    { id: 'keys', icon: Keyboard, label: 'Keys' }
                  ] as const
                ).map(({ id, icon: Icon, label }) => (
                  <button
                    key={id}
                    onClick={() => setActiveShowControl(id)}
                    className={`w-10 py-2 rounded-md flex flex-col items-center gap-1 transition ${
                      activeShowControl === id
                        ? 'bg-[#343741] text-white'
                        : 'text-zinc-400 hover:text-zinc-200 hover:bg-[#26282f]'
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="text-[9px] font-semibold">{label}</span>
                  </button>
                ))}
              </div>
            </div>
          </aside>
        </div>
      )}

      {/* Modals */}
      {showAudioOverlay && <div className="fixed inset-0 z-50 bg-black/65 flex items-center justify-center p-4 app-no-drag">
        <section role="dialog" aria-modal="true" aria-label="Audio controls" className="w-[420px] max-w-full max-h-[88vh] bg-[#232529] rounded-xl border border-[#454852] flex flex-col overflow-hidden">
          <header className="flex justify-between items-center px-4 py-3 border-b border-[#3b3e47] text-sm text-white"><span>Audio controls</span><button aria-label="Close audio controls" onClick={() => setShowAudioOverlay(false)} className="studio-icon-button"><X size={16}/></button></header>
          <div className="p-4 overflow-y-auto"><AudioBinDrawer playback={audioPlayback} tracks={audioTracks} onImportAudio={importAudioTracks} onDeleteAudio={deleteAudioTrack}/></div>
        </section>
      </div>}
      {showSearchModal && (
        <QuickSearchModal
          songs={songs}
          onSelectSong={(song) => {
            selectSongForDeck(song.id)
            setCenterMode('show')
          }}
          onAddToPlaylist={(song) => addToService('song', song.id)}
          onCreateNew={() => {
            setEditingSong(null)
            setCenterMode('edit')
          }}
          onClose={() => setShowSearchModal(false)}
        />
      )}

      {showSharedLibrary && <SharedLibraryModal onClose={() => setShowSharedLibrary(false)} />}
      {showMediaStorage && <MediaStorageModal onClose={() => setShowMediaStorage(false)} />}
      {showDocumentImport && <DocumentImportModal onClose={() => setShowDocumentImport(false)} onImported={result => {
        useStudioStore.setState({ mediaAssets: result.mediaAssets, selectedDocumentId: result.documentId, activeMediaBin: 'Sermon & Events' })
        setShowDocumentImport(false); setCenterMode('show')
      }} />}
      {showShortcutEditor && <KeyboardShortcutsModal bindings={shortcutBindings} onClose={() => setShowShortcutEditor(false)}
        onSave={async (bindings) => { setShortcutBindings(await window.nscApi.saveShortcuts(bindings)); setShortcutError('') }} />}

      {showDisplayMatrix && (
        <DisplayMatrixModal
          displays={displays}
          profiles={outputProfiles}
          storagePath={storagePath}
          onClose={() => setShowDisplayMatrix(false)}
          onRefreshDisplays={refreshDisplays}
          onIdentifyDisplays={identifyDisplays}
          onCreateProfile={createScreenProfile}
          onUpdateProfile={saveOutputProfile}
          onDeleteProfile={deleteOutputProfile}
          onExportBackup={exportBackup}
          onImportBackup={importBackup}
        />
      )}
    </div>
  )
}
