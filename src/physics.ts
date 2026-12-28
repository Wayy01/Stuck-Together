import type { GameEvent, Input, Level, Pair, PlatformState, Player, Point, World } from './types.ts'

export const RADIUS = 23
export const SOFT_LENGTH = 205
export const MAX_LENGTH = 350
const DT = 1 / 120
const RUN = 300
const G = 1900
const BOUNCE_SPEED = 1010
const FOOT = 14
const CHARGE_TICKS = 66 // 0.55 seconds
const CRUMBLE_SECONDS = 0.85
const IDS = [0, 1] as const

// Horizontal distance covered at full speed as a spring jump descends
// to the next pad. Keep chained pads in range if jump tuning changes.
export function bounceDistance(rise: number) {
  const time = (BOUNCE_SPEED + Math.sqrt(BOUNCE_SPEED ** 2 - 2 * G * rise)) / G
  return RUN * time
}

interface Body extends Player {
  support: number
  coyote: number
  buffer: number
  canCutJump: boolean
  jumpDown: boolean
  pullDown: boolean
  reelTicks: number
  hoisting: boolean
  launched: number
  prevY: number
}

interface Surface extends PlatformState {
  dx: number
  dy: number
  restore: number
}

export interface Simulation extends World {
  level: Level
  players: Pair<Body>
  platforms: Surface[]
  lavaDelay: number
}

function approach(value: number, target: number, amount: number) {
  return value + Math.max(-amount, Math.min(target - value, amount))
}

function body(at: Point, platforms: Surface[]): Body {
  const support = platforms.findIndex(
    (s) => s.active && Math.abs(s.y - at.y - RADIUS) < 2 && at.x >= s.x - FOOT && at.x <= s.x + s.w + FOOT,
  )
  const y = support < 0 ? at.y : platforms[support].y - RADIUS
  return {
    x: at.x,
    y,
    prevY: y,
    vx: 0,
    vy: 0,
    facing: 1,
    grounded: support >= 0,
    anchored: false,
    charge: 0,
    support,
    coyote: 0,
    buffer: 0,
    canCutJump: false,
    jumpDown: false,
    pullDown: false,
    reelTicks: 0,
    hoisting: false,
    launched: 0,
  }
}

function resetSurfaces(level: Level): Surface[] {
  return level.platforms.map(({ x, y, w, h, motion }) => {
    const phase = Math.sin(motion?.phase ?? 0)
    return {
      x: x + phase * (motion?.dx ?? 0),
      y: y + phase * (motion?.dy ?? 0),
      w,
      h,
      dx: 0,
      dy: 0,
      active: true,
      restore: 0,
    }
  })
}

export function createWorld(level: Level): Simulation {
  const platforms = resetSurfaces(level)
  return {
    level,
    platforms,
    players: [body(level.spawn[0], platforms), body(level.spawn[1], platforms)],
    stars: level.stars.map(() => false),
    checkpoint: -1,
    time: 0,
    deaths: 0,
    won: false,
    lavaY: level.lava?.startY ?? level.height + 1000,
    lavaDelay: level.lava?.delay ?? 0,
  }
}

export function respawn(w: Simulation) {
  const { level } = w
  const flag = level.checkpoints[w.checkpoint]
  w.deaths++
  w.won = false
  w.lavaY = level.lava ? Math.min(level.lava.startY, flag ? flag.y + 260 : Infinity) : level.height + 1000
  w.lavaDelay = level.lava?.delay ?? 0
  for (const s of w.platforms) {
    s.active = true
    s.restore = 0
    s.crumble = undefined
  }
  for (const i of IDS) {
    const spawn = flag ? { x: flag.x + (i ? 35 : -35), y: flag.y - RADIUS } : level.spawn[i]
    const fresh = body(spawn, w.platforms)
    // A held key through a wipe must not trigger another jump before release.
    fresh.jumpDown = w.players[i].jumpDown
    w.players[i] = fresh
  }
}

function advancePlatforms(w: Simulation, events: GameEvent[]) {
  for (let i = 0; i < w.platforms.length; i++) {
    const platform = w.level.platforms[i]
    const s = w.platforms[i]
    const motion = platform.motion
    if (motion) {
      const phase = Math.sin((2 * Math.PI * w.time) / motion.period + (motion.phase ?? 0))
      const x = platform.x + motion.dx * phase
      const y = platform.y + motion.dy * phase
      s.dx = x - s.x
      s.dy = y - s.y
      s.x = x
      s.y = y
    }
    if (!s.active) {
      s.restore -= DT
      if (s.restore <= 0) {
        s.active = true
        s.crumble = undefined
      }
    } else if (s.crumble !== undefined) {
      s.crumble = Math.min(1, s.crumble + DT / CRUMBLE_SECONDS)
      if (s.crumble >= 1) {
        s.active = false
        s.restore = 2
        events.push({ type: 'crumble', x: s.x + s.w / 2, y: s.y })
      }
    }
  }
}

function leaveGround(p: Body) {
  p.grounded = p.anchored = false
  p.support = -1
  p.charge = p.reelTicks = 0
  p.hoisting = false
}

function steer(w: Simulation, i: 0 | 1, input: Input, events: GameEvent[]) {
  const p = w.players[i]
  p.prevY = p.y
  p.launched = Math.max(0, p.launched - DT)
  const surface = w.platforms[p.support]
  if (surface?.active) {
    p.x += surface.dx
    p.y += surface.dy
  } else {
    leaveGround(p)
  }

  const direction = Number(input.right) - Number(input.left)
  if (direction) p.facing = direction < 0 ? -1 : 1
  p.coyote = p.grounded ? 0.105 : Math.max(0, p.coyote - DT)
  p.buffer = input.jump && !p.jumpDown ? 0.125 : Math.max(0, p.buffer - DT)
  p.jumpDown = input.jump
  if (p.buffer > 0 && p.coyote > 0) {
    p.vy = -760
    p.buffer = p.coyote = 0
    p.canCutJump = true
    leaveGround(p)
    events.push({ type: 'jump', player: i, x: p.x, y: p.y + RADIUS })
  }
  if (!input.jump && p.canCutJump) {
    p.vy = Math.max(-395, p.vy)
    p.canCutJump = false
  }
  p.anchored = p.grounded && input.pull
  if (input.pull && !p.pullDown) events.push({ type: 'pull', player: i, x: p.x, y: p.y })
  p.pullDown = input.pull
  if (p.anchored) {
    // A rescue must never fling the rescued partner back out on release.
    if (w.players[1 - i].y > p.y + 18) p.hoisting = true
    p.reelTicks = Math.min(CHARGE_TICKS, p.reelTicks + 1)
    p.charge = p.hoisting ? 0 : p.reelTicks / CHARGE_TICKS
    p.vx = 0
  } else if (p.grounded) {
    const ice = w.level.platforms[p.support].kind === 'ice'
    const accel = direction ? (ice ? 870 : 2900) : ice ? 385 : 3950
    p.vx = approach(p.vx, direction * RUN, DT * accel)
  } else {
    // Preserve excess velocity from an elastic launch but allow strong counter-steering.
    const coasting = !direction || p.vx * direction > RUN
    const accel = coasting ? (p.launched ? 80 : 220) : 1720
    p.vx = approach(p.vx, direction * RUN, DT * accel)
  }
  p.vy = Math.min(1110, p.vy + G * DT)
}

function release(w: Simulation, i: 0 | 1, inputs: Pair<Input>, events: GameEvent[]) {
  const p = w.players[i]
  if (p.anchored) return
  const target = i === 0 ? 1 : 0
  const q = w.players[target]
  if (p.charge >= 1 && !q.anchored) {
    const aim = inputs[target]
    const dir = Number(aim.right) - Number(aim.left) || Math.sign(q.x - p.x) || q.facing
    leaveGround(q)
    q.vx = dir * 430
    q.vy = -955
    q.canCutJump = false
    q.buffer = q.coyote = 0
    q.launched = 0.68
    events.push({ type: 'launch', player: target, x: q.x, y: q.y })
  }
  p.charge = p.reelTicks = 0
  p.hoisting = false
}

// A tension-only damped spring. Only radial velocity is damped so a hanging
// partner can pump the swing with directional input and keep tangential speed.
function tether(a: Body, b: Body, surfaces: Surface[]) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const d = Math.hypot(dx, dy)
  const charge = Math.max(a.reelTicks, b.reelTicks) / CHARGE_TICKS
  const followThrough = Math.max(a.launched, b.launched)
  const rest =
    charge > 0
      ? SOFT_LENGTH - charge * 155
      : followThrough > 0
        ? SOFT_LENGTH + 125 * Math.min(1, followThrough / 0.18)
        : a.pullDown || b.pullDown
          ? 90
          : SOFT_LENGTH
  if (d > rest) {
    const nx = dx / d
    const ny = dy / d
    const speed = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny
    const tension = Math.max(0, Math.min(8200, (d - rest) * (charge ? 124 : 72) + speed * (charge ? 14 : 8)))
    const impulse = tension * DT
    if (!a.anchored) {
      a.vx += nx * impulse
      a.vy += ny * impulse
    }
    if (!b.anchored) {
      b.vx -= nx * impulse
      b.vy -= ny * impulse
    }
  }
  if (charge > 0) {
    const anchor = a.anchored ? a : b
    const rider = a.anchored ? b : a
    const floor = surfaces[anchor.support]
    // Let the rider aim during charge without running off the launching ledge.
    if (rider.support === anchor.support) {
      const min = Math.min(0, (floor.x - rider.x) / DT)
      const max = Math.max(0, (floor.x + floor.w - rider.x) / DT)
      rider.vx = Math.max(min, Math.min(max, rider.vx))
    }
    // Continue a hoist just past the ledge so the rescued player can land
    // even when the anchor stands directly overhead and the cord goes slack.
    if (charge > 0.15 && anchor.hoisting && !rider.anchored && (rider.y > anchor.y || !rider.grounded)) {
      const landing = Math.max(
        floor.x + 8,
        Math.min(floor.x + floor.w - 8, anchor.x + Math.sign(rider.x - anchor.x) * 40),
      )
      const aim = Math.max(-400, Math.min(400, (landing - rider.x) * 9))
      rider.vx = approach(rider.vx, aim, 3900 * DT)
      if (rider.y > anchor.y + 1 && Math.abs(dx) < 150) {
        rider.vy = approach(rider.vy, -440, 5100 * DT)
      }
    }
  }
}

// Enforce a maximum length after collision resolution, transferring outward
// momentum between the two players. Don't pull a landed player through a floor.
function limitRope(a: Body, b: Body) {
  const dx = b.x - a.x
  const dy = b.y - a.y
  const d = Math.hypot(dx, dy)
  if (d <= MAX_LENGTH) return
  const nx = dx / d
  const ny = dy / d
  let wa = 0.5
  if (a.grounded && dy > 0) wa = 0
  else if (b.grounded && dy < 0) wa = 1
  else if (a.anchored !== b.anchored) wa = a.anchored ? 0 : 1
  const wb = 1 - wa
  const separation = d - MAX_LENGTH
  const speed = Math.max(0, (b.vx - a.vx) * nx + (b.vy - a.vy) * ny)
  a.x += nx * separation * wa
  a.y += ny * separation * wa
  a.vx += nx * speed * wa
  a.vy += ny * speed * wa
  b.x -= nx * separation * wb
  b.y -= ny * separation * wb
  b.vx -= nx * speed * wb
  b.vy -= ny * speed * wb
}

// Resolve side contact in the platform's frame, before integrating the feet.
// Jumping, swinging and being launched still allow players to trade sides.
function sideContact(a: Body, b: Body, floor: Surface, width: number) {
  const [left, right] = a.x <= b.x ? [a, b] : [b, a]
  // A player at the world boundary cannot make room for their partner.
  left.vx = Math.max(left.vx, Math.min(0, RADIUS - left.x) / DT)
  right.vx = Math.min(right.vx, Math.max(0, width - RADIUS - right.x) / DT)
  const gap = right.x - left.x - 2 * RADIUS
  const closing = left.vx - right.vx
  if (closing > 0 && closing * DT > gap) {
    // Keep their shared motion. Only cancel travel into the other body,
    // so catching up to a partner never pushes them off a ledge.
    const shared = Math.max(right.vx, Math.min(0, left.vx))
    const fraction = Math.max(0, gap) / (closing * DT)
    left.vx = shared + (left.vx - shared) * fraction
    right.vx = shared + (right.vx - shared) * fraction
  }
  // After landing on each other, ease apart without moving an anchor,
  // adding momentum on ice, or nudging anyone over the platform edge.
  if (gap < 0 && left.vx === right.vx) {
    const nudge = Math.min(95 * DT, -gap / 2)
    const roomLeft = Math.max(0, left.x - Math.max(RADIUS, floor.x + 5))
    const roomRight = Math.max(0, Math.min(width - RADIUS, floor.x + floor.w - 5) - right.x)
    if (!left.anchored) left.x -= Math.min(nudge, roomLeft)
    if (!right.anchored) right.x += Math.min(nudge, roomRight)
  }
}

function integrate(w: Simulation, i: 0 | 1, events: GameEvent[]) {
  const p = w.players[i]
  p.x += p.vx * DT
  p.y += p.vy * DT
  if (p.x < RADIUS || p.x > w.level.width - RADIUS) {
    p.x = Math.max(RADIUS, Math.min(w.level.width - RADIUS, p.x))
    p.vx = 0
  }

  // Sweep the feet relative to each moving top, allowing passage from below.
  let support = -1
  let earliest = Infinity
  for (let j = 0; j < w.platforms.length; j++) {
    const s = w.platforms[j]
    if (!s.active || p.x < s.x - FOOT || p.x > s.x + s.w + FOOT) continue
    const from = p.prevY + RADIUS - (s.y - s.dy)
    const to = p.y + RADIUS - s.y
    if (from > 0.001 || to < -0.001) continue
    const t = from < 0 ? -from / (to - from) : 0
    if (t < earliest) {
      support = j
      earliest = t
    }
  }
  if (support === -1) {
    leaveGround(p)
    return
  }
  const s = w.platforms[support]
  const kind = w.level.platforms[support].kind
  p.y = s.y - RADIUS
  p.launched = 0
  p.canCutJump = false
  if (kind === 'bounce') {
    p.vy = -BOUNCE_SPEED
    p.buffer = p.coyote = 0
    leaveGround(p)
    events.push({ type: 'bounce', player: i, x: p.x, y: s.y })
  } else {
    if (!p.grounded && p.vy > 175) events.push({ type: 'land', player: i, x: p.x, y: s.y })
    p.grounded = true
    p.support = support
    p.vy = 0
    if (kind === 'crumble') s.crumble ??= 0
  }
}

function inDanger(w: Simulation, p: Body) {
  const feet = p.y + RADIUS
  const flag = w.level.checkpoints[w.checkpoint]
  if (feet > w.lavaY + 6 || p.y > w.level.height + RADIUS) return true
  if (flag && flag.y - w.level.goal.y >= 200 && feet > flag.y + 500) return true
  for (const h of w.level.hazards) {
    const dx = Math.max(0, h.x - p.x, p.x - h.x - h.w)
    const dy = Math.max(0, h.y - p.y, p.y - h.y - h.h)
    // Give the painted fur a small safety margin near hazards.
    const hit = RADIUS - (h.kind === 'spikes' ? 7 : 5)
    if (dx * dx + dy * dy < hit * hit) return true
  }
  return false
}

function collect(w: Simulation, events: GameEvent[]) {
  const { stars, checkpoints, goal } = w.level
  for (const i of IDS) {
    const p = w.players[i]
    for (let j = 0; j < stars.length; j++) {
      if (w.stars[j]) continue
      const s = stars[j]
      if (Math.hypot(s.x - p.x, s.y - p.y) > 43) continue
      w.stars[j] = true
      events.push({ type: 'star', player: i, x: s.x, y: s.y })
    }
    for (let j = w.checkpoint + 1; j < checkpoints.length; j++) {
      const cp = checkpoints[j]
      if (Math.abs(p.x - cp.x) > 58 || Math.abs(p.y + RADIUS - cp.y) > 54) continue
      w.checkpoint = j
      events.push({ type: 'checkpoint', player: i, x: cp.x, y: cp.y })
    }
  }
  if (
    w.players.every(
      (p) => Math.abs(p.x - goal.x) <= 87 && p.y + RADIUS >= goal.y - 91 && p.y + RADIUS <= goal.y + 2,
    )
  ) {
    w.won = true
    events.push({ type: 'win', x: goal.x, y: goal.y })
  }
}

/** Advance exactly one 120 Hz tick. Call with current held input for each player. */
export function step(w: Simulation, inputs: Pair<Input>): GameEvent[] {
  const events: GameEvent[] = []
  if (w.won) return events
  w.time += DT
  const lava = w.level.lava
  if (lava) {
    if (w.lavaDelay > 0) w.lavaDelay -= DT
    else w.lavaY = Math.max(lava.stopY ?? -Infinity, w.lavaY - lava.speed * DT)
  }
  advancePlatforms(w, events)
  for (const i of IDS) steer(w, i, inputs[i], events)
  const [a, b] = w.players
  // Neither player is the rider if both anchors release at the same instant.
  if (!a.anchored && !b.anchored && a.reelTicks && b.reelTicks) a.charge = b.charge = 0
  for (const i of IDS) release(w, i, inputs, events)
  tether(a, b, w.platforms)
  if (a.grounded && a.support === b.support) sideContact(a, b, w.platforms[a.support], w.level.width)
  for (const i of IDS) integrate(w, i, events)
  limitRope(a, b)
  for (const i of IDS) {
    const p = w.players[i]
    const s = w.platforms[p.support]
    if (s && (Math.abs(p.y + RADIUS - s.y) > 0.001 || p.x < s.x - FOOT || p.x > s.x + s.w + FOOT)) {
      leaveGround(p)
    }
    if (inDanger(w, p)) {
      events.push({ type: 'death', player: i, x: p.x, y: p.y })
      respawn(w)
      return events
    }
  }
  collect(w, events)
  return events
}
