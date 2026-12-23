import React, { useEffect, useRef, useState } from 'react'
import Taro from '@tarojs/taro'
import { Image, Text, Video, View } from '@tarojs/components'
import type { A2uiA11y } from '../types.js'
import { useA2uiMessages } from '../runtime/context.js'
import { a11yProps, classNames } from '../runtime/props.js'

// ---------------------------------------------------------------------------
// Image
// ---------------------------------------------------------------------------
export interface A2uiImageProps {
  url?: string
  description?: string
  fit?: string
  variant?: string
  componentId?: string
  a11y?: A2uiA11y
  className?: string
}

const IMAGE_MODE: Record<string, 'aspectFit' | 'aspectFill' | 'scaleToFill'> = {
  contain: 'aspectFit',
  cover: 'aspectFill',
  fill: 'scaleToFill',
  none: 'aspectFit',
  scaleDown: 'aspectFit'
}

export function A2uiImage({
  url = '',
  description = '',
  fit = 'cover',
  variant = 'mediumFeature',
  a11y,
  className
}: A2uiImageProps) {
  const messages = useA2uiMessages()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setFailed(false)
  }, [url])

  const mode = IMAGE_MODE[fit] || 'aspectFill'
  const showImage = Boolean(url) && !failed
  const accessibleLabel = (a11y && a11y.label) || description || messages.imageAria
  const shapeClass = variant === 'avatar' ? 'is-avatar' : variant === 'icon' ? 'is-icon' : ''

  return (
    <View className={classNames('a2ui-image-wrap', `a2ui-image--${variant}`, shapeClass, className)}>
      {showImage ? (
        <Image
          className='a2ui-image'
          src={url}
          mode={mode}
          {...a11yProps(a11y, { label: accessibleLabel })}
          onError={() => setFailed(true)}
        />
      ) : (
        <View className='a2ui-image-fallback' {...a11yProps(a11y, { label: accessibleLabel })}>
          <View className='a2ui-image-fallback-mountain' />
          <Text className='a2ui-image-fallback-text'>{failed ? messages.imageLoadFailed : messages.imageNoSource}</Text>
        </View>
      )}
    </View>
  )
}

// ---------------------------------------------------------------------------
// Video
// ---------------------------------------------------------------------------
export interface A2uiVideoProps {
  url?: string
  posterUrl?: string
  componentId?: string
  a11y?: A2uiA11y
  className?: string
}

export function A2uiVideo({ url = '', posterUrl = '', a11y, className }: A2uiVideoProps) {
  const messages = useA2uiMessages()
  const [failed, setFailed] = useState(false)
  useEffect(() => {
    setFailed(false)
  }, [url])
  const showVideo = Boolean(url) && !failed
  const ariaLabel = (a11y && a11y.label) || messages.videoAria

  return (
    <View className={classNames('a2ui-video-wrap', className)}>
      {showVideo ? (
        <Video
          className='a2ui-video'
          src={url}
          poster={posterUrl}
          controls
          {...({ preload: 'none' } as any)}
          showCenterPlayBtn
          enableProgressGesture
          objectFit='cover'
          {...a11yProps(a11y, { label: ariaLabel })}
          onError={() => setFailed(true)}
        />
      ) : (
        <View className='a2ui-video-fallback'>
          <Text className='a2ui-video-fallback-icon'>▶</Text>
          <Text className='a2ui-video-fallback-text'>{failed ? messages.videoLoadFailed : messages.videoNoSource}</Text>
        </View>
      )}
    </View>
  )
}

// ---------------------------------------------------------------------------
// AudioPlayer
// ---------------------------------------------------------------------------
export interface A2uiAudioPlayerProps {
  url?: string
  description?: string
  componentId?: string
  a11y?: A2uiA11y
  className?: string
}

function formatTime(seconds: number): string {
  const total = Math.max(0, Math.floor(Number(seconds) || 0))
  const minute = Math.floor(total / 60)
  const second = String(total % 60).padStart(2, '0')
  return `${minute}:${second}`
}

export function A2uiAudioPlayer({ url = '', description = '', a11y, className }: A2uiAudioPlayerProps) {
  const messages = useA2uiMessages()
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(false)
  const [duration, setDuration] = useState(0)
  const [currentTime, setCurrentTime] = useState(0)
  const audioRef = useRef<any>(null)

  const hasUrl = Boolean(url)
  const ariaLabel = (a11y && a11y.label) || description || messages.audioAria
  const progress = !duration || duration <= 0 ? 0 : Math.min(100, Math.max(0, (currentTime / duration) * 100))
  const timeLabel = failed
    ? messages.audioLoadFailed
    : !hasUrl
      ? messages.audioNoSource
      : !playing && !currentTime
        ? messages.audioTapToPlay
        : `${formatTime(currentTime)} / ${formatTime(duration)}`

  function destroyAudio() {
    const audio = audioRef.current
    if (!audio) return
    try {
      audio.stop()
      audio.destroy()
    } catch (error) {
      // 忽略平台音频上下文的销毁异常
    }
    audioRef.current = null
    setPlaying(false)
    setCurrentTime(0)
    setDuration(0)
  }

  function ensureAudio(): any {
    if (audioRef.current) return audioRef.current
    const api: any = Taro as any
    if (!api || typeof api.createInnerAudioContext !== 'function') return null
    const audio = api.createInnerAudioContext()
    audioRef.current = audio
    audio.src = url
    audio.onPlay(() => {
      setPlaying(true)
      setFailed(false)
    })
    audio.onPause(() => setPlaying(false))
    audio.onStop(() => setPlaying(false))
    audio.onEnded(() => {
      setPlaying(false)
      setCurrentTime(0)
    })
    audio.onError(() => {
      setFailed(true)
      setPlaying(false)
    })
    audio.onTimeUpdate(() => {
      setCurrentTime(Number(audio.currentTime) || 0)
      const nextDuration = Number(audio.duration) || 0
      if (nextDuration > 0) setDuration(nextDuration)
    })
    return audio
  }

  useEffect(() => {
    return () => {
      const audio = audioRef.current
      if (!audio) return
      try {
        audio.stop()
        audio.destroy()
      } catch (error) {
        // 忽略平台音频上下文的销毁异常
      }
      audioRef.current = null
    }
  }, [])

  useEffect(() => {
    destroyAudio()
    setFailed(false)
  }, [url])

  function toggle() {
    if (!hasUrl) return
    const context = ensureAudio()
    if (!context) {
      setFailed(true)
      return
    }
    if (playing) context.pause()
    else context.play()
  }

  return (
    <View className={classNames('a2ui-audio', failed ? 'has-error' : '', className)}>
      <View
        className={classNames('a2ui-audio-play', playing ? 'is-playing' : '')}
        onClick={toggle}
        {...a11yProps(null, { role: 'button', label: playing ? messages.audioPause : messages.audioPlay })}
      >
        <Text className='a2ui-audio-play-icon'>{playing ? '❚❚' : '▶'}</Text>
      </View>
      <View className='a2ui-audio-main'>
        <Text className='a2ui-audio-title'>{description || messages.audioContent}</Text>
        <View className='a2ui-audio-progress-track'>
          <View className='a2ui-audio-progress-value' style={{ width: `${progress}%` }} />
        </View>
        <Text className='a2ui-audio-time'>{timeLabel}</Text>
      </View>
    </View>
  )
}
