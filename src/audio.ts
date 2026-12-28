import type { GameEvent } from './types'

export class GameAudio {
  private ctx?: AudioContext
  private music = new Audio('/skydance.mp3')
  private unlocked = false
  muted = false
  soundtrack = true
  sfx = true

  constructor() {
    this.music.loop = true
    this.music.volume = 0.28
    document.addEventListener('visibilitychange', () => this.sync())
    const start = () => {
      this.unlocked = true
      this.sync()
    }
    document.addEventListener('pointerdown', start, { once: true })
    document.addEventListener('keydown', start, { once: true })
  }
  sync() {
    if (document.hidden || this.muted || !this.soundtrack) this.music.pause()
    else if (this.unlocked) void this.music.play().catch(() => {})
  }
  private chirp(
    a: number,
    b: number,
    duration: number,
    level: number,
    wave: OscillatorType = 'sine',
    delay = 0,
  ) {
    if (!this.sfx || this.muted || !this.unlocked || document.hidden || !window.AudioContext) return
    const ctx = (this.ctx ??= new AudioContext())
    if (ctx.state === 'suspended') void ctx.resume().catch(() => {})
    const o = ctx.createOscillator(),
      gain = ctx.createGain(),
      start = ctx.currentTime + delay
    o.type = wave
    o.frequency.setValueAtTime(a, start)
    o.frequency.exponentialRampToValueAtTime(b, start + duration)
    gain.gain.setValueAtTime(0.00001, start)
    gain.gain.linearRampToValueAtTime(level, start + 0.009)
    gain.gain.exponentialRampToValueAtTime(0.00001, start + duration + 0.03)
    o.connect(gain)
    gain.connect(ctx.destination)
    o.start(start)
    o.stop(start + duration + 0.04)
  }
  sound(type: GameEvent['type'] | 'click', player?: number) {
    const pitch = player ? 1.22 : 1
    switch (type) {
      case 'jump':
        this.chirp(290 * pitch, 820 * pitch, 0.18, 0.16)
        break
      case 'bounce':
        this.chirp(170, 1040, 0.33, 0.17, 'triangle')
        break
      case 'click':
        this.chirp(515, 730, 0.09, 0.1)
        break
      case 'pull':
        this.chirp(270, 190, 0.16, 0.073)
        break
      case 'land':
        this.chirp(140, 56, 0.13, 0.11)
        break
      case 'launch':
        this.chirp(115, 1160, 0.4, 0.19, 'triangle')
        break
      case 'crumble':
        this.chirp(150, 44, 0.3, 0.08, 'sawtooth')
        break
      case 'death':
        this.chirp(330, 75, 0.54, 0.13, 'triangle')
        break
      case 'star':
        this.chirp(904, 1215, 0.17, 0.16)
        this.chirp(1400, 1800, 0.3, 0.08, 'sine', 0.1)
        break
      case 'checkpoint':
        this.chirp(430, 865, 0.36, 0.18)
        break
      case 'win':
        this.chirp(390, 1110, 0.48, 0.23, 'triangle')
        this.chirp(1010, 1550, 0.55, 0.14, 'sine', 0.21)
        break
    }
  }
}
