import type { Platform, PlatformState, Point, Rect } from './types'
import { box, paint, oval, ink } from './characters'

type Ctx = CanvasRenderingContext2D
const TAU = Math.PI * 2
export function asset(name: string) {
  const image = new Image()
  image.src = '/' + name + '.webp'
  return image
}
const islands = asset('islands')
const topY = [87, 375, 674]

export function island(c: Ctx, source: Platform, s: PlatformState, region: number, t: number) {
  const { motion, kind } = source
  const { w, h } = s
  c.save()
  if (motion) {
    const { dx, dy } = motion
    const x = source.x + w / 2,
      y = source.y + 18
    c.beginPath()
    c.moveTo(x - dx, y - dy)
    c.lineTo(x + dx, y + dy)
    c.setLineDash([3, 11])
    paint(c, '', 4, '#28315c99')
    c.setLineDash([])
    for (const dir of [-1, 1]) oval(c, x + dir * dx, y + dir * dy, 5, 5, 'white', 2)
  }
  if (!s.active) {
    c.setLineDash([5, 10])
    box(c, s.x, s.y, w, 15, 8, '#ffffff50', 2)
    c.restore()
    return
  }
  c.translate(s.x + Math.sin(t * 88) * (s.crumble ?? 0) * 4, s.y)
  if (kind === 'bounce') {
    box(c, 5, 24, w - 10, 14, 7, '#69499b', 3)
    for (let i = 18; i < w - 10; i += 30) {
      c.beginPath()
      c.moveTo(i, 10)
      c.lineTo(i + 12, 16)
      c.lineTo(i, 22)
      c.lineTo(i + 12, 28)
      paint(c, '', 7)
      paint(c, '', 3, '#ffd722')
    }
    box(c, 0, -2, w, 17, 8, '#ed4675', 3)
    box(c, 5, 0, w - 10, 5, 3, '#ffaba9')
    for (let i = w / 2 - 26; i <= w / 2 + 26; i += 26) {
      c.beginPath()
      c.moveTo(i - 6, 10)
      c.lineTo(i, 5)
      c.lineTo(i + 6, 10)
      paint(c, '', 3, '#fff')
    }
  } else if (motion) {
    box(c, 3, 6, w - 6, 28, 13, '#a45b33', 3)
    box(c, 0, 0, w, 21, 8, '#efab4d', 3)
    box(c, 5, 2, w - 10, 5, 3, '#ffe381')
    for (let x = 15; x < w; x += 28) oval(c, x, 12, 3, 3, '#ab592e', 1.5)
    for (const x of [24, w - 24]) {
      box(c, x - 5, 0, 10, 34, 3, '#7a9bc1', 2)
      oval(c, x, 21, 2.5, 2.5, '#d5eeff', 1.1)
    }
  } else {
    const height = Math.min(h, w * 0.33, 142)
    if (islands.naturalWidth) {
      // Preserve the ends of the painted ledge when stretching its middle.
      const edge = Math.min(w * 0.26, height * 0.69)
      const start = topY[region] - 45
      const above = height * 0.24
      const slice = (sx: number, sw: number, x: number, dw: number) =>
        c.drawImage(islands, sx, start, sw, 237, x, -above, dw, height + above)
      slice(8, 227, -4, edge + 4)
      slice(235, 1304, edge - 0.5, w - 2 * edge + 1)
      slice(1539, 227, w - edge, edge + 4)
    } else box(c, 0, 0, w, 45, 15, '#95cb47', 2)
    if (kind === 'ice') {
      box(c, 0, -1, w, 21, 9, '#76e8ff', 2)
      box(c, 5, 1, w - 10, 5, 3, '#efffff')
      for (let i = 16; i < w - 12; i += 50) {
        c.beginPath()
        c.moveTo(i, 16)
        c.lineTo(i + 9, 6)
        c.moveTo(i + 9, 16)
        c.lineTo(i + 16, 8)
        paint(c, '', 3, '#ffffffa8')
      }
    }
    if (kind === 'crumble') {
      box(c, 0, -1, w, 21, 7, s.crumble ? '#ff8866' : '#d9a480', 2)
      for (let i = 23; i < w - 12; i += 38) {
        c.beginPath()
        c.moveTo(i, 0)
        c.lineTo(i - 7, 10)
        c.lineTo(i + 4, 14)
        c.lineTo(i - 4, 28)
        paint(c, '', 2.8)
      }
    }
  }
  c.restore()
}

export function star(c: Ctx, p: Point, t: number) {
  c.save()
  c.translate(p.x, p.y + 6 * Math.sin(t * 3 + p.x))
  c.rotate(Math.sin(t * 2.5) * 0.15)
  const grad = c.createRadialGradient(0, 0, 3, 0, 0, 42)
  grad.addColorStop(0, '#ffef8be0')
  grad.addColorStop(1, '#fff88c00')
  c.fillStyle = grad
  c.fillRect(-42, -42, 84, 84)
  for (let i = 0; i < 2; i++) {
    c.beginPath()
    for (let j = 0; j < 10; j++) {
      const a = (j * TAU) / 10,
        r = (j % 2 ? 11 : 21) - i * 4
      c.lineTo(Math.sin(a) * r, -Math.cos(a) * r)
    }
    c.closePath()
    paint(c, i ? '#ffe739' : '#ffac0c', i ? 0 : 3)
  }
  oval(c, -5, -4, 5, 2, '#fffcec', 0, -0.45)
  c.restore()
}

export function flag(c: Ctx, p: Point, t: number, goal: boolean, active: boolean) {
  c.save()
  c.translate(p.x, p.y)
  const h = goal ? 133 : 95
  oval(c, 0, -1, 20, 4, '#21194455')
  box(c, -4, -h, 8, h, 4, '#ffeac3', 2.5)
  oval(c, 0, -h, 7, 7, '#ffca19', 2.5)
  const w = goal ? 72 : 47
  const wave = (x: number) => (Math.sin(t * 4 - x / 13) * 4 * x) / w
  const y = -h + 10
  c.beginPath()
  for (let i = 0; i <= w; i++) c.lineTo(4 + i, y + wave(i))
  for (let i = w; i >= 0; i--) c.lineTo(4 + i, y + (goal ? 48 : 32) + wave(i))
  c.closePath()
  paint(c, goal ? 'white' : active ? '#3cdb8c' : '#f94372', 2.5)
  if (goal) {
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < 6; i++) {
        if ((i + j) % 2 === 0) continue
        const x = i * 12,
          b = y + j * 12 + wave(x),
          d = y + j * 12 + wave(x + 12)
        c.beginPath()
        c.moveTo(x + 4, b)
        c.lineTo(x + 16, d)
        c.lineTo(x + 16, d + 12)
        c.lineTo(x + 4, b + 12)
        paint(c, ink)
      }
  } else if (active) {
    c.beginPath()
    c.moveTo(19, y + 16)
    c.lineTo(26, y + 22)
    c.lineTo(36, y + 10)
    paint(c, '', 4, 'white')
  } else {
    c.fillStyle = 'white'
    c.font = '700 20px Fredoka'
    c.fillText('♥', 27, y + 23)
  }
  c.restore()
}

export function spikes(c: Ctx, h: Rect) {
  const n = Math.round(h.w / 22),
    width = h.w / n
  for (let i = 0; i < n; i++) {
    const x = h.x + i * width
    c.beginPath()
    c.moveTo(x, h.y + h.h)
    c.lineTo(x + width / 2, h.y)
    c.lineTo(x + width, h.y + h.h)
    c.closePath()
    paint(c, '#fd4060', 3)
    c.beginPath()
    c.moveTo(x + 4, h.y + h.h - 2)
    c.lineTo(x + width / 2, h.y + 5)
    c.lineTo(x + width / 2, h.y + h.h - 2)
    paint(c, '#fff5c6')
  }
}

export function lava(c: Ctx, x: number, y: number, w: number, h: number, t: number) {
  if (h < -60) return
  const grad = c.createLinearGradient(0, y - 60, 0, y + 160)
  for (const [p, v] of [
    [0, '#ff540000'],
    [0.27, '#ffbf3688'],
    [0.32, '#ffaa00'],
    [0.6, '#f33816'],
    [1, '#ac0d47'],
  ] as const)
    grad.addColorStop(p, v)
  c.fillStyle = grad
  c.fillRect(x, y - 60, w, h + 61)
  for (let k = 0; k < 2; k++) {
    c.beginPath()
    for (let j = 0; j < w + 8; j += 6)
      c.lineTo(
        x + j,
        y + k * 13 + Math.sin((x + j) / 27 + t * 4 + k) * 4 + Math.sin((x + j) / 10 + t * 5) * 1.8,
      )
    paint(c, '', k ? 5 : 9, k ? '#ffed4888' : '#fff79b')
  }
  for (let i = 0; i < 40; i++) {
    const age = (i * 0.741 + t * 0.63) % 1
    oval(c, x + ((((i * 73 - x) % w) + w) % w), y + 13 - age * 62, 4 * (1 - age), 5 * (1 - age), '#ffd64e')
  }
}
