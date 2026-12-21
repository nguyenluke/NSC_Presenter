import React, { memo, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { LineOverflowMode, LivePresentationState, MediaAsset, OutputProfile, SlideCue, TextStyle } from '@shared/types'
import { customTextGeometry, normalizeTextLayout } from '@shared/textLayout'
import { textStyle } from '@shared/textStyle'
import {
  buildBackgroundFilter,
  buildLyricBackdropStyle,
  buildLyricTextShadow,
  buildLyricTextStroke,
  formatLyricLines,
  lineClampStyle,
  normalizeBackgroundEffect,
  normalizeScreenBehavior
} from '@shared/screenEffects'

interface AudienceCanvasProps {
  liveState: LivePresentationState
  profile: OutputProfile
  staticMedia?: boolean
}

interface FittedLyricParagraphProps {
  text: string
  className: string
  color: string
  baseFontSize: number
  customStyle?: TextStyle
  secondary: boolean
  maxLines: number
  lineOverflowMode: LineOverflowMode
  balanceLines: boolean
  boxWidthKey: string
  strokeStyle: React.CSSProperties
  textShadow: string
}

const FittedLyricParagraph: React.FC<FittedLyricParagraphProps> = ({
  text,
  className,
  color,
  baseFontSize,
  customStyle,
  secondary,
  maxLines,
  lineOverflowMode,
  balanceLines,
  boxWidthKey,
  strokeStyle,
  textShadow
}) => {
  const ref = useRef<HTMLParagraphElement>(null)
  const computedTextStyle = textStyle(customStyle, secondary, baseFontSize)
  const clamp = maxLines > 0 && lineOverflowMode === 'clip' ? lineClampStyle(maxLines) : undefined

  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    const targetSize = parseFloat(String(computedTextStyle.fontSize || baseFontSize))
    if (maxLines <= 0 || lineOverflowMode !== 'fit' || !text.trim() || !Number.isFinite(targetSize)) {
      el.style.fontSize = `${targetSize}px`
      return
    }

    const fitsAt = (px: number): boolean => {
      el.style.fontSize = `${px}px`
      const cs = getComputedStyle(el)
      const lh = parseFloat(cs.lineHeight) || px * (secondary ? 1.28 : 1.24)
      const heightOk = el.scrollHeight <= lh * (maxLines + 0.35)
      const widthOk = maxLines > 1 || el.scrollWidth <= el.clientWidth + 1
      return heightOk && widthOk
    }

    if (fitsAt(targetSize)) return

    let low = Math.max(14, Math.round(targetSize * 0.22))
    let high = targetSize
    let best = low
    for (let i = 0; i < 9; i++) {
      const mid = (low + high) / 2
      if (fitsAt(mid)) {
        best = mid
        low = mid
      } else {
        high = mid
      }
    }
    el.style.fontSize = `${Math.floor(best * 10) / 10}px`
  }, [text, computedTextStyle.fontSize, baseFontSize, secondary, maxLines, lineOverflowMode, balanceLines, boxWidthKey])

  return (
    <p
      ref={ref}
      className={className}
      style={{
        color,
        ...computedTextStyle,
        ...clamp,
        ...strokeStyle,
        textShadow,
        textWrap: balanceLines ? 'balance' : undefined
      }}
    >
      {text}
    </p>
  )
}

function MediaLayer({ asset, staticMedia = false }: { asset: MediaAsset | null; staticMedia?: boolean }): React.ReactElement | null {
  if (!asset) return null

  if (asset.mediaType === 'atmosphere') {
    return (
      <div
        className="absolute inset-0"
        style={{ background: asset.url }}
      />
    )
  }

  if (asset.mediaType === 'video') {
    return (
      <video
        key={asset.url}
        src={asset.url}
        autoPlay={!staticMedia}
        preload={staticMedia ? 'none' : 'auto'}
        loop
        muted
        playsInline
        className="absolute inset-0 w-full h-full"
        style={{ objectFit: asset.fitMode }}
      />
    )
  }

  return (
    <img
      key={asset.url}
      src={asset.url}
      alt={asset.title}
      decoding="async"
      className="absolute inset-0 w-full h-full"
      style={{ objectFit: asset.fitMode }}
    />
  )
}

function slideSignature(slide: SlideCue | null): string {
  if (!slide) return ''
  return `${slide.id}:${slide.globalIndex}:${slide.primaryText}:${slide.secondaryText}`
}

function assetSignature(asset: MediaAsset | null): string {
  if (!asset) return ''
  return `${asset.id}:${asset.mediaType}:${asset.url}`
}

const AudienceCanvasInner: React.FC<AudienceCanvasProps> = ({ liveState, profile, staticMedia = false }) => {
  const noticeRef = useRef<HTMLDivElement>(null)
  const [noticeBottom, setNoticeBottom] = useState(0)
  const textRef = useRef<HTMLDivElement>(null)
  const [textHeight, setTextHeight] = useState(0)

  const behavior = normalizeScreenBehavior(profile)
  const bgEffect = normalizeBackgroundEffect(profile.backgroundEffect)
  const bgFilter = buildBackgroundFilter(bgEffect)
  const textShadow = buildLyricTextShadow(profile.textEffect)
  const textStroke = buildLyricTextStroke(profile.textEffect)
  const backdropStyle = buildLyricBackdropStyle(profile.textEffect)

  const showBg = !liveState.clearBackground && !liveState.blackout
  const showForegroundGraphic = Boolean(liveState.foregroundMedia) && !liveState.blackout
  const showLyrics =
    Boolean(liveState.currentSlide) &&
    !liveState.clearText &&
    !liveState.foregroundMedia &&
    !liveState.showLogo &&
    !liveState.blackout

  const slide = liveState.currentSlide
  const currentSlideKey = slideSignature(slide)
  const prevSlideRef = useRef<{ key: string; slide: SlideCue | null; visible: boolean }>({
    key: currentSlideKey,
    slide,
    visible: showLyrics
  })
  const [outgoingSlide, setOutgoingSlide] = useState<{ key: string; slide: SlideCue } | null>(null)
  const [slideTransitionToken, setSlideTransitionToken] = useState(0)

  useEffect(() => {
    const prev = prevSlideRef.current
    const changed = prev.key !== currentSlideKey
    prevSlideRef.current = { key: currentSlideKey, slide, visible: showLyrics }
    if (staticMedia || !changed) return
    const dur = behavior.transitionStyle === 'cut' ? 0 : behavior.transitionDurationMs
    if (dur <= 0) {
      setOutgoingSlide(null)
      return
    }
    if (showLyrics && slide) {
      setSlideTransitionToken((n) => n + 1)
    }
    if (prev.visible && prev.slide) {
      setOutgoingSlide({ key: `${prev.key}-${Date.now()}`, slide: prev.slide })
      const outMs = Math.max(60, Math.round(dur * 0.48))
      const timer = setTimeout(() => setOutgoingSlide(null), outMs + 20)
      return () => clearTimeout(timer)
    }
    setOutgoingSlide(null)
    return undefined
  }, [currentSlideKey, showLyrics, staticMedia, behavior.transitionStyle, behavior.transitionDurationMs, slide])

  const currentBg = liveState.activeBackground
  const currentBgKey = assetSignature(currentBg)
  const prevBgRef = useRef<{ key: string; asset: MediaAsset | null }>({ key: currentBgKey, asset: currentBg })
  const [outgoingBg, setOutgoingBg] = useState<{ key: string; asset: MediaAsset } | null>(null)
  const [bgFadeTick, setBgFadeTick] = useState(0)

  useEffect(() => {
    const prev = prevBgRef.current
    const changed = prev.key !== currentBgKey
    prevBgRef.current = { key: currentBgKey, asset: currentBg }
    if (staticMedia || !changed || behavior.bgTransitionDurationMs <= 0) {
      setOutgoingBg(null)
      return
    }
    setBgFadeTick((n) => n + 1)
    if (prev.asset) {
      setOutgoingBg({ key: `${prev.key}-${Date.now()}`, asset: prev.asset })
      const timer = setTimeout(() => setOutgoingBg(null), behavior.bgTransitionDurationMs + 30)
      return () => clearTimeout(timer)
    }
    setOutgoingBg(null)
    return undefined
  }, [currentBgKey, staticMedia, behavior.bgTransitionDurationMs, currentBg])

  useLayoutEffect(() => {
    if (profile.verticalAlign !== 'custom') return
    const text = textRef.current
    if (!text) return
    const measure = (): void => setTextHeight(text.scrollHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(text)
    return () => observer.disconnect()
  }, [liveState.currentSlide, profile])

  useLayoutEffect(() => {
    const notice = noticeRef.current
    if (!notice) { setNoticeBottom(0); return }
    const measure = (): void => setNoticeBottom(notice.offsetTop + notice.offsetHeight)
    measure()
    const observer = new ResizeObserver(measure)
    observer.observe(notice)
    return () => observer.disconnect()
  }, [liveState.audienceMessage, liveState.blackout])

  const custom = profile.verticalAlign === 'custom'
  const layout = normalizeTextLayout(profile.customTextLayout)
  const geometry = customTextGeometry(layout, textHeight, noticeBottom)
  const textFadeMs = staticMedia || behavior.transitionStyle === 'cut' ? 0 : behavior.transitionDurationMs
  const bgFadeMs = staticMedia ? 0 : behavior.bgTransitionDurationMs
  const boxWidthKey = `${profile.verticalAlign}:${layout.width}:${profile.primaryTextStyle?.stretch ?? 100}:${profile.secondaryTextStyle?.stretch ?? 100}`

  // Staggered timing: outgoing text clears first while incoming text blooms in smoothly so lines never stick together.
  const outTextMs = Math.max(60, Math.round(textFadeMs * 0.48))
  const inTextDelayMs = outgoingSlide ? Math.round(textFadeMs * 0.32) : 0
  const inTextMs = Math.max(60, textFadeMs - inTextDelayMs)

  const inAnimName =
    behavior.transitionStyle === 'slide-up'
      ? 'nscSlideInUp'
      : behavior.transitionStyle === 'zoom'
        ? 'nscSlideInZoom'
        : 'nscSlideInFade'
  const outAnimName =
    behavior.transitionStyle === 'slide-up'
      ? 'nscSlideOutUp'
      : behavior.transitionStyle === 'zoom'
        ? 'nscSlideOutZoom'
        : 'nscSlideOutFade'

  const renderSlideText = (
    targetSlide: SlideCue,
    includeRef: boolean,
    animStyle?: React.CSSProperties,
    animKey?: string | number
  ): React.ReactElement => {
    const showPrimary = profile.languageMode === 'both' || profile.languageMode === 'primary'
    const showSecondary =
      Boolean(targetSlide.secondaryText?.trim()) &&
      (profile.languageMode === 'both' || profile.languageMode === 'secondary')
    const primaryContent = formatLyricLines(
      targetSlide.primaryText,
      behavior.preserveLineBreaks,
      behavior.maxLines,
      behavior.lineOverflowMode
    )
    const secondaryContent = formatLyricLines(
      targetSlide.secondaryText,
      behavior.preserveLineBreaks,
      behavior.maxLines,
      behavior.lineOverflowMode
    )
    const strokeStyle: React.CSSProperties = textStroke
      ? { WebkitTextStroke: textStroke, paintOrder: 'stroke fill' }
      : {}

    const lines = (
      <>
        {showPrimary && (
          <FittedLyricParagraph
            text={primaryContent}
            className="font-bold tracking-tight whitespace-pre-line leading-[1.24]"
            color={profile.primaryColor}
            baseFontSize={profile.primaryFontSize}
            customStyle={profile.primaryTextStyle}
            secondary={false}
            maxLines={behavior.maxLines}
            lineOverflowMode={behavior.lineOverflowMode}
            balanceLines={behavior.balanceLines}
            boxWidthKey={boxWidthKey}
            strokeStyle={strokeStyle}
            textShadow={textShadow}
          />
        )}

        {showSecondary && (
          <FittedLyricParagraph
            text={secondaryContent}
            className="font-medium italic tracking-wide whitespace-pre-line leading-[1.28]"
            color={profile.secondaryColor}
            baseFontSize={profile.secondaryFontSize}
            customStyle={profile.secondaryTextStyle}
            secondary={true}
            maxLines={behavior.maxLines}
            lineOverflowMode={behavior.lineOverflowMode}
            balanceLines={behavior.balanceLines}
            boxWidthKey={boxWidthKey}
            strokeStyle={strokeStyle}
            textShadow={textShadow}
          />
        )}
      </>
    )

    if (custom) {
      return (
        <div
          key={animKey}
          ref={includeRef ? textRef : undefined}
          className="absolute flex flex-col overflow-hidden"
          style={{
            ...geometry,
            ...(backdropStyle ?? {}),
            ...(animStyle ?? {}),
            textAlign: layout.align,
            gap: layout.languageGap,
            overflowWrap: 'anywhere'
          }}
        >
          {lines}
        </div>
      )
    }

    return (
      <div
        key={animKey}
        ref={includeRef ? textRef : undefined}
        className="w-full text-center space-y-7"
        style={animStyle}
      >
        {backdropStyle ? (
          <div className="mx-auto max-w-full inline-block space-y-7" style={backdropStyle}>
            {lines}
          </div>
        ) : (
          lines
        )}
      </div>
    )
  }

  return (
    <div className="relative w-[1920px] h-[1080px] bg-black overflow-hidden select-none">
      {/* LAYER 1: Seamless Visual Design / Motion Loop Background with Clean Crossfade */}
      <div
        className={`absolute inset-0 ${showBg ? 'opacity-100' : 'opacity-0'}`}
        style={{
          transitionProperty: 'opacity',
          transitionDuration: `${bgFadeMs}ms`,
          filter: bgFilter,
          transform: bgEffect.blur > 0 ? 'scale(1.04)' : undefined
        }}
      >
        {outgoingBg && bgFadeMs > 0 && (
          <div
            key={outgoingBg.key}
            className="absolute inset-0 z-10 pointer-events-none"
            style={{
              animation: `nscSlideOutFade ${bgFadeMs}ms ease-in-out forwards`,
              willChange: 'opacity'
            }}
          >
            <MediaLayer staticMedia={staticMedia} asset={outgoingBg.asset} />
          </div>
        )}
        <div
          key={currentBgKey}
          className="absolute inset-0"
          style={
            bgFadeTick > 0 && bgFadeMs > 0
              ? { animation: `nscSlideInFade ${bgFadeMs}ms ease-in-out both`, willChange: 'opacity' }
              : undefined
          }
        >
          <MediaLayer staticMedia={staticMedia} asset={liveState.activeBackground} />
        </div>
      </div>

      {/* LAYER 2A: Readability Scrim */}
      {showBg && !showForegroundGraphic && (
        <div
          className="absolute inset-0"
          style={{
            backgroundColor: `rgba(0, 0, 0, ${profile.dimOpacity})`,
            transitionProperty: 'opacity, background-color',
            transitionDuration: `${bgFadeMs}ms`
          }}
        />
      )}

      {/* LAYER 2B: Standalone Sermon / Event Design Graphic */}
      <div
        className={`absolute inset-0 bg-black ${
          showForegroundGraphic ? 'opacity-100 z-20' : 'opacity-0 pointer-events-none'
        }`}
        style={{
          transitionProperty: 'opacity',
          transitionDuration: `${Math.min(1000, Math.max(150, bgFadeMs))}ms`
        }}
      >
        <MediaLayer staticMedia={staticMedia} asset={liveState.foregroundMedia} />
      </div>

      {/* LAYER 3 (Outgoing Slide Exit) */}
      {outgoingSlide && !staticMedia && textFadeMs > 0 && (
        <div
          key={outgoingSlide.key}
          style={custom ? undefined : { paddingTop: profile.verticalAlign === 'top' ? Math.max(96, noticeBottom ? noticeBottom + 32 : 96) : undefined }}
          className={`absolute inset-0 z-10 flex flex-col pointer-events-none ${custom ? '' : 'px-28'} ${
            profile.verticalAlign === 'top'
              ? 'justify-start'
              : profile.verticalAlign === 'bottom' ? 'justify-end pb-24' : 'justify-center'
          }`}
        >
          {renderSlideText(outgoingSlide.slide, false, {
            animation: `${outAnimName} ${outTextMs}ms ease-in forwards`,
            willChange: 'opacity, transform'
          })}
        </div>
      )}

      {/* LAYER 3: Dual-Language Worship / Scripture Lyrics Compositor */}
      <div
        data-text-position={profile.verticalAlign}
        style={{
          ...(custom ? undefined : { paddingTop: profile.verticalAlign === 'top' ? Math.max(96, noticeBottom ? noticeBottom + 32 : 96) : undefined }),
          transitionProperty: 'opacity',
          transitionDuration: `${textFadeMs}ms`
        }}
        className={`absolute inset-0 z-10 flex flex-col ${custom ? '' : 'px-28'} ${
          profile.verticalAlign === 'top'
            ? 'justify-start'
            : profile.verticalAlign === 'bottom' ? 'justify-end pb-24' : 'justify-center'
        } ${showLyrics ? 'opacity-100' : 'opacity-0'}`}
      >
        {slide &&
          renderSlideText(
            slide,
            true,
            slideTransitionToken > 0 && textFadeMs > 0 && !staticMedia
              ? {
                  animation: `${inAnimName} ${inTextMs}ms ease-out ${inTextDelayMs}ms both`,
                  willChange: 'opacity, transform'
                }
              : undefined,
            slideTransitionToken
          )}
      </div>

      {/* LAYER 3.5: ProPresenter Audience Message / Childcare Ticker Banner (Top Ribbon) */}
      {liveState.audienceMessage.trim() !== '' && !liveState.blackout && (
        <div ref={noticeRef} className="absolute top-8 inset-x-20 z-30 flex justify-center">
          <div className="max-w-full px-10 py-4 rounded-2xl bg-black/80 border-2 border-amber-400/70 backdrop-blur-md shadow-2xl">
            <p className="text-4xl font-bold text-amber-200 tracking-wide text-center whitespace-pre-line break-words">
              {liveState.audienceMessage}
            </p>
          </div>
        </div>
      )}

      {/* LAYER 4A: Church Welcome / Logo Override */}
      <div
        className={`absolute inset-0 z-30 bg-black flex items-center justify-center transition-opacity duration-300 ${
          liveState.showLogo && !liveState.blackout
            ? 'opacity-100'
            : 'opacity-0 pointer-events-none'
        }`}
      >
        {liveState.logoMedia && liveState.logoMedia.mediaType !== 'atmosphere' ? (
          <MediaLayer staticMedia={staticMedia} asset={liveState.logoMedia} />
        ) : (
          <div
            className="w-full h-full flex flex-col items-center justify-center"
            style={{
              background:
                liveState.logoMedia?.url ||
                'radial-gradient(circle at 50% 50%, #1d4ed8 0%, #090b0f 75%)'
            }}
          >
            <div className="px-14 py-8 rounded-3xl border-2 border-white/20 bg-black/30 backdrop-blur-md text-center">
              <div className="text-7xl font-black tracking-[0.22em] text-white">NSC CHURCH</div>
              <div className="mt-4 text-3xl font-medium tracking-[0.3em] text-amber-300 uppercase">
                Welcome Home • Chào Mừng Hội Thánh
              </div>
            </div>
          </div>
        )}
      </div>

      {/* LAYER 4B: Master Blackout Override */}
      <div
        className={`absolute inset-0 z-40 bg-black transition-opacity duration-300 ${
          liveState.blackout ? 'opacity-100' : 'opacity-0 pointer-events-none'
        }`}
      />
    </div>
  )
}

export const AudienceCanvas = memo(AudienceCanvasInner, (prev, next) => {
  if (prev.staticMedia !== next.staticMedia) return false
  if (prev.profile !== next.profile) return false
  const a = prev.liveState
  const b = next.liveState
  return (
    a.clearText === b.clearText &&
    a.clearBackground === b.clearBackground &&
    a.blackout === b.blackout &&
    a.showLogo === b.showLogo &&
    a.audienceMessage === b.audienceMessage &&
    slideSignature(a.currentSlide) === slideSignature(b.currentSlide) &&
    assetSignature(a.activeBackground) === assetSignature(b.activeBackground) &&
    assetSignature(a.foregroundMedia) === assetSignature(b.foregroundMedia) &&
    assetSignature(a.logoMedia) === assetSignature(b.logoMedia)
  )
})
