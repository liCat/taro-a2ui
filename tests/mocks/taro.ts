// Vitest 用的 @tarojs/taro 替身：模拟小程序的 rpx 输出与可驱动的音频上下文。

type Handler = (...args: any[]) => void

export class MockAudioContext {
  src = ''
  currentTime = 0
  duration = 0
  handlers: Record<string, Handler> = {}
  destroyed = false
  play() {
    if (this.handlers.play) this.handlers.play()
  }
  pause() {
    if (this.handlers.pause) this.handlers.pause()
  }
  stop() {
    if (this.handlers.stop) this.handlers.stop()
  }
  destroy() {
    this.destroyed = true
    if (this.handlers.stop) this.handlers.stop()
  }
  onPlay(cb: Handler) {
    this.handlers.play = cb
  }
  onPause(cb: Handler) {
    this.handlers.pause = cb
  }
  onStop(cb: Handler) {
    this.handlers.stop = cb
  }
  onEnded(cb: Handler) {
    this.handlers.ended = cb
  }
  onError(cb: Handler) {
    this.handlers.error = cb
  }
  onTimeUpdate(cb: Handler) {
    this.handlers.timeUpdate = cb
  }
}

export const audioInstances: MockAudioContext[] = []

export function pxTransform(size: number): string {
  return `${size}rpx`
}

export function createInnerAudioContext(): MockAudioContext {
  const audio = new MockAudioContext()
  audioInstances.push(audio)
  return audio
}

export function resetAudioInstances(): void {
  audioInstances.length = 0
}

const Taro = { pxTransform, createInnerAudioContext }

export default Taro
