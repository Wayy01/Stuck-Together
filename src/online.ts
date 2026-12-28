import type { DataConnection, Peer } from 'peerjs'
import { levels } from './levels'
import type { GameEvent, Input, Player, World } from './types'

export interface Frame {
  level: number
  phase: 'play' | 'pause' | 'win'
  world: World
  events: GameEvent[]
}

export type RoomStatus = 'connecting' | 'waiting' | 'connected' | 'disconnected' | 'error'
export type RoomAction = 'pause' | 'resume' | 'retry' | 'next' | 'replay'
interface Handlers {
  onStatus: (status: RoomStatus, message: string) => void
  onAction?: (action: RoomAction) => void
  onReconnecting?: (active: boolean) => void
}

const prefix = 'stuck-together-v1-'
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const maxEvents = 48
const actions: RoomAction[] = ['pause', 'resume', 'retry', 'next', 'replay']
const effects: GameEvent['type'][] = [
  'jump',
  'land',
  'bounce',
  'launch',
  'star',
  'checkpoint',
  'death',
  'win',
  'pull',
  'crumble',
]

function code() {
  return Array.from(crypto.getRandomValues(new Uint8Array(6)), (n) => alphabet[n % 32]).join('')
}

async function getIceServers(): Promise<RTCIceServer[]> {
  const servers: RTCIceServer[] = [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun.cloudflare.com:3478' },
  ]
  const urls = import.meta.env.VITE_TURN_URL
  if (urls) {
    servers.push({
      urls,
      username: import.meta.env.VITE_TURN_USERNAME,
      credential: import.meta.env.VITE_TURN_CREDENTIAL,
    })
  } else if (import.meta.env.PROD) {
    try {
      const response = await fetch('/api/ice', {
        method: 'POST',
        headers: { 'X-Stuck-Together': '1' },
        signal: AbortSignal.timeout(5000),
      })
      if (response.status === 200) {
        const { iceServers } = await response.json()
        if (Array.isArray(iceServers) && iceServers.length) return iceServers
      }
    } catch {
      // Static hosts can still use direct WebRTC even without the optional API.
    }
  }
  return servers
}

async function createPeer(id: string) {
  // No signaling connection or WebRTC dependency is needed for couch co-op.
  const [{ Peer }, iceServers] = await Promise.all([import('peerjs'), getIceServers()])
  return new Peer(id, { config: { iceServers } })
}

const round = (n: number) => Math.round(n * 100) / 100

// The simulation also owns level data, collision caches, timers, etc. Only
// send display state. Static platform rectangles already exist on each end.
function encode({ level, phase, world: w }: Frame, events: GameEvent[], at: number) {
  const players = w.players.map(
    (p) =>
      [
        round(p.x),
        round(p.y),
        round(p.vx),
        round(p.vy),
        p.facing,
        p.grounded,
        p.anchored,
        round(p.charge),
      ] as const,
  )
  const platforms = w.platforms.map((p, i) =>
    levels[level].platforms[i].motion || p.crumble !== undefined
      ? ([round(p.x), round(p.y), p.active, p.crumble === undefined ? null : round(p.crumble)] as const)
      : p.active,
  )
  return {
    type: 'frame',
    at,
    level,
    phase,
    players,
    platforms,
    events,
    stars: w.stars,
    checkpoint: w.checkpoint,
    time: w.time,
    deaths: w.deaths,
    lavaY: round(w.lavaY),
    won: w.won,
  }
}

type Snapshot = ReturnType<typeof encode>
const finite = Number.isFinite
const flag = (v: unknown) => typeof v === 'boolean'

function decode(m: Snapshot): Frame | null {
  const { level, phase, stars, time, checkpoint, deaths, lavaY, won, events } = m
  if (!Number.isInteger(level)) return null
  const map = levels[level]
  if (
    !map ||
    !['play', 'pause', 'win'].includes(phase) ||
    !finite(m.at) ||
    !finite(time) ||
    !finite(lavaY) ||
    !flag(won) ||
    !Number.isInteger(checkpoint) ||
    checkpoint < -1 ||
    checkpoint >= map.checkpoints.length ||
    !Number.isInteger(deaths) ||
    deaths < 0 ||
    !Array.isArray(stars) ||
    stars.length !== map.stars.length ||
    !stars.every(flag) ||
    !Array.isArray(m.players) ||
    m.players.length !== 2 ||
    !Array.isArray(m.platforms) ||
    m.platforms.length !== map.platforms.length ||
    !Array.isArray(events) ||
    events.length > maxEvents ||
    !events.every(
      (e) =>
        e &&
        effects.includes(e.type) &&
        finite(e.x) &&
        finite(e.y) &&
        (e.player === undefined || e.player === 0 || e.player === 1),
    )
  )
    return null

  const players: Player[] = []
  for (const p of m.players) {
    if (
      !Array.isArray(p) ||
      p.length !== 8 ||
      !p.slice(0, 4).every(finite) ||
      (p[4] !== -1 && p[4] !== 1) ||
      !flag(p[5]) ||
      !flag(p[6]) ||
      !finite(p[7])
    )
      return null
    const [x, y, vx, vy, facing, grounded, anchored, charge] = p
    players.push({ x, y, vx, vy, facing, grounded, anchored, charge })
  }
  const platforms: World['platforms'] = []
  for (let i = 0; i < m.platforms.length; i++) {
    const p = m.platforms[i]
    const { x, y, w, h, motion } = map.platforms[i]
    if (typeof p === 'boolean' && !motion) platforms.push({ x, y, w, h, active: p })
    else if (
      Array.isArray(p) &&
      finite(p[0]) &&
      finite(p[1]) &&
      flag(p[2]) &&
      (p[3] === null || finite(p[3]))
    ) {
      platforms.push({ x: p[0], y: p[1], w, h, active: p[2], crumble: p[3] ?? undefined })
    } else return null
  }
  return {
    level,
    phase,
    events,
    world: { players: [players[0], players[1]], platforms, stars, time, checkpoint, deaths, lavaY, won },
  }
}

// Interpolate display coordinates only. The guest never decides a collision,
// collection, death or level transition. Snap to the new state at discontinuities.
function interpolate(a: World, b: World, t: number): World {
  const mix = (x: number, y: number) => x + (y - x) * t
  const player = (p: Player, q: Player) => ({
    ...p,
    x: mix(p.x, q.x),
    y: mix(p.y, q.y),
    charge: mix(p.charge, q.charge),
  })
  return {
    ...a,
    time: mix(a.time, b.time),
    lavaY: mix(a.lavaY, b.lavaY),
    players: [player(a.players[0], b.players[0]), player(a.players[1], b.players[1])],
    platforms: a.platforms.map((p, i) => {
      const q = b.platforms[i]
      return p.x === q.x && p.y === q.y ? p : { ...p, x: mix(p.x, q.x), y: mix(p.y, q.y) }
    }),
  }
}

class Playback {
  private frames: (Frame & { at: number })[] = []
  private offset = Infinity
  private delay = 25
  private events: GameEvent[] = []

  push(frame: Frame, at: number) {
    const last = this.frames.at(-1)
    if (last && at < last.at) return
    if (last && last.level !== frame.level) this.events = []
    if (
      !last ||
      last.level !== frame.level ||
      last.phase !== frame.phase ||
      last.world.deaths !== frame.world.deaths ||
      last.world.time > frame.world.time ||
      at - last.at > 150 ||
      frame.phase !== 'play'
    ) {
      this.frames = []
      this.offset = Infinity
      this.delay = 25
    } else {
      this.delay += (Math.min(50, Math.max(25, (at - last.at) * 1.25)) - this.delay) * 0.1
    }
    // The two performance clocks have unrelated origins. Follow their minimum
    // observed difference with a slow correction for sustained latency changes.
    this.offset = Math.min(performance.now() - at, this.offset + 0.25)
    this.frames.push({ ...frame, at })
    if (this.frames.length > 8) this.frames.shift()
    this.events.push(...frame.events)
    if (this.events.length > maxEvents) this.events.splice(0, this.events.length - maxEvents)
  }

  read(): Frame | null {
    const target = performance.now() - this.offset - this.delay
    while (this.frames.length > 1 && this.frames[1].at <= target) this.frames.shift()
    const [a, b] = this.frames
    if (!a) return null
    const world =
      b && target > a.at ? interpolate(a.world, b.world, (target - a.at) / (b.at - a.at)) : a.world
    const events = this.events
    this.events = []
    return { level: a.level, phase: a.phase, world, events }
  }
}

export class OnlineRoom {
  role: 'host' | 'guest' = 'host'
  code = ''
  status: RoomStatus = 'disconnected'
  ping = 0

  private epoch = 0
  private peer?: Peer
  private partner?: string
  private link?: DataConnection
  private timeout?: ReturnType<typeof setTimeout>
  private heartbeat?: ReturnType<typeof setInterval>
  private lastHeard = 0
  private lastInput = -Infinity
  private lastSignal = 0
  private lostAt?: number
  private mask = 0
  private inputs: number[] = []
  private events: GameEvent[] = []
  private playback = new Playback()
  private lastFrame = -Infinity
  private scene = ''

  constructor(
    private handlers: Handlers,
    private makePeer = createPeer,
  ) {}

  get reconnecting() {
    return this.lostAt !== undefined
  }

  host() {
    void this.start('host', code())
  }
  join(invite: string) {
    void this.start('guest', invite.toUpperCase().replace(/[\s-]/g, ''))
  }

  close() {
    this.epoch++
    clearTimeout(this.timeout)
    clearInterval(this.heartbeat)
    const peer = this.peer
    const link = this.link
    this.link = undefined
    this.peer = undefined
    this.partner = undefined
    if (link?.open) link.send({ type: 'leave' })
    peer?.destroy()
    this.status = 'disconnected'
    this.lostAt = undefined
    this.scene = ''
    this.events = []
    this.playback = new Playback()
    this.lastInput = this.lastFrame = -Infinity
    this.ping = this.mask = 0
    this.inputs = []
  }

  private notify(status: RoomStatus, message: string) {
    this.status = status
    this.handlers.onStatus(status, message)
  }

  private end(message: string) {
    const started = this.status === 'connected'
    this.close()
    this.notify(started ? 'disconnected' : 'error', message)
  }

  private async start(role: OnlineRoom['role'], invite: string, attempts = 0) {
    this.close()
    this.role = role
    this.code = invite
    if (invite.length !== 6 || [...invite].some((c) => !alphabet.includes(c))) {
      this.end('Enter the six characters from your partner’s room.')
      return
    }
    const epoch = this.epoch
    this.timeout = setTimeout(() => this.end('Couldn’t join. Check the room code and your network.'), 30000)
    this.notify('connecting', role === 'host' ? 'Creating room…' : 'Joining room…')
    const id = prefix + (role === 'host' ? invite : 'guest-' + code() + code())
    try {
      const peer = await this.makePeer(id)
      if (this.epoch !== epoch) return peer.destroy()
      this.peer = peer
      this.heartbeat = setInterval(() => this.maintain(), 1000)
      peer.on('open', () => {
        if (this.peer !== peer) return
        this.lastSignal = performance.now()
        if (role === 'guest') this.dial()
        else if (this.status !== 'connected') {
          clearTimeout(this.timeout)
          this.notify('waiting', 'Waiting for your partner…')
        }
      })
      peer.on('connection', (link) => {
        // A sleeping tab can receive several offers together on wake. Accept
        // the latest offer from the same guest, keeping their seat reserved.
        const reservedFor = this.partner ?? this.link?.peer
        if (
          this.peer !== peer ||
          role !== 'host' ||
          link.label !== prefix ||
          (reservedFor && link.peer !== reservedFor)
        ) {
          link.close()
          return
        }
        if (this.link) this.dropLink()
        this.attach(link)
      })
      peer.on('error', (error) => {
        if (this.peer !== peer) return
        if (error.type === 'peer-unavailable' && role === 'guest' && !this.link?.open) {
          // A phone may briefly suspend the host’s tab while sharing the invite.
          this.dropLink()
          if (this.status === 'connecting')
            this.notify('connecting', 'Waiting for the host. Check your code…')
        } else if (this.status === 'connected' || this.status === 'waiting') {
          // The heartbeat retries signaling. An established data channel can
          // keep playing through a PeerServer outage.
          return
        } else if (error.type === 'unavailable-id' && attempts < 3) {
          void this.start(role, role === 'host' ? code() : invite, attempts + 1)
        } else if (error.type === 'browser-incompatible')
          this.end('This browser doesn’t support WebRTC. Try another browser.')
        else this.end('Couldn’t reach your partner. Check your network and try again.')
      })
      peer.on('close', () => {
        if (this.peer === peer) this.end('The room closed. Start a new one to reconnect.')
      })
    } catch {
      if (epoch === this.epoch) this.end('Couldn’t start online play. Check your network and try again.')
    }
  }

  private dial() {
    if (!this.peer?.open || this.link || this.role !== 'guest') return
    try {
      const link = this.peer.connect(prefix + this.code, {
        reliable: true,
        serialization: 'json',
        label: prefix,
      })
      if (link) this.attach(link)
    } catch {
      this.end('Couldn’t open a WebRTC connection. Try another browser or network.')
    }
  }

  private attach(link: DataConnection) {
    this.link = link
    this.lastHeard = performance.now()
    link.on('open', () => {
      if (this.link !== link) return
      clearTimeout(this.timeout)
      this.lastHeard = performance.now()
      this.partner = link.peer
      if (this.status === 'connected') this.recover(false)
      else this.notify('connected', 'Partner connected!')
    })
    link.on('data', (packet) => {
      if (this.link === link && this.status === 'connected') this.receive(packet)
    })
    const lost = () => {
      if (this.link === link) this.dropLink()
    }
    link.on('close', lost)
    link.on('error', lost)
  }

  private dropLink() {
    const link = this.link
    this.link = undefined
    link?.close()
    if (this.status === 'connected') this.recover(true)
  }

  private recover(active: boolean) {
    if (active === this.reconnecting) return
    this.lostAt = active ? performance.now() : undefined
    this.inputs = []
    this.mask = 0
    this.lastInput = this.lastFrame = -Infinity
    if (active && this.role === 'host') this.handlers.onAction?.('pause')
    this.handlers.onReconnecting?.(active)
  }

  private maintain() {
    const now = performance.now()
    const peer = this.peer
    if (!peer) return
    if (peer.open) this.lastSignal = now
    if (
      (this.lostAt !== undefined && now - this.lostAt > 45000) ||
      (this.status === 'waiting' && now - this.lastSignal > 60000)
    ) {
      this.end('Lost connection. Create a room to reconnect.')
      return
    }
    if (peer.disconnected && !peer.destroyed) peer.reconnect()
    if (this.link?.open) {
      // Give backgrounded tabs a chance to wake up on the existing path.
      const silence = now - this.lastHeard
      if (silence > 3000) this.recover(true)
      if (silence > 10000) this.dropLink()
      else this.send({ type: 'ping', at: now })
    } else if (this.link && now - this.lastHeard > 13000) {
      this.dropLink()
    }
    this.dial()
  }

  private send(packet: unknown) {
    if (this.link?.open) this.link.send(packet)
  }

  private receive(packet: unknown) {
    if (!packet || typeof packet !== 'object' || !('type' in packet)) return
    const now = performance.now()
    this.lastHeard = now
    if (packet.type === 'leave') {
      this.end('Your partner left the room.')
      return
    }
    this.recover(false)
    if (packet.type === 'ping' && 'at' in packet && finite(packet.at)) {
      this.send({ type: 'pong', at: packet.at })
    } else if (packet.type === 'pong' && 'at' in packet && typeof packet.at === 'number') {
      this.ping = Math.round(Math.max(0, now - packet.at))
    } else if (this.role === 'guest' && packet.type === 'frame') {
      const snapshot = packet as Snapshot
      const frame = decode(snapshot)
      if (frame) this.playback.push(frame, snapshot.at)
    } else if (this.role === 'host' && packet.type === 'input' && 'mask' in packet) {
      const mask = packet.mask
      if (typeof mask !== 'number' || !Number.isInteger(mask) || mask < 0 || mask > 15) return
      // A press and release may arrive between two physics ticks. Deliver both.
      if (mask !== (this.inputs.at(-1) ?? this.mask)) this.inputs.push(mask)
      if (this.inputs.length > 8) this.inputs.shift()
      this.lastInput = now
    } else if (this.role === 'host' && packet.type === 'action' && 'action' in packet) {
      const action = packet.action as RoomAction
      if (actions.includes(action)) this.handlers.onAction?.(action)
    }
  }

  remoteInput(): Input {
    if (performance.now() - this.lastInput > 400) {
      this.mask = 0
      this.inputs = []
    }
    this.mask = this.inputs.shift() ?? this.mask
    const m = this.mask
    return { left: !!(m & 1), right: !!(m & 2), jump: !!(m & 4), pull: !!(m & 8) }
  }

  sendInput(input: Input) {
    if (this.role !== 'guest' || this.status !== 'connected' || this.reconnecting) return
    const mask = +input.left | (+input.right << 1) | (+input.jump << 2) | (+input.pull << 3)
    const now = performance.now()
    if (mask === this.mask && now - this.lastInput < 80) return
    this.mask = mask
    this.lastInput = now
    this.send({ type: 'input', mask })
  }

  request(action: RoomAction) {
    if (this.role === 'guest' && !this.reconnecting) this.send({ type: 'action', action })
  }

  publish(frame: Frame) {
    if (this.role !== 'host' || !this.link?.open || this.reconnecting) return
    const scene = frame.level + frame.phase
    const now = performance.now()
    if (this.scene && scene !== this.scene) {
      this.mask = this.inputs.at(-1) ?? this.mask
      this.inputs = []
    }
    this.events.push(...frame.events)
    if (this.events.length > maxEvents) this.events.splice(0, this.events.length - maxEvents)
    // Prefer a fresh snapshot over piling up obsolete ones on congested links.
    if (this.link.dataChannel.bufferedAmount > 4096) return
    if (scene === this.scene && now - this.lastFrame < (frame.phase === 'play' ? 15 : 250)) return
    this.send(encode(frame, this.events, now))
    this.lastFrame = now
    this.scene = scene
    this.events = []
  }

  read(): Frame | null {
    return this.playback.read()
  }
}
