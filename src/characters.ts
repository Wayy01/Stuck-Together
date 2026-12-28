import type { Player } from './types'
import { SOFT_LENGTH, MAX_LENGTH } from './physics'

type Ctx = CanvasRenderingContext2D
export const ink = '#151947'
export function oval(
  c: Ctx,
  x: number,
  y: number,
  a: number,
  b: number,
  color: string,
  stroke = 0,
  angle = 0,
) {
  c.beginPath()
  c.ellipse(x, y, a, b, angle, 0, Math.PI * 2)
  paint(c, color, stroke)
}
export function paint(c: Ctx, color: string | CanvasGradient, width = 0, line = ink) {
  if (color) {
    c.fillStyle = color
    c.fill()
  }
  if (width) {
    c.strokeStyle = line
    c.lineWidth = width
    c.stroke()
  }
}
export function box(
  c: Ctx,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string | CanvasGradient,
  stroke = 0,
) {
  c.beginPath()
  c.roundRect(x, y, w, h, r)
  paint(c, color, stroke)
}

const shapes = new Map<string, Path2D>()
function shape(c: Ctx, data: string, color: string, width = 0) {
  if (!shapes.has(data)) shapes.set(data, new Path2D(data))
  const path = shapes.get(data)!
  c.fillStyle = color
  c.fill(path)
  if (width) {
    c.lineWidth = width
    c.strokeStyle = ink
    c.stroke(path)
  }
}

// A quadratic centerline with a braided highlight. Only slack cord sags.
export function rope(c: Ctx, a: Player, b: Player, t: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = Math.hypot(dx, dy)
  const stretch = Math.max(0, (len - SOFT_LENGTH) / (MAX_LENGTH - SOFT_LENGTH))
  const pull = Math.max(a.charge, b.charge)
  const slack = Math.max(0, 1 - len / SOFT_LENGTH) * (1 - pull)
  const sag = slack * (54 + 4 * Math.sin(t * 6)) * Math.min(1, Math.abs(dx) / 75)
  const mx = (a.x + b.x) / 2,
    my = (a.y + b.y) / 2 + 9 + sag
  c.save()
  c.beginPath()
  c.moveTo(a.x, a.y + 9)
  c.quadraticCurveTo(mx, my, b.x, b.y + 9)
  const r = 9 - stretch * 2
  paint(c, '', r + 2.5)
  paint(c, '', r, '#a04a20')
  paint(c, '', r - 2, stretch > 0.68 ? '#ff7139' : '#ffb71a')
  c.setLineDash([3, 5])
  paint(c, '', r - 4, pull > 0.8 ? 'white' : '#fff59f')
  c.restore()
}

export function creature(c: Ctx, p: Player, i: number, t: number, squish: number, labels: boolean) {
  const girl = i === 1
  const fur = girl ? '#ff99b6' : '#7eceff'
  const shade = girl ? '#e75e8f' : '#3485de'
  const light = girl ? '#ffd5da' : '#bef2ff'
  const run = p.grounded ? Math.min(1, Math.abs(p.vx) / 280) : 0
  const reach = !p.grounded && p.vy < 0
  const foot = run * Math.sin(t * 24)
  const bounce = Math.abs(foot) * 2
  const tilt = Math.min(0.19, Math.abs(p.vx) / 2250)
  const compress =
    0.025 * Math.sin(t * 4 + i) +
    (p.anchored ? 0.18 : 0) +
    squish * 0.2 -
    Math.min(Math.abs(p.vy) * 0.00012, 0.12)
  c.save()
  c.translate(p.x, p.y)
  if (p.grounded) oval(c, 0, 23, 22, 4, '#1b123f48')
  if (p.anchored) {
    oval(c, 0, 21, 31, 6, '#ffe85a8a')
    oval(c, 0, 21, 26, 3, '#fff9b3')
  }
  c.save()
  c.scale(p.facing, 1)
  c.translate(0, 21 - bounce)
  c.scale(1 + compress, 1 - compress)
  c.translate(0, -21)
  c.rotate(tilt + (reach ? -0.13 : 0))
  // Running feet, rear mitten and fluttering scarf tails
  for (const side of [-1, 1]) {
    oval(c, side * (11 + foot * 5), 16 + side * foot * 3, 7, 6, shade, 2.4, side * -0.45)
  }
  oval(c, -20, reach ? -3 : 6, 6, 8, fur, 2.3, reach ? -0.9 : 0.5)
  if (!girl) {
    c.save()
    c.translate(-15, 8)
    c.rotate(Math.sin(t * 12) * 0.18 + (p.grounded ? 0 : 0.15))
    shape(c, 'M0 1Q-9 -13 -25 -7L-19 -4L-23 2Q-14 -1 -9 4L-17 8Q-7 13 0 5Z', '#ffae05', 2)
    shape(c, 'M0 1Q-10 -11 -22 -7Q-10 -7 -8 1Z', '#ffe737')
    c.restore()
  }
  // Ears and body share a single silhouette.
  shape(
    c,
    'M-21 -6Q-25 -24 -21 -25Q-17 -26 -8 -19Q2 -22 10 -18Q17 -25 21 -24Q24 -22 21 -6Q27 6 18 14Q11 21 0 20Q-19 21 -22 10Q-25 1 -21 -6Z',
    shade,
    2.7,
  )
  shape(
    c,
    'M-20 -5Q-24 -24 -20 -24L-9 -18Q0 -22 10 -17L20 -23Q23 -20 20 -5Q25 2 17 11Q9 17 -7 15Q-25 13 -20 -5Z',
    fur,
  )
  shape(c, 'M-19 -21L-17 -11L-11 -16ZM18 -20L13 -16L18 -11Z', '#ffbeae')
  shape(c, 'M-20 1Q-20 -14 -7 -16Q-17 -10 -20 1', light)
  oval(c, 3, 12, 12.6, 6.4, '#fff0d0')
  if (!girl) {
    shape(
      c,
      'M-20 -14Q-13 -12 -8 -20L-15 -22Q-6 -30 6 -21Q4 -26 -1 -28Q13 -28 11 -15Q7 -18 3 -17Q-7 -9 -20 -14Z',
      '#2476cf',
      1.9,
    )
    shape(c, 'M-14 -14L-4 -21L-10 -22Q0 -25 6 -19Q1 -21 -4 -16Z', fur)
    shape(c, 'M-19 6Q-2 13 19 6L18 11Q3 18 -18 12Z', '#ffbd00', 1.7)
    shape(c, 'M-14 8Q0 12 17 7Q5 14 -14 8Z', '#fff197')
  }
  c.save()
  c.translate(3, -3)
  for (const s of [-1, 1]) {
    const x = s * 8.3
    oval(c, x * 1.47, 4.5, 4, 2.3, girl ? '#ff5877' : '#f991a3')
    if ((t + i * 1.7) % 3.25 < 0.115 || p.anchored) {
      c.beginPath()
      c.moveTo(x - 3, 0)
      c.quadraticCurveTo(x, -4, x + 3, 0)
      paint(c, '', 2.2)
    } else {
      if (girl) {
        c.beginPath()
        c.moveTo(x, -2)
        c.lineTo(x + s * 4.5, -5)
        paint(c, '', 1.5)
      }
      oval(c, x, -1, 3.05, 4.8, ink)
      oval(c, x - 0.65, -3, 1.35, 1.55, 'white')
      oval(c, x + 0.6, 1.2, 1.15, 0.9, '#3e87cc')
    }
  }
  if (!p.grounded || run > 0.5) {
    shape(c, 'M-3 3Q0 4 4 3C4 10 -3 10 -3 3Z', '#9e253d', 1.4)
    oval(c, 0.7, 6.45, 1.9, 1, '#ff888a')
  } else {
    c.beginPath()
    c.moveTo(-3, 3)
    c.quadraticCurveTo(0, 7, 3, 3)
    paint(c, '', 1.8)
  }
  c.restore()
  oval(c, 20, reach ? -3 : 6, 5.7, 7.4, fur, 2, reach ? 0.8 : -0.52)
  oval(c, 21, reach ? -6 : 3, 2.9, 1.5, light)
  if (girl) {
    c.scale(p.facing, 1)
    c.translate(13, -20)
    c.rotate(0.38 + foot * 0.13)
    shape(c, 'M0 0Q-13 -13 -13 -3Q-16 9 -3 4L-6 11L2 8L8 12L6 4Q16 7 13 -5Q11 -12 0 0Z', '#ff335b', 2.2)
    oval(c, 0, 0, 3.8, 4, '#e81a54', 1.6)
    oval(c, -10, -3, 1.4, 2.6, '#ffd2c6')
    oval(c, 9, -4, 2.4, 1.1, '#ffd2c6')
  }
  c.restore()
  if (p.anchored) {
    const full = p.charge >= 0.999
    const txt = full ? 'Release!' : p.charge === 0 ? 'Pull!' : ''
    if (txt) {
      const w = full ? 86 : 57
      box(c, -w / 2, -67, w, 25, 12, '#ffdc30', 2.5)
      c.font = '700 16px Fredoka'
      c.textAlign = 'center'
      c.fillStyle = ink
      c.fillText(txt, 0, -49)
    } else {
      box(c, -28, -55, 56, 14, 7, ink)
      box(c, -25, -52, Math.max(6, p.charge * 50), 8, 4, '#ffda18')
    }
  } else if (labels) {
    c.translate(0, Math.sin(t * 3 + i) * 2)
    c.font = '700 17px Fredoka'
    c.textAlign = 'center'
    c.fillStyle = 'white'
    c.strokeStyle = ink
    c.lineWidth = 4
    c.strokeText('P' + (i + 1), 0, -55)
    c.fillText('P' + (i + 1), 0, -55)
    shape(c, 'M-6 -49L6 -49L0 -42Z', fur, 1.8)
  }
  c.restore()
}
