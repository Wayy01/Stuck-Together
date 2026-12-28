import assert from 'node:assert/strict'
import { EventEmitter } from 'node:events'
import { test, type TestContext } from 'node:test'
import type { Peer } from 'peerjs'
import ice from '../api/ice'
import { levels } from '../src/levels'
import { OnlineRoom, type Frame, type RoomAction, type RoomStatus } from '../src/online'
import { createWorld } from '../src/physics'

// Exercise the complete room lifecycle and wire format without needing an
// internet connection, two WebRTC implementations, or a running PeerServer.
class Link extends EventEmitter {
  other!: Link
  open = false
  label = ''
  peer = ''
  dataChannel = { bufferedAmount: 0 }
  sent: string[] = []
  send(packet: unknown) {
    assert.ok(this.open)
    const json = JSON.stringify(packet)
    this.sent.push(json)
    this.other.emit('data', JSON.parse(json))
  }
  close() {
    if (!this.open) return
    this.open = false
    this.emit('close')
    this.other.close()
  }
}

class LocalPeer extends EventEmitter {
  destroyed = false
  open = true
  disconnected = false
  link = new Link()
  constructor(readonly id: string) {
    super()
  }
  reconnect() {
    this.open = true
    this.disconnected = false
    this.emit('open')
  }
  connect(target: string, options: { label: string; reliable: boolean; serialization: string }) {
    assert.equal(target, this.partner!.id)
    assert.equal(options.reliable, true)
    assert.equal(options.serialization, 'json')
    this.link = new Link()
    this.partner!.link = new Link()
    this.link.peer = target
    this.partner!.link.peer = this.id
    this.link.label = this.partner!.link.label = options.label
    this.link.other = this.partner!.link
    this.link.other.other = this.link
    this.partner!.emit('connection', this.link.other)
    return this.link
  }
  partner?: LocalPeer
  destroy() {
    this.destroyed = true
    this.link.close()
    this.emit('close')
  }
}

function setup(t: TestContext) {
  let now = 10
  t.mock.method(performance, 'now', () => now)
  const peers: LocalPeer[] = []
  const statuses: RoomStatus[] = []
  const actions: RoomAction[] = []
  const recoveries: boolean[] = []
  const factory = async (id: string) => {
    const peer = new LocalPeer(id)
    peers.push(peer)
    return peer as unknown as Peer
  }
  const callbacks = {
    onStatus: (s: RoomStatus) => statuses.push(s),
    onReconnecting: (active: boolean) => recoveries.push(active),
  }
  const host = new OnlineRoom({ ...callbacks, onAction: (a) => actions.push(a) }, factory)
  const guest = new OnlineRoom(callbacks, factory)
  t.after(() => {
    host.close()
    guest.close()
  })
  async function connect() {
    host.host()
    await Promise.resolve()
    const first = peers.at(-1)!
    first.emit('open')
    assert.equal(host.status, 'waiting')
    assert.match(host.code, /^[A-HJ-NP-Z2-9]{6}$/)
    guest.join(' ' + host.code.toLowerCase() + ' ')
    await Promise.resolve()
    const second = peers.at(-1)!
    second.partner = first
    second.emit('open')
    for (const peer of [first, second]) {
      peer.link.open = true
      peer.link.emit('open')
    }
    assert.equal(host.status, 'connected')
    assert.equal(guest.status, 'connected')
    return first.link
  }
  return {
    host,
    guest,
    connect,
    peers,
    statuses,
    actions,
    recoveries,
    tick(ms: number) {
      now += ms
    },
  }
}

const idle = { left: false, right: false, pull: false, jump: false }

test('room validation, collision retry, cancellation and late async completions', async (t) => {
  const { host, guest, peers } = setup(t)
  guest.join('bad')
  assert.equal(guest.status, 'error')
  assert.equal(peers.length, 0)
  host.host()
  await Promise.resolve()
  peers[0].emit('error', { type: 'unavailable-id' })
  await Promise.resolve()
  assert.equal(peers.length, 2)
  assert.equal(peers[0].destroyed, true)
  peers[1].emit('open')
  assert.equal(host.status, 'waiting')
  guest.join(host.code)
  guest.close()
  await Promise.resolve()
  assert.equal(peers[2].destroyed, true)
  assert.equal(guest.status, 'disconnected')
})

test('transmits quick taps exactly once, releases stale input, and forwards only allowed actions', async (t) => {
  const { host, guest, connect, actions, tick } = setup(t)
  const link = await connect()
  const jump = { ...idle, right: true, jump: true }
  guest.sendInput(jump)
  guest.sendInput(jump)
  guest.sendInput(idle)
  assert.equal(link.other.sent.length, 2)
  assert.deepEqual(host.remoteInput(), jump)
  assert.deepEqual(host.remoteInput(), idle)
  guest.sendInput({ ...idle, left: true, pull: true })
  tick(100)
  assert.equal(host.remoteInput().pull, true)
  tick(401)
  assert.deepEqual(host.remoteInput(), idle)
  guest.request('pause')
  guest.request('next')
  guest.request('replay')
  link.emit('data', { type: 'action', action: 'invalid' })
  link.emit('data', { type: 'input', mask: 55 })
  assert.deepEqual(actions, ['pause', 'next', 'replay'])
  assert.deepEqual(host.remoteInput(), idle)
})

test('compact snapshots cover every level, including motion, crumbling and abrupt scene changes', async (t) => {
  const { host, guest, connect } = setup(t)
  const link = await connect()
  assert.equal(guest.read(), null)
  for (const [level, map] of levels.entries()) {
    const world = createWorld(map)
    world.players[1].anchored = true
    world.players[1].charge = 0.75
    world.platforms[0].crumble = 0.62
    world.platforms[0].active = false
    world.stars[0] = true
    host.publish({ level, world, events: [], phase: 'play' })
    const packet = link.sent.at(-1)!
    assert.ok(packet.length < 1500)
    assert.equal(packet.includes('coyote'), false)
    assert.equal(packet.includes('tips'), false)
    const result = guest.read()!
    assert.equal(result.level, level)
    assert.deepEqual(result.world.stars, world.stars)
    assert.equal(result.world.players[1].charge, 0.75)
    assert.equal(result.world.players[1].anchored, true)
    assert.equal(result.world.platforms[0].crumble, 0.62)
    assert.equal(result.world.platforms[0].active, false)
    for (const [i, p] of world.platforms.entries()) {
      const received = result.world.platforms[i]
      assert.ok(Math.abs(received.x - p.x) < 0.01)
      assert.ok(Math.abs(received.y - p.y) < 0.01)
    }
  }
  const world = createWorld(levels[0])
  for (const phase of ['pause', 'play', 'win'] as const) {
    host.publish({ level: 0, world, events: [], phase })
    assert.equal(guest.read()!.phase, phase)
  }
})

test('smooths snapshot jitter, prevents teleport smearing and retains effects once under congestion', async (t) => {
  const { host, guest, connect, tick } = setup(t)
  const link = await connect()
  const world = createWorld(levels[0])
  const frame: Frame = { level: 0, phase: 'play', world, events: [] }
  const player = world.players[0]
  player.x = 100
  host.publish(frame)
  tick(4)
  host.publish({ ...frame, events: [{ type: 'jump', x: 100, y: 20, player: 0 }] })
  assert.equal(link.sent.length, 1)
  tick(12)
  player.x += 16
  host.publish(frame)
  tick(16)
  player.x += 16
  host.publish(frame)
  const result = guest.read()!
  assert.equal(result.world.players[0].x, 107)
  assert.deepEqual(
    result.events.map((e) => e.type),
    ['jump'],
  )
  assert.equal(guest.read()!.events.length, 0)
  link.dataChannel.bufferedAmount = 5000
  tick(20)
  host.publish({ ...frame, events: [{ type: 'death', x: 200, y: 10 }] })
  assert.equal(link.sent.length, 3)
  link.dataChannel.bufferedAmount = 0
  world.deaths++
  player.x = 1000
  host.publish(frame)
  const respawn = guest.read()!
  assert.equal(respawn.world.players[0].x, 1000)
  assert.deepEqual(
    respawn.events.map((e) => e.type),
    ['death'],
  )
  guest.sendInput({ ...idle, jump: true })
  assert.equal(host.remoteInput().jump, true)
  link.other.emit('data', { type: 'frame', at: 80, level: -1 })
  link.other.emit('data', { type: 'frame', at: 80, level: 0, phase: 'play', players: [] })
  assert.equal(guest.read()!.world.players[0].x, 1000)
  host.close()
  assert.equal(guest.status, 'disconnected')
  assert.equal(guest.read(), null)
  assert.deepEqual(host.remoteInput(), idle)
})

test('recovers from backgrounding with the same invite and pauses without restarting the run', async (t) => {
  t.mock.timers.enable({ apis: ['setInterval', 'setTimeout'] })
  const { host, guest, connect, peers, tick, recoveries, actions, statuses } = setup(t)
  const firstLink = await connect()
  const invite = host.code
  const world = createWorld(levels[0])
  world.deaths = 2
  host.publish({ level: 0, world, phase: 'play', events: [] })
  assert.equal(guest.read()!.world.deaths, 2)
  firstLink.close()
  assert.deepEqual(recoveries, [true, true])
  assert.deepEqual(actions, ['pause'])
  const stranger = new Link()
  stranger.peer = 'different-guest'
  stranger.label = firstLink.label
  peers[0].emit('connection', stranger)
  stranger.emit('open')
  assert.equal(host.reconnecting, true)
  for (const peer of peers) {
    peer.open = false
    peer.disconnected = true
  }
  tick(15000)
  t.mock.timers.tick(1000)
  assert.notEqual(peers[0].link, firstLink)
  for (const peer of peers) {
    peer.link.open = true
    peer.link.emit('open')
  }
  assert.equal(host.code, invite)
  assert.deepEqual(recoveries, [true, true, false, false])
  assert.deepEqual(
    statuses.filter((s) => s === 'connected'),
    ['connected', 'connected'],
  )
  host.publish({ level: 0, world, phase: 'pause', events: [] })
  assert.equal(guest.read()!.phase, 'pause')
  assert.equal(guest.read()!.world.deaths, 2)
  peers[0].link.close()
  tick(46000)
  t.mock.timers.tick(1000)
  assert.equal(host.status, 'disconnected')
  assert.equal(guest.status, 'disconnected')
})

test('optional relay uses short-lived credentials, validates browser origin and throttles requests', async (t) => {
  const original = process.env
  process.env = { ...original }
  t.after(() => {
    process.env = original
  })
  delete process.env.TURN_KEY_ID
  delete process.env.TURN_KEY_API_TOKEN
  const origin = 'https://game.example'
  const send = (from = origin, method = 'POST') =>
    ice.fetch(
      new Request(origin + '/api/ice', {
        method,
        headers: { origin: from, 'x-stuck-together': '1', 'x-vercel-forwarded-for': '203.0.113.50' },
      }),
    )
  assert.equal((await send()).status, 204)
  process.env.TURN_KEY_ID = 'example-id'
  process.env.TURN_KEY_API_TOKEN = 'example-secret'
  const iceServers = [{ urls: ['turns:example.com:443'], username: 'temporary', credential: 'temporary' }]
  const request = t.mock.method(globalThis, 'fetch', async (url: RequestInfo | URL, init?: RequestInit) => {
    assert.equal(
      url,
      'https://rtc.live.cloudflare.com/v1/turn/keys/example-id/credentials/generate-ice-servers',
    )
    assert.equal(new Headers(init?.headers).get('Authorization'), 'Bearer example-secret')
    assert.equal(JSON.parse(String(init?.body)).ttl, 7200)
    return Response.json({ iceServers, other: 'unrelated internal response data' })
  })
  assert.equal((await send('https://untrusted.example')).status, 403)
  assert.equal((await send(origin, 'GET')).status, 405)
  const result = await send()
  assert.equal(result.status, 200)
  assert.equal(result.headers.get('cache-control'), 'private, no-store')
  assert.deepEqual(await result.json(), { iceServers })
  for (let i = 0; i < 7; i++) assert.equal((await send()).status, 200)
  assert.equal((await send()).status, 429)
  assert.equal(request.mock.callCount(), 8)
})
