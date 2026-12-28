import type { Course } from './levels'
import { bounceDistance } from './physics.ts'
import type { Region } from './regions'
import type { Hazard, Platform, Point } from './types'

// Distances are relative to the previous takeoff edge. Positive rise means
// uphill, and after a switchback positive gaps advance toward the left.
type Section = (r: Route) => void
class Route {
  platforms: Platform[] = [{ x: 0, y: 0, w: 460, h: 158 }]
  hazards: Hazard[] = []
  stars: Point[] = []
  arrows: NonNullable<Course['arrows']> = []
  flags: number[] = []
  dir = 1
  rank: number
  constructor(region: Region) {
    this.rank = region - 3
  }
  get last() {
    return this.platforms[this.platforms.length - 1]
  }
  edge() {
    return this.dir > 0 ? this.last.x + this.last.w : this.last.x
  }
  add(gap: number, rise: number, w: number, h: number, props: Pick<Platform, 'kind' | 'motion'> = {}) {
    const x = this.edge() + this.dir * gap - (this.dir < 0 ? w : 0)
    const platform = { x, y: this.last.y - rise, w, h, ...props }
    this.platforms.push(platform)
    return platform
  }
  // Raise the horizontal demand gradually, leaving takeoff room for the
  // second character on uphill jumps.
  gap(rise: number) {
    return 134 + this.rank * 2 - Math.round(rise * 0.36)
  }
  land(rise: number, gap = this.gap(rise)) {
    this.add(gap, rise, 360 - this.rank * 4, 122)
  }
  stone(rise: number, fragile: boolean) {
    this.add(this.gap(rise), rise, 207 - this.rank * 3, fragile ? 56 : 79, {
      kind: fragile ? 'crumble' : 'normal',
    })
  }
}

// A run of small islands, with a solid landing at its end.
function run(fragile: boolean, rises: number[]): Section {
  return (r) => {
    for (const rise of rises.slice(0, -1)) r.stone(rise, fragile)
    r.land(rises[rises.length - 1])
  }
}
export const steps = (...rises: number[]) => run(false, rises)
export const cracks = (...rises: number[]) => run(true, rises)

export function ice(...rises: number[]): Section {
  return (r) => {
    for (const rise of rises.slice(0, -1)) {
      r.add(r.gap(rise), rise, 322 - 6 * r.rank, 78, { kind: 'ice' })
    }
    r.land(rises[rises.length - 1])
  }
}

export function spikes(width: number, rise = 0): Section {
  return (r) => {
    const p = r.add(r.gap(rise), rise, width + 512, 110)
    r.hazards.push({ x: p.x + 256, y: p.y - 31, w: width, h: 31, kind: 'spikes' })
    r.land(-rise)
  }
}

export function spring(height: number, approach = 0): Section {
  return (r) => {
    r.add(r.gap(approach), approach, 165, 48, { kind: 'bounce' })
    r.land(height, 59 + r.rank)
  }
}

// Run from brittle stone onto a spring, then land on a second crumbling
// island. Neither side gives the partners time to wait for each other.
export function relay(height: number): Section {
  return (r) => {
    r.stone(50, true)
    r.add(r.gap(0), 0, 165, 48, { kind: 'bounce' })
    r.add(56, height, 220, 56, { kind: 'crumble' })
    r.land(58)
  }
}

export function launch(height: number): Section {
  return (r) => {
    r.arrows.push({ x: r.edge() - r.dir * 37, y: r.last.y - 89, direction: 'up' })
    r.land(height, 76 + 3 * r.rank)
  }
}

// Wide, uphill gaps need a horizontal launch. Keep the far ledge high
// enough that Pull always reels the partner up onto it.
export function vault(gap: number, rise: number): Section {
  return (r) => {
    r.arrows.push({ x: r.edge() + r.dir * 50, y: r.last.y - 86, direction: r.dir > 0 ? 'right' : 'left' })
    r.land(rise, gap)
  }
}

export function apex(r: Route) {
  r.stars.push({ x: r.edge() + r.dir * 157, y: r.last.y - 251 })
}

// Raise the path vertically, centered over the takeoff platform. A flat
// shelf above a one-way ledge is also a safe place to change direction.
export function turn(r: Route) {
  const p = r.last
  const y = p.y - 117
  r.arrows.push({ x: r.edge() - r.dir * 23, y: p.y - 72, direction: 'up' })
  r.dir *= -1
  r.platforms.push({ x: p.x + 26, y, w: p.w - 52, h: 42 })
  r.arrows.push({ x: r.edge() + r.dir * 38, y: y - 76, direction: r.dir > 0 ? 'right' : 'left' })
}

export function ride(dx: number, dy: number, rise: number, phase = 0): Section {
  return (r) => {
    // Positive travel always moves toward the exit and up. A diagonal
    // gondola has to be caught low, then ridden to its high end.
    const gap = dx + 99 + r.rank
    const motion = { dx: dx * r.dir, dy: -dy, period: 4.85 - 0.15 * r.rank, phase }
    r.add(gap, rise, 245 - 3 * r.rank, 44, { motion })
    r.land(rise, gap)
  }
}

// The next pad sits just before the descending part of the bounce.
// Vary the spacing with height so holding forward keeps the chain going.
export function cascade(...rises: number[]): Section {
  return (r) => {
    r.add(r.gap(0), 0, 165, 48, { kind: 'bounce' })
    for (const rise of rises.slice(0, -1)) {
      r.add(Math.round(bounceDistance(rise)) - 165, rise, 165, 48, { kind: 'bounce' })
    }
    r.land(rises[rises.length - 1], 55)
  }
}

// Two opposing shuttles meet in the middle. The second arrives just
// after the first to give the pair time to jump between them.
export function transfer(distance: number, climb = 0): Section {
  return (r) => {
    const gap = 94 + r.rank
    const period = 5.2 - r.rank * 0.14
    for (const side of [1, -1]) {
      const motion = {
        dx: distance * r.dir * side,
        dy: -climb * side,
        period,
        phase: side === 1 ? 0 : -0.64,
      }
      r.add(
        gap + (side === 1 ? distance : 2 * distance),
        side === 1 ? climb : 2 * climb,
        242 - r.rank * 2,
        44,
        { motion },
      )
    }
    r.land(climb, gap + distance)
  }
}

export function flag(r: Route) {
  r.flags.push(r.platforms.length - 1)
}

export function swing(r: Route) {
  r.stars.push({ x: r.edge() - r.dir * 80, y: r.last.y + 219 })
}
export function arc(r: Route) {
  r.stars.push({ x: r.edge() + r.dir * 90, y: r.last.y - 169 })
}
export function high(r: Route) {
  r.stars.push({ x: r.last.x + r.last.w / 2, y: r.last.y - 166 })
}

export function route(
  region: Region,
  name: string,
  hint: string,
  sections: Section[],
  speed?: number,
): Course {
  const r = new Route(region)
  for (const section of sections) section(r)
  const { platforms, hazards, flags, stars, arrows } = r
  if (stars.length !== 3) throw new Error(`${name} needs three stars`)
  // Give the exit room for two players and the flag, in either direction.
  if (r.dir < 0) r.last.x -= 450 - r.last.w
  r.last.w = 450
  r.last.h = 160
  const x0 = Math.min(...platforms.map((p) => p.x - Math.abs(p.motion?.dx ?? 0)))
  const y0 = Math.min(...platforms.map((p) => p.y - Math.abs(p.motion?.dy ?? 0))) - 320
  for (const p of [...platforms, ...hazards, ...stars, ...arrows]) {
    p.x -= x0
    p.y -= y0
  }
  const start = platforms[0]
  const tips = [{ x: start.x + 230, y: start.y - 228, text: hint }]
  const lava =
    speed === undefined
      ? undefined
      : speed > 0
        ? { startY: start.y + 260, speed, delay: 4, stopY: r.last.y + 92 }
        : {
            startY: Math.max(...platforms.map((p) => p.y + Math.abs(p.motion?.dy ?? 0))) + 155,
            speed,
            delay: 0,
          }
  return {
    region,
    name,
    platforms,
    hazards,
    flags,
    stars: [stars[0], stars[1], stars[2]],
    arrows,
    tips,
    lava,
  }
}
