import type { Region } from './regions'
export interface Point {
  x: number
  y: number
}
export interface Rect extends Point {
  w: number
  h: number
}
export type Pair<T> = [T, T]
export interface Input {
  left: boolean
  right: boolean
  jump: boolean
  pull: boolean
}
export interface Motion {
  // Sinusoidal offset around the given platform position. Period in seconds, phase in radians.
  dx: number
  dy: number
  period: number
  phase?: number
}
export interface Platform extends Rect {
  motion?: Motion
  kind?: 'normal' | 'bounce' | 'ice' | 'crumble'
}
export interface Hazard extends Rect {
  kind: 'spikes' | 'lava'
}
export interface Tip extends Point {
  text: string
}
export interface Level {
  name: string
  region: Region
  width: number
  height: number
  spawn: Pair<Point> // centers
  platforms: Platform[]
  hazards: Hazard[]
  stars: Point[]
  checkpoints: Point[] // base of flag on platform, sorted by traversal
  goal: Point // center of exit at platform surface
  tips: Tip[]
  arrows?: (Point & { direction: 'left' | 'right' | 'up' })[]
  lava?: { startY: number; speed: number; delay: number; stopY?: number }
}
export interface Player extends Point {
  vx: number
  vy: number
  facing: -1 | 1
  grounded: boolean
  anchored: boolean
  charge: number // 0-1
}
export interface PlatformState extends Rect {
  active: boolean
  crumble?: number // 0..1 from first touch until the platform drops
}
export interface World {
  players: Pair<Player>
  platforms: PlatformState[]
  stars: boolean[] // true when collected
  checkpoint: number // -1 at spawn
  time: number // seconds
  deaths: number
  lavaY: number // use level.height + 1000 if none
  won: boolean
}
export interface GameEvent extends Point {
  type: 'jump' | 'land' | 'bounce' | 'launch' | 'star' | 'checkpoint' | 'death' | 'win' | 'pull' | 'crumble'
  player?: 0 | 1
}
