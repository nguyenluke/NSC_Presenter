import { create } from 'zustand'
import {
  AudioCategory,
  AudioTrack,
  DisplayInfo,
  LivePresentationState,
  MediaAsset,
  MediaBin,
  OutputProfile,
  ScreenType,
  ServiceItem,
  ServiceSetId,
  SlideCue,
  Song,
  SongInput,
  VideoPlaybackState
} from '@shared/types'

export function songSectionEntries(song: Song | undefined | null) {
  if (!song) return []
  let startIndex = 0
  const result: Array<{ section: Song['sections'][number]; startIndex: number; orderIndex: number }> = []
  for (const id of song.arrangement.length ? song.arrangement : song.sections.map(section => section.id)) {
    const section = song.sections.find(section => section.id === id)
    if (!section?.slides.length) continue
    result.push({ section, startIndex, orderIndex: result.length })
    startIndex += section.slides.length
  }
  return result
}

export function flattenSongSlides(song: Song | undefined | null): SlideCue[] {
  if (!song) return []
  const sectionOrder =
    song.arrangement && song.arrangement.length > 0
      ? song.arrangement
      : song.sections.map((s) => s.id)

  const cues: SlideCue[] = []
  let idx = 0

  for (const secId of sectionOrder) {
    const sec = song.sections.find((s) => s.id === secId)
    if (!sec) continue
    for (const slide of sec.slides) {
      cues.push({
        ...slide,
        sectionId: sec.id,
        sectionLabel: sec.label,
        sectionType: sec.type,
        globalIndex: idx++
      })
    }
  }
  return cues
}

interface StudioStore {
  initialized: boolean
  songs: Song[]
  temporarySongs: Record<number, Song>
  mediaAssets: MediaAsset[]
  audioTracks: AudioTrack[]
  serviceItems: ServiceItem[]
  outputProfiles: OutputProfile[]
  displays: DisplayInfo[]
  newlyDetectedDisplayAlert: boolean
  storagePath: string

  selectedSongId: number | null
  recentSongIds: number[]
  selectedDocumentId: string | null
  selectDocumentDeck: (id: string | null) => void
  activeMediaBin: MediaBin
  activeServiceSet: ServiceSetId
  setActiveServiceSet: (setId: ServiceSetId) => void
  liveState: LivePresentationState
  foregroundAudioProfileId: string | null

  refreshLibrarySongs: () => Promise<void>
  bootstrap: () => Promise<void>
  dismissDisplayAlert: () => void
  selectSongForDeck: (songId: number) => void
  setActiveMediaBin: (bin: MediaBin) => void

  triggerSlide: (song: Song, globalIndex: number) => Promise<void>
  triggerAdHocSlide: (
    title: string,
    current: SlideCue,
    next: SlideCue | null
  ) => Promise<void>
  stepSlide: (delta: 1 | -1) => Promise<void>
  jumpToSectionNumber: (oneBasedSectionNum: number) => Promise<void>

  triggerBackgroundMedia: (asset: MediaAsset) => Promise<void>
  triggerForegroundGraphic: (asset: MediaAsset) => Promise<void>
  triggerForegroundVideo: (asset: MediaAsset) => Promise<void>
  updateVideoPlayback: (patch: Partial<VideoPlaybackState>) => Promise<void>
  updateLiveFlags: (partial: Partial<LivePresentationState>) => Promise<void>

  saveSong: (input: SongInput) => Promise<Song | undefined>
  useSongTemporarily: (input: SongInput) => Promise<void>
  discardTemporarySong: (id: number) => Promise<void>
  deleteSong: (id: number) => Promise<void>

  addToService: (itemType: 'song' | 'media', targetId: number) => Promise<void>
  removeFromService: (id: number) => Promise<void>
  moveServiceItem: (id: number, direction: -1 | 1) => Promise<void>
  reorderServiceItem: (draggedId: number, targetId: number) => Promise<void>

  importVisuals: (bin: MediaBin) => Promise<void>
  deleteMedia: (id: number) => Promise<void>

  importAudioTracks: (category: AudioCategory) => Promise<void>
  deleteAudioTrack: (id: number) => Promise<void>

  refreshDisplays: () => Promise<void>
  identifyDisplays: () => Promise<void>
  createScreenProfile: (screenType: ScreenType, assignedDisplayId?: number | null) => Promise<OutputProfile>
  saveOutputProfile: (profile: OutputProfile) => Promise<void>
  deleteOutputProfile: (id: string) => Promise<void>

  exportBackup: () => Promise<boolean>
  importBackup: () => Promise<boolean>
}

const defaultLiveState: LivePresentationState = {
  activeSongId: null,
  activeSongTitle: '',
  activeSongKey: '',
  activeSlideGlobalIndex: -1,
  currentSlide: null,
  nextSlide: null,
  activeBackground: null,
  foregroundMedia: null,
  videoPlayback: {
    playing: true,
    loop: false,
    muted: false,
    volume: 1,
    positionSeconds: 0,
    seekToken: 0,
    updatedAt: 0
  },
  clearText: false,
  clearBackground: false,
  blackout: false,
  showLogo: false,
  logoMedia: null,
  audienceMessage: '',
  stageAlert: '',
  stageShowChords: true,
  timerRunning: false,
  timerSeconds: 300,
  timerMode: 'countdown'
}

const RECENT_SONGS_STORAGE_KEY = 'nsc.recentSongIds'
const MAX_STORED_RECENT_SONGS = 30

function readRecentSongIds(): number[] {
  try {
    const raw = window.localStorage.getItem(RECENT_SONGS_STORAGE_KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw)
    if (!Array.isArray(parsed)) return []
    return parsed.filter((id): id is number => Number.isInteger(id) && id > 0).slice(0, MAX_STORED_RECENT_SONGS)
  } catch {
    return []
  }
}

function writeRecentSongIds(ids: number[]): void {
  try {
    window.localStorage.setItem(RECENT_SONGS_STORAGE_KEY, JSON.stringify(ids.slice(0, MAX_STORED_RECENT_SONGS)))
  } catch {
    // Restricted storage contexts (e.g. data: test harnesses) keep recent songs in memory.
  }
}

function nextRecentSongIds(
  currentIds: number[],
  songs: Song[],
  songId: number,
  moveIfAlreadyInTop10: boolean
): number[] {
  if (!songs.some((song) => song.id === songId)) return currentIds
  const validSet = new Set(songs.map((song) => song.id))
  const cleaned = currentIds.filter((id) => validSet.has(id))
  const top10 = cleaned.slice(0, 10)
  if (!moveIfAlreadyInTop10 && top10.includes(songId)) return cleaned
  const updated = [songId, ...cleaned.filter((id) => id !== songId)].slice(0, MAX_STORED_RECENT_SONGS)
  writeRecentSongIds(updated)
  return updated
}

export const useStudioStore = create<StudioStore>((set, get) => ({
  initialized: false,
  songs: [],
  temporarySongs: {},
  mediaAssets: [],
  audioTracks: [],
  serviceItems: [],
  outputProfiles: [],
  displays: [],
  newlyDetectedDisplayAlert: false,
  storagePath: '',

  selectedSongId: null,
  recentSongIds: readRecentSongIds(),
  selectedDocumentId: null,
  selectDocumentDeck: (id) => set({ selectedDocumentId: id }),
  activeMediaBin: 'Worship Designs',
  activeServiceSet: 'sunday',
  setActiveServiceSet: (setId) => set({ activeServiceSet: setId }),
  liveState: defaultLiveState,
  foregroundAudioProfileId: null,

  bootstrap: async () => {
    const data = await window.nscApi.bootstrap()
    set({
      initialized: true,
      songs: data.songs,
      mediaAssets: data.mediaAssets,
      audioTracks: data.audioTracks,
      serviceItems: data.serviceItems,
      outputProfiles: data.outputProfiles,
      displays: data.displays,
      liveState: data.liveState,
      foregroundAudioProfileId: data.foregroundAudioProfileId ?? null,
      storagePath: data.storagePath,
      selectedSongId: data.songs[0]?.id ?? null
    })

    window.nscApi.onStateSync(({ liveState, outputProfiles, foregroundAudioProfileId }) => {
      set((state) => ({
        liveState,
        outputProfiles,
        foregroundAudioProfileId:
          foregroundAudioProfileId !== undefined ? foregroundAudioProfileId : state.foregroundAudioProfileId
      }))
    })

    window.nscApi.onDisplaysChanged((newDisplays) => {
      const prevCount = get().displays.length
      set({
        displays: newDisplays,
        newlyDetectedDisplayAlert: newDisplays.length > prevCount
      })
    })
  },

  refreshLibrarySongs: async () => {
    const data = await window.nscApi.bootstrap()
    set((state) => ({ songs: data.songs, serviceItems: data.serviceItems,
      temporarySongs: Object.fromEntries(Object.entries(state.temporarySongs)
        .filter(([id]) => data.songs.some((song) => song.id === Number(id)))),
      selectedSongId: data.songs.some((song) => song.id === state.selectedSongId)
        ? state.selectedSongId : data.songs[0]?.id ?? null }))
  },

  dismissDisplayAlert: () => set({ newlyDetectedDisplayAlert: false }),

  selectSongForDeck: (songId) => {
    set((state) => ({
      selectedSongId: songId,
      selectedDocumentId: null,
      recentSongIds: nextRecentSongIds(state.recentSongIds, state.songs, songId, false)
    }))
  },

  setActiveMediaBin: (bin) => {
    set({ activeMediaBin: bin })
  },

  triggerSlide: async (song, globalIndex) => {
    song = get().temporarySongs[song.id] ?? song
    const cues = flattenSongSlides(song)
    const current = cues[globalIndex] || null
    const next = cues[globalIndex + 1] || null

    const updated = await window.nscApi.updateLiveState({
      activeSongId: song.id,
      activeSongTitle: song.titleSecondary
        ? `${song.titlePrimary} / ${song.titleSecondary}`
        : song.titlePrimary,
      activeSongKey: song.musicalKey,
      activeSlideGlobalIndex: globalIndex,
      currentSlide: current,
      nextSlide: next,
      foregroundMedia: null,
      clearText: false,
      blackout: false,
      showLogo: false
    })
    set((state) => ({
      liveState: updated,
      selectedSongId: song.id,
      selectedDocumentId: null,
      recentSongIds: nextRecentSongIds(state.recentSongIds, state.songs, song.id, true)
    }))
  },

  triggerAdHocSlide: async (title, current, next) => {
    const updated = await window.nscApi.updateLiveState({
      activeSongId: null,
      activeSongTitle: title,
      activeSongKey: '',
      activeSlideGlobalIndex: current.globalIndex,
      currentSlide: current,
      nextSlide: next,
      foregroundMedia: null,
      clearText: false,
      blackout: false,
      showLogo: false
    })
    set({ liveState: updated })
  },

  stepSlide: async (delta) => {
    const document = get().liveState.foregroundMedia
    if (document?.documentId) {
      const pages = get().mediaAssets.filter(asset => asset.documentId === document.documentId)
        .sort((a,b) => (a.documentPage ?? 0) - (b.documentPage ?? 0))
      const index = pages.findIndex(page => page.id === document.id)
      const target = pages[Math.max(0, Math.min(pages.length - 1, index + delta))]
      if (target) await get().triggerForegroundGraphic(target)
      return
    }
    const { songs, selectedSongId, liveState, triggerSlide } = get()
    const targetSongId = liveState.activeSongId ?? selectedSongId
    const song = get().temporarySongs[targetSongId ?? -1] ?? songs.find((s) => s.id === targetSongId)
    if (!song) return

    const cues = flattenSongSlides(song)
    if (cues.length === 0) return

    const nextIdx =
      liveState.activeSongId === song.id
        ? Math.max(0, Math.min(cues.length - 1, liveState.activeSlideGlobalIndex + delta))
        : 0

    await triggerSlide(song, nextIdx)
  },

  jumpToSectionNumber: async (oneBasedSectionNum) => {
    const { songs, selectedSongId, liveState, triggerSlide } = get()
    const targetSongId = selectedSongId ?? liveState.activeSongId
    const song = get().temporarySongs[targetSongId ?? -1] ?? songs.find((s) => s.id === targetSongId)
    if (!song) return

    const cues = flattenSongSlides(song)
    const targetSlideIdx = songSectionEntries(song)[oneBasedSectionNum - 1]?.startIndex
    if (targetSlideIdx !== undefined && cues[targetSlideIdx]) {
      await triggerSlide(song, targetSlideIdx)
    }
  },

  triggerBackgroundMedia: async (asset) => {
    const updated = await window.nscApi.updateLiveState({
      activeBackground: asset,
      foregroundMedia: null,
      clearBackground: false,
      blackout: false,
      showLogo: false
    })
    set({ liveState: updated })
  },

  triggerForegroundGraphic: async (asset) => {
    if (asset.mediaType === 'video') {
      await get().triggerForegroundVideo(asset)
      return
    }
    const updated = await window.nscApi.updateLiveState({
      foregroundMedia: asset,
      blackout: false,
      showLogo: false,
      ...(asset.documentId ? { clearText: true, currentSlide: null, nextSlide: null, activeSongId: null,
        activeSongTitle: asset.documentTitle ?? asset.title, activeSongKey: '', activeSlideGlobalIndex: -1 } : {})
    })
    set({ liveState: updated, selectedDocumentId: asset.documentId ?? null })
  },

  triggerForegroundVideo: async (asset) => {
    const prevPlayback = get().liveState.videoPlayback
    const now = Date.now()
    const updated = await window.nscApi.updateLiveState({
      foregroundMedia: asset,
      blackout: false,
      showLogo: false,
      videoPlayback: {
        playing: true,
        loop: prevPlayback?.loop ?? false,
        muted: false,
        volume: prevPlayback?.volume && prevPlayback.volume > 0 ? prevPlayback.volume : 1,
        positionSeconds: 0,
        seekToken: now,
        updatedAt: now
      }
    })
    set({ liveState: updated, selectedDocumentId: null })
  },

  updateVideoPlayback: async (patch) => {
    const current = get().liveState.videoPlayback ?? {
      playing: true,
      loop: false,
      muted: false,
      volume: 1,
      positionSeconds: 0,
      seekToken: 0,
      updatedAt: 0
    }
    const updated = await window.nscApi.updateLiveState({
      videoPlayback: {
        ...current,
        ...patch,
        updatedAt: Date.now()
      }
    })
    set({ liveState: updated })
  },

  updateLiveFlags: async (partial) => {
    const updated = await window.nscApi.updateLiveState(partial)
    set({ liveState: updated })
  },

  useSongTemporarily: async (input) => {
    const original = get().songs.find((song) => song.id === input.id)
    if (!original) throw new Error('Save a new song before using temporary edits.')
    const draft: Song = { ...structuredClone(input), id: original.id, updatedAt: original.updatedAt }
    set((state) => ({ temporarySongs: { ...state.temporarySongs, [draft.id]: draft } }))
    const { liveState } = get()
    if (liveState.activeSongId === draft.id) {
      const cues = flattenSongSlides(draft)
      const index = Math.max(0, Math.min(liveState.activeSlideGlobalIndex, cues.length - 1))
      await get().updateLiveFlags({ activeSongKey: draft.musicalKey,
        activeSongTitle: draft.titleSecondary ? `${draft.titlePrimary} / ${draft.titleSecondary}` : draft.titlePrimary,
        activeSlideGlobalIndex: index, currentSlide: cues[index] ?? null, nextSlide: cues[index + 1] ?? null })
    }
  },

  discardTemporarySong: async (id) => {
    const original = get().songs.find((song) => song.id === id)
    set((state) => {
      const temporarySongs = { ...state.temporarySongs }
      delete temporarySongs[id]
      return { temporarySongs }
    })
    const { liveState } = get()
    if (original && liveState.activeSongId === id) {
      const cues = flattenSongSlides(original)
      const index = Math.max(0, Math.min(liveState.activeSlideGlobalIndex, cues.length - 1))
      await get().updateLiveFlags({ activeSongKey: original.musicalKey,
        activeSongTitle: original.titleSecondary ? `${original.titlePrimary} / ${original.titleSecondary}` : original.titlePrimary,
        activeSlideGlobalIndex: index, currentSlide: cues[index] ?? null, nextSlide: cues[index + 1] ?? null })
    }
  },

  saveSong: async (input) => {
    const songs = await window.nscApi.saveSong(input)
    const saved = input.id ? songs.find((s) => s.id === input.id) : songs[0]
    const temporarySongs = { ...get().temporarySongs }
    if (saved) delete temporarySongs[saved.id]
    set((state) => ({
      songs,
      temporarySongs,
      selectedSongId: saved?.id ?? state.selectedSongId,
      recentSongIds: saved ? nextRecentSongIds(state.recentSongIds, songs, saved.id, true) : state.recentSongIds
    }))
    const { liveState, triggerSlide } = get()
    if (saved && liveState.activeSongId === saved.id && liveState.activeSlideGlobalIndex >= 0) {
      await triggerSlide(saved, liveState.activeSlideGlobalIndex)
    }
    return saved
  },

  deleteSong: async (id) => {
    const res = await window.nscApi.deleteSong(id)
    const temporarySongs = { ...get().temporarySongs }
    delete temporarySongs[id]
    set((state) => ({
      songs: res.songs,
      temporarySongs,
      serviceItems: res.serviceItems,
      selectedSongId:
        state.selectedSongId === id ? (res.songs[0]?.id ?? null) : state.selectedSongId
    }))
  },

  addToService: async (itemType, targetId) => {
    const serviceItems = await window.nscApi.addServiceItem(itemType, targetId, get().activeServiceSet)
    set((state) => ({
      serviceItems,
      recentSongIds:
        itemType === 'song'
          ? nextRecentSongIds(state.recentSongIds, state.songs, targetId, true)
          : state.recentSongIds
    }))
  },

  removeFromService: async (id) => {
    const serviceItems = await window.nscApi.removeServiceItem(id)
    set({ serviceItems })
  },

  moveServiceItem: async (id, direction) => {
    const allItems = get().serviceItems
    const target = allItems.find((i) => i.id === id)
    if (!target) return
    const setKey = target.setId ?? 'sunday'
    const items = allItems.filter((i) => (i.setId ?? 'sunday') === setKey)
    const idx = items.findIndex((i) => i.id === id)
    const swapIdx = idx + direction
    if (idx < 0 || swapIdx < 0 || swapIdx >= items.length) return
    const temp = items[idx]
    items[idx] = items[swapIdx]
    items[swapIdx] = temp
    const reordered = await window.nscApi.reorderServiceItems(items.map((i) => i.id))
    set({ serviceItems: reordered })
  },

  reorderServiceItem: async (draggedId, targetId) => {
    if (draggedId === targetId) return
    const allItems = get().serviceItems
    const dragged = allItems.find((i) => i.id === draggedId)
    const target = allItems.find((i) => i.id === targetId)
    if (!dragged || !target) return
    const setKey = dragged.setId ?? 'sunday'
    if ((target.setId ?? 'sunday') !== setKey) return
    const items = allItems.filter((i) => (i.setId ?? 'sunday') === setKey)
    const fromIdx = items.findIndex((i) => i.id === draggedId)
    const toIdx = items.findIndex((i) => i.id === targetId)
    if (fromIdx < 0 || toIdx < 0) return
    const [moved] = items.splice(fromIdx, 1)
    items.splice(toIdx, 0, moved)
    const reordered = await window.nscApi.reorderServiceItems(items.map((i) => i.id))
    set({ serviceItems: reordered })
  },

  importVisuals: async (bin) => {
    const existingIds = new Set(get().mediaAssets.map(asset => asset.id))
    const mediaAssets = await window.nscApi.importVisualMedia(bin)
    const document = mediaAssets.find(asset => asset.documentId && !existingIds.has(asset.id))
    set({ mediaAssets, ...(document ? { selectedDocumentId: document.documentId, activeMediaBin: 'Sermon & Events' as const } : {}) })
  },

  deleteMedia: async (id) => {
    const asset = get().mediaAssets.find(asset => asset.id === id)
    if (asset?.documentId) {
      const result = await window.nscApi.deleteDocument(asset.documentId)
      set({ ...result, selectedDocumentId: get().selectedDocumentId === asset.documentId ? null : get().selectedDocumentId })
      return
    }
    const mediaAssets = await window.nscApi.deleteMedia(id)
    set({ mediaAssets })
  },

  importAudioTracks: async (category) => {
    const audioTracks = await window.nscApi.importAudioTracks(category)
    set({ audioTracks })
  },

  deleteAudioTrack: async (id) => {
    const audioTracks = await window.nscApi.deleteAudioTrack(id)
    set({ audioTracks })
  },

  refreshDisplays: async () => {
    const displays = await window.nscApi.getDisplays()
    set({ displays })
  },

  identifyDisplays: async () => {
    await window.nscApi.identifyDisplays()
  },

  createScreenProfile: async (screenType, assignedDisplayId = null) => {
    const { outputProfiles, displays } = get()
    const count = outputProfiles.filter((p) => p.screenType === screenType).length + 1
    const externalDisplay =
      assignedDisplayId !== null
        ? displays.find((d) => d.id === assignedDisplayId)
        : displays.find((d) => !d.isPrimary)

    const newProfile: OutputProfile = {
      id: `${screenType}-${Date.now()}`,
      name:
        screenType === 'stage'
          ? `Stage Display ${count}`
          : count === 1
            ? 'Main Audience Screen'
            : `Audience Screen ${count}`,
      screenType,
      enabled: false,
      windowMode: externalDisplay ? 'fullscreen' : 'virtual',
      assignedDisplayId: externalDisplay ? externalDisplay.id : null,
      languageMode: 'both',
      primaryFontSize: screenType === 'stage' ? 60 : 62,
      secondaryFontSize: screenType === 'stage' ? 40 : 40,
      primaryColor: '#FFFFFF',
      secondaryColor: screenType === 'stage' ? '#FDE047' : '#FCD34D',
      dimOpacity: screenType === 'stage' ? 0 : 0.35,
      verticalAlign: 'center'
    }

    const updated = await window.nscApi.saveOutputProfile(newProfile)
    set({ outputProfiles: updated })
    return newProfile
  },

  saveOutputProfile: async (profile) => {
    const outputProfiles = await window.nscApi.saveOutputProfile(profile)
    set({ outputProfiles })
  },

  deleteOutputProfile: async (id) => {
    const outputProfiles = await window.nscApi.deleteOutputProfile(id)
    set({ outputProfiles })
  },

  exportBackup: async () => {
    return window.nscApi.exportBackup()
  },

  importBackup: async () => {
    const data = await window.nscApi.importBackup()
    if (!data) return false
    set({
      songs: data.songs,
      temporarySongs: {},
      selectedDocumentId: null,
      mediaAssets: data.mediaAssets,
      audioTracks: data.audioTracks,
      serviceItems: data.serviceItems,
      outputProfiles: data.outputProfiles,
      displays: data.displays,
      liveState: data.liveState,
      foregroundAudioProfileId: data.foregroundAudioProfileId ?? null,
      selectedSongId: data.songs[0]?.id ?? null
    })
    return true
  }
}))
