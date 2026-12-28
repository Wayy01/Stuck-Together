import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import test from 'node:test'
import { levels } from '../src/levels.ts'
import { createWorld, RADIUS, respawn, step } from '../src/physics.ts'
import { levelsPerRegion, regions } from '../src/regions.ts'
import type { Input, Level } from '../src/types.ts'

const move = (direction = 0, jump = false, pull = false): Input => ({
  left: direction < 0,
  right: direction > 0,
  jump,
  pull,
})
const idle = move()
const pull = move(0, false, true)

// Play a route through the real simulation. Both players use only the public
// controls. The staggered run takes the faster route past optional stars.
function play(level: Level, stagger = 0, checkpoint = -1) {
  const w = createWorld(level)
  let i = 0
  if (checkpoint >= 0) {
    const cp = level.checkpoints[checkpoint]
    i = level.platforms.findIndex((p) => p.x + p.w / 2 === cp.x && p.y === cp.y)
    assert.ok(i > 0, level.name)
    w.checkpoint = checkpoint
    respawn(w)
  }
  const [a, b] = w.players
  const deaths = w.deaths
  const info = () => `${level.name} at island ${i}, ${w.time.toFixed(2)}s`
  let flags = checkpoint + 1
  function tick(one = idle, two = one) {
    for (const e of step(w, [one, two])) if (e.type === 'checkpoint') flags++
    if (w.deaths > deaths) assert.fail('died ' + info())
  }
  function wait(ticks: number) {
    for (let j = 0; j < ticks; j++) tick()
  }
  function until(done: () => boolean, act: () => void) {
    for (let t = 0; !w.won && !done(); t++) {
      if (t > 850) assert.fail('timeout ' + info())
      act()
    }
  }
  const leader = (dir: number) => ((b.x - a.x) * dir > 0 ? b : a)
  function walk(x: () => number, d: number) {
    // Approach the takeoff side by side, with room for both bodies.
    const front = leader(d)
    const behind = (player: typeof a) => (x() - player.x) * d > (player === front ? 0 : 2 * RADIUS)
    until(
      () => !behind(a) && !behind(b),
      () => tick(behind(a) ? move(d) : idle, behind(b) ? move(d) : idle),
    )
  }
  function jumpTo(index: number, dir: number) {
    const run = move(dir, true)
    const lead = leader(dir)
    for (let t = 0; t < stagger; t++) tick(lead === a ? run : move(dir), lead === b ? run : move(dir))
    tick(run)
    until(
      () => a.support === index && b.support === index,
      () => tick(run),
    )
    tick(move(dir))
  }
  while (!w.won && i < level.platforms.length - 1) {
    const from = w.platforms[i]
    const source = level.platforms[i]
    const target = level.platforms[i + 1]
    const dir = Math.sign(target.x - source.x)
    const center = () => from.x + from.w / 2
    const exit = () => from.x + (dir > 0 ? from.w - 12 : 12)
    const rise = source.y - target.y
    const gap = dir > 0 ? target.x - source.x - source.w : source.x - target.x - target.w
    const hazard = level.hazards.find((h) => h.y + h.h === source.y && h.x >= from.x && h.x < from.x + from.w)
    if (hazard) {
      walk(() => (dir > 0 ? hazard.x - 37 : hazard.x + hazard.w + 37), dir)
      jumpTo(i, dir)
    }
    // One player waits on the ledge while the other swings under it.
    const low = level.stars.findIndex(
      (s, j) =>
        !w.stars[j] &&
        s.x > source.x &&
        s.x < source.x + source.w &&
        s.y > source.y + 150 &&
        s.y < source.y + 270,
    )
    if (!stagger && low >= 0) {
      walk(() => level.stars[low].x - dir * 11, dir)
      wait(36)
      const rider = leader(dir)
      until(
        () => (rider.x - exit()) * dir > 70,
        () => (rider === b ? tick(idle, move(dir)) : tick(move(dir), idle)),
      )
      until(
        () => w.stars[low],
        () => tick(),
      )
      until(
        () => rider.support === i,
        () => (rider === b ? tick(pull, idle) : tick(idle, pull)),
      )
      tick()
    }
    const star = level.stars.find(
      (s, j) =>
        !w.stars[j] &&
        s.x > source.x + 65 &&
        s.x < source.x + source.w - 65 &&
        s.y < source.y - 65 &&
        s.y > source.y - 205,
    )
    if (!stagger && star && !hazard) {
      if (source.motion) {
        walk(center, dir)
        wait(15)
        until(
          () => Math.abs(center() - star.x) < 23 && from.y - star.y < 158,
          () => tick(),
        )
      } else {
        if (source.kind === 'ice') {
          walk(() => star.x - 50, 1)
          until(
            () => a.vx <= 0 && b.vx <= 0,
            () => tick(move(-1)),
          )
        } else {
          walk(() => star.x, Math.sign(star.x - a.x))
        }
        wait(20)
      }
      jumpTo(i, 0)
    }
    // Switchbacks require a vertical jump. High or wide gaps need a charged
    // launch and a rescue from the upper ledge.
    if (target.x < source.x + source.w && target.x + target.w > source.x) {
      walk(center, Math.sign(center() - a.x))
      wait(20)
      jumpTo(i + 1, 0)
    } else if (rise > 150 || (gap >= 215 && !target.motion && !source.motion)) {
      walk(exit, dir)
      for (let j = 0; j < 80; j++) tick(pull, idle)
      until(
        () => b.support === i + 1,
        () => tick(idle, move(dir)),
      )
      until(
        () => a.support === i + 1,
        () => tick(idle, pull),
      )
      tick()
    } else {
      walk(exit, dir)
      // Take off near the end of the platform's travel. Allow for flight
      // time when jumping onto a moving platform.
      const m = source.motion ?? target.motion
      if (m) {
        const toward = (m.dx ? Math.sign(m.dx) * dir : -Math.sign(m.dy)) * (source.motion ? 1 : -1)
        const eta = source.motion ? 0 : 0.66
        until(
          () => toward * Math.sin((2 * Math.PI * (w.time + eta)) / m.period + (m.phase ?? 0)) > 0.88,
          () => tick(),
        )
      }
      while (level.platforms[i + 1]?.kind === 'bounce') i++
      jumpTo(i + 1, dir)
    }
    i++
  }
  until(
    () => w.won,
    () => tick(move(Math.sign(level.goal.x - (a.x + b.x) / 2))),
  )
  assert.equal(flags, level.checkpoints.length, info())
  return w
}

test('the map covers every course once in order, with scenery and three stars', () => {
  assert.equal(levels.length, 60)
  assert.equal(levels.length, regions.length * levelsPerRegion)
  assert.equal(new Set(levels.map((l) => l.name)).size, levels.length)
  assert.equal(new Set(levels.map((l) => JSON.stringify(l.platforms))).size, levels.length)
  for (const [i, level] of levels.entries()) {
    assert.equal(level.region, Math.floor(i / levelsPerRegion), level.name)
    assert.equal(level.stars.length, 3, level.name)
    assert.ok(existsSync(new URL(`../public/${regions[level.region].art}.webp`, import.meta.url)))
  }
})

test('all checkpoints safely respawn both players', () => {
  for (const level of levels) {
    const w = createWorld(level)
    assert.equal(w.stars.length, 3)
    for (const [i, flag] of level.checkpoints.entries()) {
      w.checkpoint = i
      respawn(w)
      for (let n = 0; n < 120; n++) step(w, [idle, idle])
      assert.equal(w.deaths, i + 1, level.name)
      for (const p of w.players) {
        assert.ok(p.grounded)
        assert.equal(p.y + RADIUS, flag.y)
      }
    }
  }
})

for (const level of levels) {
  test(`${level.name} can be finished with all stars`, () => {
    const result = play(level)
    assert.ok(result.won)
    assert.deepEqual(result.stars, [true, true, true])
  })
}

test('all courses allow one partner to jump 150 ms after the other', () => {
  for (const level of levels) assert.ok(play(level, 18).won, level.name)
})

test('every checkpoint allows a staggered run to the finish, including rising lava', () => {
  for (const level of levels) {
    for (const i of level.checkpoints.keys()) assert.ok(play(level, 18, i).won, level.name)
  }
})
