import assert from 'node:assert/strict'
import test from 'node:test'
import { createWorld, step, MAX_LENGTH, RADIUS, SOFT_LENGTH, type Simulation } from '../src/physics.ts'
import type { GameEvent, Input, Level, Platform } from '../src/types.ts'

const idle: Input = { left: false, right: false, jump: false, pull: false }
const run = { ...idle, right: true }
const back = { ...idle, left: true }
const jump = { ...idle, jump: true }
const pull = { ...idle, pull: true }
const ledge = (x = 0, w = 300, y = 540): Platform => ({ x, y, w, h: 30 })
const floor = ledge(0, 1800)
const spawn = (x: number, y = 540) => ({ x, y: y - RADIUS })

function make(level: Partial<Level> = {}) {
  return createWorld({
    name: 'Playground',
    region: 0,
    width: 1800,
    height: 1100,
    spawn: [spawn(155), spawn(260)],
    platforms: [floor],
    hazards: [],
    stars: [],
    checkpoints: [],
    goal: { x: 1690, y: 540 },
    tips: [],
    ...level,
  })
}

function advance(w: Simulation, ticks: number, one = idle, two = one) {
  const events: GameEvent[] = []
  for (let i = 0; i < ticks; i++) events.push(...step(w, [one, two]))
  return events.map((e) => e.type)
}

test('walking into either partner stops at contact without swapping sides or pushing them off a ledge', () => {
  for (const direction of [-1, 1]) {
    const edge = direction > 0 ? 395 : 105
    for (const stationary of [idle, pull]) {
      const w = make({
        platforms: [ledge(100, 300)],
        spawn: [spawn(edge - direction * 100), spawn(edge)],
      })
      const [walker, partner] = w.players
      for (let t = 0; t < 180; t++) {
        const before = walker.x
        step(w, [direction > 0 ? run : back, stationary])
        assert.ok(Math.abs(walker.x - before) <= 300 / 120 + 1e-8)
        assert.ok((partner.x - walker.x) * direction >= 2 * RADIUS - 1e-8)
        assert.equal(partner.x, edge)
        assert.ok(partner.grounded && walker.grounded)
      }
      assert.equal(walker.x, edge - direction * 2 * RADIUS)
      assert.equal(walker.vx, 0)
      advance(w, 10, direction > 0 ? back : run, stationary)
      assert.ok(Math.abs(partner.x - walker.x) > 2 * RADIUS)
    }
  }
})

test('head-on contact stays stable on a moving platform and lets both run together', () => {
  const ferry = { ...floor, motion: { dx: 65, dy: 12, period: 2 } }
  const w = make({ platforms: [ferry] })
  const [a, b] = w.players
  advance(w, 240, run, back)
  assert.ok(Math.abs(b.x - a.x - 2 * RADIUS) < 1e-8)
  assert.ok(Math.abs((a.x + b.x) / 2 - 207.5) < 1e-8)
  assert.equal(a.vx, 0)
  assert.equal(b.vx, 0)
  advance(w, 60, run)
  assert.equal(a.vx, 300)
  assert.equal(b.vx, 300)
  assert.ok(Math.abs(b.x - a.x - 2 * RADIUS) < 1e-8)
})

test('contact holds when both run into a world boundary', () => {
  const w = make({ width: 400, platforms: [ledge(0, 400)] })
  advance(w, 180, run)
  assert.equal(w.players[1].x, 400 - RADIUS)
  assert.equal(w.players[0].x, 400 - 3 * RADIUS)
})

test('landing on a partner eases the bodies apart without a position jump', () => {
  const w = make({ spawn: [spawn(240, 440), spawn(240)] })
  const [a, b] = w.players
  for (let t = 0; t < 90; t++) {
    const beforeA = a.x
    const beforeB = b.x
    step(w, [idle, idle])
    assert.ok(Math.abs(a.x - beforeA) < 1 && Math.abs(b.x - beforeB) < 1)
  }
  assert.ok(a.grounded && b.grounded)
  assert.equal(Math.abs(b.x - a.x), 2 * RADIUS)
})

test('a jump can change sides and the new order persists on landing', () => {
  const w = make()
  const [a, b] = w.players
  advance(w, 60, run, idle)
  advance(w, 32, { ...run, jump: true }, idle)
  assert.ok(a.x > b.x && a.y < b.y - 2 * RADIUS)
  advance(w, 76)
  assert.ok(a.grounded && b.grounded)
  advance(w, 90, back, idle)
  assert.equal(a.x, b.x + 2 * RADIUS)
  assert.equal(b.x, 260)
})

test('jump height follows the button, with no auto-repeat while held', () => {
  const tap = make()
  const hold = make()
  advance(tap, 1, jump, idle)
  advance(tap, 24)
  advance(hold, 48, jump, idle)
  assert.ok(Math.abs(tap.players[0].y - spawn(0).y + 46) < 2)
  assert.ok(Math.abs(hold.players[0].y - spawn(0).y + 149) < 2)
  assert.deepEqual(advance(hold, 120, jump, idle), ['land'])
})

test('brief grace after running off a ledge and buffering just before landing', () => {
  const grace = make({ platforms: [ledge()] })
  advance(grace, 35, idle, run)
  assert.equal(grace.players[1].grounded, false)
  assert.deepEqual(advance(grace, 1, idle, jump), ['jump'])
  const falling = make({ platforms: [ledge()] })
  advance(falling, 55, idle, run)
  assert.deepEqual(advance(falling, 1, idle, jump), [])
  const buffered = make()
  advance(buffered, 55, jump, idle)
  advance(buffered, 34)
  assert.deepEqual(advance(buffered, 15, jump, idle), ['land', 'jump'])
  assert.ok(buffered.players[0].vy < 0)
})

test('jump through a moving one-way floor and ride it for three cycles without drift', () => {
  const platform = { ...ledge(60, 360, 445), motion: { dx: 45, dy: 25, period: 2 } }
  const w = make({ platforms: [floor, platform] })
  advance(w, 100, jump)
  const offset = w.players[0].x - w.platforms[1].x
  for (let i = 0; i < 720; i++) {
    step(w, [idle, idle])
    const s = w.platforms[1]
    assert.ok(w.players.every((p) => p.grounded && Math.abs(p.y + RADIUS - s.y) < 0.001))
    assert.ok(Math.abs(w.players[0].x - s.x - offset) < 0.001)
  }
})

test('ice preserves momentum even when the two players overlap', () => {
  const pair = [make(), make({ platforms: [{ ...floor, kind: 'ice' }], spawn: [spawn(200), spawn(200)] })]
  for (const w of pair) {
    advance(w, 90, run)
    advance(w, 20)
  }
  assert.equal(pair[0].players[0].vx, 0)
  assert.ok(pair[1].players.every((p) => p.vx > 225))
})

test('spring pads launch automatically and crumble platforms break once then recover', () => {
  const spring = make({ platforms: [{ ...floor, kind: 'bounce' }] })
  assert.deepEqual(advance(spring, 64), ['bounce', 'bounce'])
  assert.ok(spring.players.every((p) => Math.abs(p.y - spawn(0).y + 265) < 2))
  const crumble = make({ platforms: [{ ...floor, kind: 'crumble' }, ledge(0, 1800, 680)] })
  advance(crumble, 50)
  assert.ok((crumble.platforms[0].crumble ?? 0) > 0.4)
  assert.deepEqual(advance(crumble, 65), ['crumble'])
  assert.ok(!crumble.platforms[0].active)
  advance(crumble, 245)
  assert.ok(crumble.platforms[0].active && crumble.platforms[0].crumble === undefined)
  assert.ok(crumble.players.every((p) => p.support === 1))
})

test('a falling partner swings past the pivot and can pull up in midair', () => {
  const swinging = make({ platforms: [ledge()] })
  const reeling = make({ platforms: [ledge()] })
  for (const w of [swinging, reeling]) {
    advance(w, 108, idle, run)
    const [pivot, rider] = w.players
    assert.ok(pivot.grounded && !rider.grounded)
    assert.ok(rider.x > pivot.x && rider.vx < -350)
    assert.ok(rider.y - pivot.y > SOFT_LENGTH)
  }
  advance(swinging, 40)
  assert.ok(swinging.players[1].x < swinging.players[0].x)
  advance(reeling, 130, idle, pull)
  assert.ok(reeling.players.every((p) => p.grounded))
  assert.equal(reeling.deaths, 0)
})

test('rescue from the very edge stays anchored and never launches on release', () => {
  const w = make({ platforms: [ledge()], spawn: [spawn(290), spawn(240)] })
  // Hop past the partner on the lip, then drop below them.
  advance(w, 8, idle, { ...run, jump: true })
  advance(w, 57, idle, run)
  advance(w, 55)
  const edge = w.players[0].x
  assert.ok(w.players[1].y > w.players[0].y + 200)
  advance(w, 160, pull, idle)
  assert.equal(w.players[0].x, edge)
  assert.equal(w.players[0].charge, 0)
  assert.deepEqual(advance(w, 90), [])
  assert.ok(w.players.every((p) => p.grounded))
  assert.equal(w.deaths, 0)
})

test('a short pull cancels, both players can aim and launch from a crowded edge', () => {
  const cancelled = make()
  advance(cancelled, 65, pull, idle)
  assert.deepEqual(advance(cancelled, 1), [])
  const simultaneous = make()
  advance(simultaneous, 90, pull)
  assert.deepEqual(advance(simultaneous, 1), [])
  for (const anchor of [0, 1]) {
    const w = make({ platforms: [ledge(), ledge(430, 300, 340)], spawn: [spawn(295), spawn(295)] })
    advance(w, 66, anchor ? run : pull, anchor ? pull : run)
    assert.equal(w.players[anchor].charge, 1)
    const events = advance(w, 1, anchor ? run : idle, anchor ? idle : run)
    assert.deepEqual(events, ['launch'])
    advance(w, 90, anchor ? run : idle, anchor ? idle : run)
    assert.equal(w.players[1 - anchor].support, 1)
    advance(w, 155, anchor ? pull : idle, anchor ? idle : pull)
    assert.ok(w.players.every((p) => p.support === 1))
    assert.equal(w.deaths, 0)
  }
})

test('hitting a hazard resets the pair at the flag while retaining stars and elapsed time', () => {
  const w = make({
    checkpoints: [{ x: 415, y: 540 }],
    stars: [spawn(350)],
    hazards: [{ x: 580, y: 509, w: 90, h: 31, kind: 'spikes' }],
  })
  const events = []
  for (let n = 0; n < 180 && !w.deaths; n++) events.push(...step(w, [run, run]))
  assert.deepEqual(
    events.map((e) => e.type),
    ['star', 'checkpoint', 'death'],
  )
  assert.equal(w.deaths, 1)
  assert.equal(w.checkpoint, 0)
  assert.ok(w.stars[0] && w.time > 1)
  assert.deepEqual(
    w.players.map((p) => p.x),
    [380, 450],
  )
  assert.deepEqual(advance(w, 120), [])
})

test('rising lava respects delay, stop and recovery after death', () => {
  const lava = { startY: 590, speed: 60, delay: 1 }
  const w = make({ lava })
  advance(w, 120)
  assert.equal(w.lavaY, 590)
  assert.deepEqual(advance(w, 120), ['death'])
  assert.equal(w.lavaY, 590)
  advance(w, 90)
  assert.equal(w.lavaY, 590)
  const capped = make({ lava: { ...lava, stopY: 560 } })
  advance(capped, 360)
  assert.equal(capped.lavaY, 560)
  assert.equal(capped.deaths, 0)
})

test('the exit requires both players, emits once and freezes the world', () => {
  const w = make({ goal: { x: 300, y: 540 } })
  advance(w, 90)
  assert.equal(w.won, false)
  assert.deepEqual(advance(w, 90, run, idle), ['win'])
  const finished = structuredClone(w)
  assert.deepEqual(advance(w, 150, jump), [])
  assert.deepEqual(w, finished)
})

test('repeatable mixed input keeps the rope bounded and bodies finite', () => {
  const w = make({ platforms: [ledge(), ledge(490, 210, 475), ledge(720, 400, 590)] })
  const copy = structuredClone(w)
  let seed = 59
  function controls() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0
    const bits = seed >>> 16
    return {
      left: (bits & 3) === 0,
      right: (bits & 3) >= 2,
      jump: !!(bits & 4),
      pull: (bits & 24) === 8,
    }
  }
  for (let n = 0; n < 840; n++) {
    const first = controls()
    const second = controls()
    for (let i = 0; i < 26; i++) {
      step(w, [first, second])
      step(copy, [first, second])
      const [a, b] = w.players
      assert.ok(Math.hypot(b.x - a.x, b.y - a.y) <= MAX_LENGTH + 0.001)
      assert.ok(Number.isFinite(a.vx + a.vy + b.vx + b.vy))
    }
  }
  assert.deepEqual(w, copy)
})
