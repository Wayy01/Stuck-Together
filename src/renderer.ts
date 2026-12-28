import type { Level, World, GameEvent } from './types'
import { creature, rope, ink, box, paint, oval } from './characters'
import { asset, island, flag, star, spikes, lava } from './terrain'
import { regions } from './regions'

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(v, max))

interface Particle {
  x: number
  y: number
  vx: number
  vy: number
  size: number
  color: string
  age: number
  life: number
}

export class Renderer {
  private background?: HTMLImageElement
  private region = -1
  private c: CanvasRenderingContext2D
  private x = 0
  private y = 0
  private lead = 0
  private snap = true
  private kick = 0
  private land = [0, 0]
  private particles: Particle[] = []
  private flash = 0
  reduced = false
  touch = false

  constructor(private canvas: HTMLCanvasElement) {
    this.c = canvas.getContext('2d', { alpha: false })!
    this.resize()
    window.addEventListener('resize', () => this.resize())
  }
  private resize() {
    const d = Math.min(2, devicePixelRatio || 1)
    this.canvas.width = Math.round(innerWidth * d)
    this.canvas.height = Math.round(innerHeight * d)
    this.snap = true
  }
  reset() {
    this.snap = true
    this.kick = 0
    this.lead = 0
    this.flash = 0
    this.particles = []
    this.land = [0, 0]
  }
  event(e: GameEvent) {
    if (e.type === 'death') {
      this.snap = true
      this.flash = 1
      this.particles = []
    }
    if (this.reduced) return
    const big = ['win', 'launch', 'bounce', 'checkpoint', 'star'].includes(e.type)
    if (e.type === 'land') this.land[e.player ?? 0] = 1
    if (e.type === 'launch' || e.type === 'bounce') this.kick = 0.17
    const colors = big ? ['#ffde16', '#fff6b9', '#fff', '#ffa327'] : ['#fff9e7', '#fff']
    if (e.type === 'win') colors.push('#ff5778', '#6894ed')
    const count = e.type === 'win' ? 80 : big ? 18 : 6
    for (let i = 0; i < count; i++) {
      const force = big ? 280 : 110
      this.particles.push({
        x: e.x,
        y: e.y - (e.type === 'checkpoint' ? 65 : 0),
        vx: (Math.random() - 0.5) * force * 1.7,
        vy: (Math.random() - 0.96) * force,
        size: Math.random() * 5 + 3,
        color: colors[i % colors.length],
        age: 0,
        life: Math.random() * 0.22 + (big ? 0.38 : 0.18),
      })
    }
  }
  draw(level: Level, w: World, dt: number) {
    const c = this.c,
      t = w.time
    const [a, b] = w.players
    const ratio = this.canvas.width / this.canvas.height
    // Keep both ends of the 350-unit tether and the next ledge in view on phones.
    const width = clamp(720 * ratio, ratio < 0.8 ? 730 : 880, 1640)
    const height = Math.max(665, width / ratio)
    const scale = this.canvas.height / height
    const visible = height * ratio
    const cx = (a.x + b.x) / 2,
      cy = (a.y + b.y) / 2
    const ease = 1 - Math.exp(-dt * 8)
    this.lead += (clamp((a.vx + b.vx) * 0.16, -100, 100) - this.lead) * ease
    const tx = clamp(
      cx - visible / 2 + this.lead,
      Math.min(0, (level.width - visible) / 2),
      Math.max(0, level.width - visible),
    )
    const ty = cy - height * (ratio < 0.8 ? 0.5 : this.touch ? 0.53 : 0.59)
    this.x = this.snap ? tx : this.x + (tx - this.x) * ease
    this.y = this.snap ? ty : this.y + (ty - this.y) * (1 - Math.exp(-dt * 5))
    this.y = clamp(this.y, Math.max(a.y, b.y) + 100 - height, Math.min(a.y, b.y) - 120)
    this.snap = false
    this.kick = Math.max(0, this.kick - dt)
    this.flash = Math.max(0, this.flash - dt * 3.3)
    c.setTransform(scale, 0, 0, scale, 0, 0)
    c.lineJoin = 'round'
    c.lineCap = 'round'
    c.textAlign = 'center'
    const { art, terrain } = regions[level.region]
    if (!this.background || this.region !== level.region) {
      this.region = level.region
      this.background = asset(art)
    }
    const sky = this.background
    if (sky.naturalWidth) {
      const sw = Math.max(visible, (height * sky.width) / sky.height) * 1.12
      const sh = (sw * sky.height) / sky.width
      const u = clamp(cx / level.width, 0, 1),
        v = clamp(cy / level.height, 0, 1)
      c.drawImage(sky, (visible - sw) * (0.32 + 0.36 * u), (height - sh) * (0.4 + 0.35 * v), sw, sh)
    } else {
      c.fillStyle = '#72dcf7'
      c.fillRect(0, 0, visible, height)
    }
    if (!this.reduced) {
      for (let i = 0; i < 44; i++) {
        const x = (((i * 173.75 + t * ((i % 4) + 1) * 7 - this.x * 0.24) % visible) + visible) % visible
        const y = (((i * 81.2 + t * (terrain === 2 ? -31 : 14) - this.y * 0.3) % height) + height) % height
        const color = ['#fffee4ac', '#ffffffb0', '#ffcc6bab'][terrain]
        oval(c, x, y, 1 + (i % 3), 1.3, color, 0, t + i)
      }
    }
    c.save()
    c.translate(-this.x, -this.y + this.kick * 30 * Math.sin(t * 65))
    const onScreen = (x: number, y: number, d = 240) =>
      x > this.x - d && x < this.x + visible + d && y > this.y - d && y < this.y + height + d
    for (let i = 0; i < w.platforms.length; i++) {
      const p = w.platforms[i]
      if (onScreen(p.x + p.w / 2, p.y, Math.max(p.w / 2 + 30, 200)))
        island(c, level.platforms[i], p, terrain, t)
    }
    for (const h of level.hazards) {
      if (!onScreen(h.x + h.w / 2, h.y + h.h / 2, Math.max(h.w, h.h) / 2 + 60)) continue
      if (h.kind === 'spikes') spikes(c, h)
      else lava(c, h.x, h.y, h.w, h.h, t)
    }
    level.checkpoints.forEach((p, i) => {
      if (onScreen(p.x, p.y)) flag(c, p, t, false, i <= w.checkpoint)
    })
    if (onScreen(level.goal.x, level.goal.y)) flag(c, level.goal, t, true, false)
    level.stars.forEach((p, i) => {
      if (!w.stars[i] && onScreen(p.x, p.y, 50)) star(c, p, t)
    })
    for (const arrow of level.arrows ?? []) {
      if (!onScreen(arrow.x, arrow.y, 28)) continue
      c.save()
      c.translate(arrow.x, arrow.y)
      c.rotate(arrow.direction === 'up' ? -Math.PI / 2 : arrow.direction === 'left' ? Math.PI : 0)
      c.beginPath()
      c.moveTo(-13, 0)
      c.lineTo(12, 0)
      c.moveTo(1, -11)
      c.lineTo(12, 0)
      c.lineTo(1, 11)
      paint(c, '', 12)
      paint(c, '', 6, '#ffde37')
      c.restore()
    }
    for (const { x, y, text } of level.tips) {
      if (!onScreen(x, y)) continue
      const lines = text.split('\n')
      c.font = '600 22px Fredoka'
      const tw = Math.max(...lines.map((l) => c.measureText(l).width)) + 38
      const th = lines.length * 26 + 20
      const tx = clamp(x, tw / 2 + 10, level.width - tw / 2 - 10)
      const dist = Math.abs(cx - x)
      c.globalAlpha = clamp((565 - dist) / 135, 0, 1)
      if (w.players.some((p) => Math.abs(p.x - tx) < tw / 2 + 32 && p.y > y - th - 38 && p.y < y + 60))
        c.globalAlpha *= 0.22
      box(c, tx - tw / 2, y - th, tw, th, 20, '#fffdf1ed', 2.8)
      c.fillStyle = ink
      lines.forEach((line, j) => c.fillText(line, tx, y - th + 30 + 26 * j))
      c.globalAlpha = 1
    }
    rope(c, a, b, t)
    for (let i = 0; i < 2; i++) {
      this.land[i] = Math.max(0, this.land[i] - dt * 7)
      creature(c, w.players[i], i, t, this.land[i], w.time < 5 || this.flash > 0 || Math.abs(a.x - b.x) > 195)
    }
    if (level.lava) lava(c, this.x - 12, w.lavaY, visible + 24, this.y + height - w.lavaY + 18, t)
    for (const p of this.particles) {
      p.age += dt
      p.x += dt * p.vx
      p.y += dt * p.vy
      p.vy += dt * 410
      const size = p.size * Math.max(0, 1 - p.age / p.life)
      oval(c, p.x, p.y, size, size * 0.78, p.color, 0, p.age * 12)
    }
    this.particles = this.particles.filter((p) => p.age < p.life)
    c.restore()
    if (this.flash > 0 && !this.reduced) {
      c.fillStyle = 'rgba(255,246,230,' + this.flash * 0.72 + ')'
      c.fillRect(0, 0, visible, height)
    }
  }
}
