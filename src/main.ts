import '@fontsource/fredoka/latin-600.css'
import '@fontsource/fredoka/latin-700.css'
import '@fontsource/nunito/latin-800.css'
import './style.css'
import { Controls, idle } from './input'
import { GameAudio } from './audio'
import { Renderer } from './renderer'
import { levels } from './levels'
import { levelsPerRegion, regions } from './regions'
import { createWorld, respawn, step, type Simulation } from './physics'
import { OnlineRoom, type Frame, type RoomAction, type RoomStatus } from './online'
import { icon, type Icon } from './icons'
import type { GameEvent, World } from './types'

const $ = <T extends HTMLElement = HTMLElement>(selector: string) => document.querySelector<T>(selector)!
const scene = $<HTMLCanvasElement>('#scene')
const touch = $('#touch'),
  hud = $('#hud'),
  overlay = $('#overlay'),
  home = $('#home')
const renderer = new Renderer(scene),
  sound = new GameAudio(),
  controls = new Controls(touch)
const invite = new URL(location.href).searchParams.get('room')?.toUpperCase() ?? ''
const inviteValid = /^[A-HJ-NP-Z2-9]{6}$/.test(invite)
const storageKey = 'stuck-together:1'
type Best = { stars: number; time: number }
const prefs = {
  muted: false,
  music: true,
  sfx: true,
  touch: matchMedia('(any-pointer:coarse)').matches || navigator.maxTouchPoints > 0 || innerWidth <= 580,
  reduced: matchMedia('(prefers-reduced-motion: reduce)').matches,
  current: 0,
  scores: {} as Record<number, Best>,
}
try {
  const stored = JSON.parse(localStorage.getItem(storageKey) ?? '{}')
  for (const k of ['muted', 'music', 'sfx', 'touch', 'reduced'] as const)
    if (typeof stored[k] === 'boolean') prefs[k] = stored[k]
  if (Number.isInteger(stored.current) && levels[stored.current]) prefs.current = stored.current
  if (stored.scores && typeof stored.scores === 'object') prefs.scores = stored.scores
} catch {
  /* Storage can be unavailable in private browsing. */
}
function save() {
  try {
    localStorage.setItem(storageKey, JSON.stringify(prefs))
  } catch {
    /* Play without persistence. */
  }
}
const clock = (t: number) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
const button = (action: string, name: Icon, text: string, cls = '') =>
  `<button class="btn ${cls}" data-act="${action}">${icon(name)}<span>${text}</span></button>`
const circle = (action: string, name: Icon, text: string) =>
  `<button class="circle" data-act="${action}" title="${text}" aria-label="${text}">${icon(name)}</button>`
const stars = (count: number) =>
  [0, 1, 2].map((i) => `<i class="${i < count ? 'lit' : ''}">${icon('star')}</i>`).join('')
const keys = (i: number) =>
  i === 0
    ? '<kbd>A</kbd><kbd>D</kbd> <kbd>W</kbd> <kbd>S</kbd>'
    : '<kbd>←</kbd><kbd>→</kbd> <kbd>↑</kbd> <kbd>↓</kbd>'
const onlineLink = () => {
  const url = new URL(location.pathname, location.origin)
  url.searchParams.set('room', room.code)
  return url.href
}
let phase: Frame['phase'] | 'home' = 'home'
let panel = ''
let lastPanel = ''
let mapPage = 0
let mapMode: 'local' | 'online' = 'local'
let selected = prefs.current
let mode: 'host' | 'guest' | 'local' = 'local'
let sim: Simulation | undefined
let world: World | undefined
let bank = 0
let current = 0
let winAt = 0
let noticeTimer = 0
let hudCount = -1
let session = false
let hudTime = ''
let hudRole = ''
let pendingEvents: GameEvent[] = []
let retryRoom = ''
const room = new OnlineRoom({
  onStatus: statusChanged,
  onAction: command,
  onReconnecting: (active) => {
    if (active) toast('Reconnecting…', 46000)
    else toast('Partner reconnected!')
  },
})

function applyPreferences() {
  sound.muted = prefs.muted
  sound.soundtrack = prefs.music
  sound.sfx = prefs.sfx
  sound.sync()
  document.body.classList.toggle('reduced', prefs.reduced)
  renderer.reduced = prefs.reduced
  renderer.touch = prefs.touch
  $('#tools').innerHTML =
    circle('mute', prefs.muted ? 'mute' : 'sound', prefs.muted ? 'Unmute' : 'Mute') +
    circle('settings', 'settings', 'Settings')
  touch.hidden = !prefs.touch || phase !== 'play'
  save()
}
function toast(message: string, duration = 2000) {
  const el = $('#notice')
  clearTimeout(noticeTimer)
  el.textContent = message
  el.classList.toggle('shown', !!message)
  noticeTimer = window.setTimeout(() => {
    el.classList.remove('shown')
    el.textContent = ''
  }, duration)
}
function initHome() {
  $('.menu').innerHTML =
    button('local', 'play', 'Play Local', 'primary') +
    button('online', 'globe', 'Play Online') +
    button('levels', 'map', 'Level Select')
  $('#guide').innerHTML = icon('game') + 'How to Play'
  $('#breeze').innerHTML = Array.from(
    { length: 14 },
    (_, i) =>
      `<i style="left:${(i * 31 + 9) % 98}%;top:${(i * 17 + 7) % 97}%;animation-delay:-${i * 1.7}s;animation-duration:${5 + (i % 7)}s"></i>`,
  ).join('')
  applyPreferences()
  if (inviteValid) {
    retryRoom = invite
    show(
      'invite',
      'Play Together',
      `<p>Join your partner as <strong class="pink">Player 2</strong> in room <b>${invite}</b>.</p>` +
        button('join-invite', 'play', 'Join Game', 'primary'),
    )
  }
}
function hidePanel() {
  overlay.hidden = true
  overlay.innerHTML = ''
  home.inert = false
  hud.inert = false
  panel = ''
  touch.hidden = phase !== 'play' || !prefs.touch
}
function show(id: string, title: string, content: string, close = 'back') {
  panel = id
  home.inert = true
  hud.inert = true
  touch.hidden = true
  overlay.hidden = false
  overlay.innerHTML = `<section role="dialog" aria-modal="true" aria-labelledby="title" class="panel ${id}">${close ? circle(close, 'close', 'Close') : ''}
      <h2 id="title">${title}</h2>${content}</section>`
}
function showSettings() {
  const rows = [
    ['music', 'Music'],
    ['sfx', 'Sound effects'],
    ['touch', 'Touch controls'],
    ['reduced', 'Reduced motion'],
  ] as const
  show(
    'settings',
    'Settings',
    `<div class="options">${rows
      .map(
        ([k, label]) => `
    <button role="switch" aria-checked="${prefs[k]}" data-act="toggle-${k}">${label}<i></i></button>`,
      )
      .join('')}</div>` +
      (document.fullscreenEnabled
        ? button('full', 'full', document.fullscreenElement ? 'Exit Fullscreen' : 'Fullscreen')
        : '') +
      (prefs.muted ? button('mute', 'sound', 'Unmute') : ''),
  )
}
function guide() {
  show(
    'guide-panel',
    'How to Play',
    `
    <p>Reach the checkered flag together. Collect three stars along the way!</p>
    <div class="controls-table">
      <div></div><b>Move</b><b>Jump</b><b>Pull</b>
      <b class="blue">P1 · Boy</b><div><kbd>A</kbd><kbd>D</kbd></div><kbd>W</kbd><kbd>S</kbd>
      <b class="pink">P2 · Girl</b><div><kbd>←</kbd><kbd>→</kbd></div><kbd>↑</kbd><kbd>↓</kbd>
    </div>
    <div class="lessons">
      <p><b>Jump</b> over your partner to switch sides. Hold for height and steer in the air to swing.</p>
      <p><b>Rescue</b> a dangling partner by holding Pull on solid ground.</p>
      <p><b>Launch</b> from the same ledge. Hold Pull until charged, then release. Your partner steers!</p>
      <p><b>Online</b> lets you use either set of keys. Touch uses ${icon('jump')} to jump and ${icon('pull')} to pull.</p>
      <p><b>Controllers</b> use the stick, A to jump and X to pull. One pad controls P2 locally.</p>
    </div>`,
  )
}
function showRegions() {
  const cards = regions.map(({ name }, i) => {
    const start = i * levelsPerRegion
    const end = start + levelsPerRegion
    let collected = 0
    for (let j = start; j < end; j++) collected += prefs.scores[j]?.stars ?? 0
    return `<button data-act="region-${i}" aria-pressed="${mapPage === i}"
      style="--sky:${(100 * i) / (regions.length - 1)}%">
      <strong>${name}</strong>
      <small>${start + 1}–${end}<span>${icon('star')}${collected}/${levelsPerRegion * 3}</span></small>
    </button>`
  })
  show(
    'region-picker',
    'Regions',
    `<div class="region-grid" style="--rows:${regions.length}">${cards.join('')}</div>`,
  )
  $(`[data-act="region-${mapPage}"]`).focus()
}
function showMap() {
  const start = mapPage * levelsPerRegion
  const collected = levels.reduce((sum, _, i) => sum + (prefs.scores[i]?.stars ?? 0), 0)
  const nodes = levels
    .slice(start, start + levelsPerRegion)
    .map((l, j) => {
      const n = start + j,
        best = prefs.scores[n]
      return `<button data-act="stage-${n}" class="node ${n === selected ? 'here' : ''}" aria-label="Level ${n + 1} ${l.name}">
    <strong>${n + 1}</strong><span>${l.name}</span><span class="stars">${stars(best?.stars ?? 0)}</span>
    ${best ? `<small>${icon('time')}${clock(best.time)}</small>` : ''}</button>`
    })
    .join('')
  show(
    'map-panel',
    'Level Select',
    `
    <div class="modes"><button data-act="map-local" aria-pressed="${mapMode === 'local'}">Local</button>
    <button data-act="map-online" aria-pressed="${mapMode === 'online'}">Online</button></div>
    <div class="land" style="background-image:url('/${regions[mapPage].art}.webp')">
    <h3>${circle('prev-region', 'left', 'Previous region')}${regions[mapPage].name}${circle('next-region', 'right', 'Next region')}</h3>
    <div class="nodes"><svg viewBox="0 0 600 100" preserveAspectRatio="none" aria-hidden="true"><path d="M75 68 Q130 0 225 26 T375 68 Q460 90 525 26"/></svg>${nodes}</div></div>
    <div class="map-footer">
      <button data-act="regions">${icon('map')} All Regions <span>${mapPage + 1}/${regions.length}</span></button>
      <span aria-label="${collected} of ${levels.length * 3} stars">${icon('star')}${collected}/${levels.length * 3}</span>
    </div>`,
  )
}
function online() {
  room.close()
  session = false
  show(
    'online',
    'Play Online',
    `
    <p>Create a room and send your partner the invite link.</p>
    <button class="select-level" data-act="online-level">${icon('map')} ${selected + 1}. ${levels[selected].name}${icon('right')}</button>
    ${button('host', 'globe', 'Create Room', 'primary')}
    <div class="or">or join a room</div>
    <form id="join-form"><input type="text" aria-label="Room code" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="Room code" maxlength="6" value="${retryRoom}"><button class="btn" type="submit">Join</button></form>`,
  )
}
function statusChanged(status: RoomStatus, message: string) {
  if (status === 'connected') {
    if (room.role === 'host') start(selected, 'host')
    else show('lobby', 'Connected!', '<p>Waiting for the game…</p>')
    return
  }
  if (status === 'waiting') {
    show(
      'lobby',
      'Invite Player 2',
      `
      <p>${['localhost', '127.0.0.1', '[::1]'].includes(location.hostname) ? 'This link works on this device only. Use the room code on another device with the game open.' : 'Send this link to your partner on any phone or computer. Keep this room open.'}</p>
      <input class="share-link" aria-label="Invite link" readonly value="${onlineLink()}">
      ${button('copy', 'copy', 'Copy Invite Link', 'primary')}
      ${typeof navigator.share === 'function' ? button('share', 'globe', 'Share Link') : ''}
      <p class="room-label">Room code <strong>${room.code}</strong></p>
      <p class="waiting"></p>`,
    )
    $('.waiting').textContent = message
  } else if (status === 'connecting') {
    show(
      'lobby',
      room.role === 'host' ? 'Creating Room' : 'Joining Room',
      '<div class="loading"></div><p class="waiting"></p>',
    )
    $('.waiting').textContent = message
  } else {
    const wasPlaying = session
    retryRoom = room.role === 'guest' && /^[A-Z2-9]{6}$/.test(room.code) ? room.code : ''
    toHome()
    show(
      'failed',
      wasPlaying ? 'Connection Lost' : 'Couldn’t Connect',
      '<p class="error"></p>' + button('online', 'globe', 'Try Again', 'primary'),
    )
    $('.error').textContent = message
  }
}
function toHome() {
  room.close()
  session = false
  mode = 'local'
  phase = 'home'
  sim = world = undefined
  scene.hidden = hud.hidden = true
  home.hidden = false
  controls.clear()
  hidePanel()
  lastPanel = ''
  toast('')
  if (location.search) history.replaceState(null, '', location.pathname)
}
function buildHud() {
  const l = levels[current]
  const hints =
    mode === 'local'
      ? `<span class="blue">P1 ${keys(0)}</span><span class="pink">P2 ${keys(1)}</span>`
      : `<span class="${mode === 'host' ? 'blue' : 'pink'}">P${mode === 'host' ? 1 : 2} ${keys(0)}</span>`
  hud.innerHTML = `<div class="level"><strong>${current + 1}</strong><span>${l.name}</span><div class="stars"></div></div>
    <div class="hud-time">${icon('time')}<span></span></div><div class="network"></div>
    <div class="corner">${circle('retry', 'restart', 'Restart from checkpoint (R)')}${circle('pause', 'pause', 'Pause (Esc)')}</div>
    <div class="hints">${hints}<small>Move · Jump · Pull</small></div>`
  hudCount = -1
  hudTime = hudRole = ''
  controls.showTouch(mode)
}
function updateHud(w: World) {
  const n = w.stars.filter(Boolean).length
  if (n !== hudCount) {
    $('.level .stars').innerHTML = stars(n)
    hudCount = n
  }
  const stamp = clock(w.time)
  if (stamp !== hudTime) {
    $('.hud-time span').textContent = stamp
    hudTime = stamp
  }
  if (mode !== 'local') {
    const text = (mode === 'host' ? 'P1' : 'P2') + (room.ping ? ' · ' + room.ping + ' ms' : '')
    if (hudRole !== text) {
      $('.network').textContent = text
      hudRole = text
    }
  }
  const hints = $('.hints')
  const hidden = prefs.touch || w.time > 9 || current !== 0 || controls.padCount >= 2
  if (hints.hidden !== hidden) hints.hidden = hidden
}
function start(n: number, playMode: typeof mode) {
  mode = playMode
  phase = 'play'
  session = true
  current = selected = n
  prefs.current = n
  save()
  bank = 0
  pendingEvents = []
  sim = mode === 'guest' ? undefined : createWorld(levels[n])
  world = sim
  home.hidden = true
  scene.hidden = hud.hidden = false
  renderer.reset()
  controls.clear()
  hidePanel()
  buildHud()
  if (mode !== 'local') toast(mode === 'host' ? 'You’re Player 1 · Blue' : 'You’re Player 2 · Pink', 2600)
}
function pause() {
  phase = 'pause'
  controls.clear()
  show(
    'pause',
    'Paused',
    button('resume', 'play', 'Resume', 'primary') +
      button('retry', 'restart', 'Checkpoint') +
      button('guide', 'game', 'How to Play') +
      button('settings', 'settings', 'Settings') +
      button('home', 'home', mode === 'local' ? 'Main Menu' : 'Leave Room'),
    'resume',
  )
}
function win() {
  phase = 'win'
  controls.clear()
  touch.hidden = true
  const best = prefs.scores[current]
  prefs.scores[current] = {
    time: Math.min(world!.time, best?.time ?? Infinity),
    stars: Math.max(best?.stars ?? 0, world!.stars.filter(Boolean).length),
  }
  prefs.current = selected = (current + 1) % levels.length
  save()
  winAt = performance.now() + 620
}
function winPanel() {
  const last = current === levels.length - 1
  show(
    'win',
    last ? 'Summit Reached!' : 'Level Clear!',
    `
    <p>${levels[current].name}</p><div class="stars big">${stars(world!.stars.filter(Boolean).length)}</div>
    <p class="stats">${icon('time')}${clock(world!.time)} <span>·</span> ${world!.deaths} ${world!.deaths === 1 ? 'retry' : 'retries'}</p>
    ${last ? '<p>You made it to the top together!</p>' : ''}
    ${button('next', 'play', last ? 'Play Again' : 'Next Level', 'primary')}
    ${button('replay', 'restart', 'Replay Level')}${button('home', 'home', 'Main Menu')}`,
    '',
  )
}
function command(action: RoomAction) {
  if (!session || (room.reconnecting && action !== 'pause')) return
  if (mode === 'guest') {
    room.request(action)
    return
  }
  if (action === 'pause' && phase === 'play') pause()
  else if (action === 'resume' && phase === 'pause') {
    phase = 'play'
    hidePanel()
    controls.clear()
  } else if (action === 'retry' && sim && phase !== 'win') {
    respawn(sim)
    pendingEvents.push({ type: 'death', ...levels[current].spawn[0] })
    controls.clear()
    phase = 'play'
    hidePanel()
  } else if (phase === 'win' && (action === 'next' || action === 'replay'))
    start(action === 'next' ? (current + 1) % levels.length : current, mode)
}

function back() {
  if (panel === 'win') return
  if (panel === 'pause') {
    command('resume')
    return
  }
  if (panel === 'lobby') {
    online()
    return
  }
  if (panel === 'region-picker') {
    showMap()
    $('[data-act="regions"]').focus()
    return
  }
  if (panel === 'map-panel' && lastPanel === 'online') {
    online()
    return
  }
  if (phase === 'pause') {
    pause()
    return
  }
  if (panel === 'invite') history.replaceState(null, '', location.pathname)
  hidePanel()
}
function act(action: string) {
  if (action.startsWith('toggle-')) {
    const k = action.slice(7) as 'music' | 'sfx' | 'touch' | 'reduced'
    prefs[k] = !prefs[k]
    if ((k === 'music' || k === 'sfx') && prefs[k]) prefs.muted = false
    applyPreferences()
    showSettings()
    $(`[data-act="${action}"]`).focus()
    return
  }
  if (action.startsWith('stage-')) {
    selected = Number(action.slice(6))
    if (mapMode === 'online') online()
    else start(selected, 'local')
    return
  }
  if (action.startsWith('region-')) {
    mapPage = Number(action.slice(7))
    showMap()
    $(`[data-act="stage-${mapPage * levelsPerRegion}"]`).focus()
    return
  }
  switch (action) {
    case 'back':
      back()
      break
    case 'guide':
      guide()
      break
    case 'online':
      selected = prefs.current
      online()
      break
    case 'host':
      room.host()
      break
    case 'join-invite':
      room.join(retryRoom)
      break
    case 'share':
      void navigator
        .share({ title: 'Stuck Together', text: 'Join me in Stuck Together!', url: onlineLink() })
        .catch(() => {})
      break
    case 'copy': {
      const fallback = () => {
        const field = $<HTMLInputElement>('.share-link')
        if (!field) return
        field.select()
        try {
          toast(document.execCommand('copy') ? 'Invite link copied!' : 'Select and copy the link above')
        } catch {
          toast('Select and copy the link above')
        }
      }
      if (navigator.clipboard?.writeText)
        void navigator.clipboard.writeText(onlineLink()).then(() => toast('Invite link copied!'), fallback)
      else fallback()
      break
    }
    case 'mute':
      prefs.muted = !prefs.muted
      if (!prefs.muted && !prefs.music && !prefs.sfx) prefs.sfx = prefs.music = true
      applyPreferences()
      if (panel === 'settings') showSettings()
      break
    case 'settings':
      showSettings()
      break
    case 'full':
      void (
        document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()
      ).catch(() => toast('Fullscreen unavailable'))
      break
    case 'levels':
    case 'online-level':
      lastPanel = panel
      if (action === 'levels') selected = prefs.current
      mapMode = action === 'levels' ? 'local' : 'online'
      mapPage = levels[selected].region
      showMap()
      break
    case 'map-local':
    case 'map-online':
      mapMode = action === 'map-local' ? 'local' : 'online'
      showMap()
      break
    case 'regions':
      showRegions()
      break
    case 'next-region':
    case 'prev-region':
      mapPage = (mapPage + (action === 'next-region' ? 1 : regions.length - 1)) % regions.length
      showMap()
      break
    case 'local':
      start(prefs.current, 'local')
      break
    case 'pause':
    case 'resume':
    case 'retry':
    case 'next':
    case 'replay':
      command(action)
      break
    case 'home':
      toHome()
      break
  }
}
function menuKey(key: string) {
  if (key === 'Escape') {
    if (panel) back()
    else if (phase === 'play') command('pause')
    return
  }
  if (phase === 'play') return
  const buttons = Array.from((panel ? overlay : home).querySelectorAll<HTMLButtonElement>('button'))
  const main = buttons.find((b) => b.classList.contains('primary')) ?? buttons[0]
  if (key === 'Enter') {
    const target = document.activeElement as HTMLButtonElement
    if (buttons.includes(target)) target.click()
    else main?.click()
  } else if (key.startsWith('Arrow')) {
    const dir = key === 'ArrowUp' || key === 'ArrowLeft' ? -1 : 1
    const idx = buttons.indexOf(document.activeElement as HTMLButtonElement)
    const next = idx < 0 ? main : buttons[(idx + dir + buttons.length) % buttons.length]
    next?.focus()
  }
}
document.addEventListener('click', (e) => {
  const target = e.target as HTMLElement
  if (target === overlay) {
    back()
    return
  }
  const action = target.closest<HTMLElement>('[data-act]')?.dataset.act
  if (!action) return
  sound.sound('click')
  act(action)
})
document.addEventListener('submit', (e) => {
  e.preventDefault()
  if (panel === 'online') room.join($<HTMLInputElement>('#join-form input').value.trim())
})
document.addEventListener('fullscreenchange', () => {
  if (panel === 'settings') showSettings()
})
screen.orientation?.addEventListener('change', () => controls.clear())
window.addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey) return
  if (e.target instanceof HTMLInputElement && e.code !== 'Escape') return
  if (e.code.startsWith('Arrow') || ['Enter', 'Escape', 'Space'].includes(e.code)) e.preventDefault()
  if (e.repeat) return
  if (e.code === 'KeyR' && phase === 'play') command('retry')
  else if (e.code === 'Space' && document.activeElement instanceof HTMLButtonElement)
    document.activeElement.click()
  else menuKey(e.code)
})
window.addEventListener('blur', () => {
  controls.clear()
  if (mode === 'local' && phase === 'play') command('pause')
})
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    controls.clear()
    if (phase === 'play') command('pause')
  }
})
window.addEventListener('pagehide', () => room.close())
window.addEventListener('pageshow', (e) => {
  if (e.persisted && mode !== 'local') toHome()
})
window.addEventListener('contextmenu', (e) => {
  if (phase === 'play') e.preventDefault()
})
function receive(frame: Frame) {
  if (!session || current !== frame.level || (phase === 'win' && frame.phase === 'play'))
    start(frame.level, 'guest')
  world = frame.world
  pendingEvents.push(...frame.events)
  if (frame.phase !== phase) {
    if (frame.phase === 'pause') pause()
    else if (frame.phase === 'win') win()
    else {
      phase = 'play'
      hidePanel()
      controls.clear()
    }
  }
}
function effects(events: GameEvent[]) {
  for (const e of events) {
    sound.sound(e.type, e.player)
    renderer.event(e)
    if (e.type === 'checkpoint') toast('Checkpoint saved!', 1250)
    else if (e.type === 'death') {
      toast(world!.checkpoint < 0 ? 'Try again!' : 'Back at the flag!', 900)
    }
  }
}
let prev = performance.now()
let refresh = true
window.addEventListener('resize', () => {
  refresh = true
})
function render(now: number) {
  const dt = Math.min(0.085, Math.max(0, (now - prev) / 1000))
  prev = now
  const pad = controls.pollPads()
  if (pad) menuKey(pad)
  if (room.role === 'guest' && room.status === 'connected') {
    room.sendInput(phase === 'play' ? controls.read(true)[0] : idle())
    const frame = room.read()
    if (frame) receive(frame)
  } else if (phase === 'play' && sim) {
    bank += dt
    if (bank >= 1 / 120) {
      const input = controls.read(mode === 'host')
      while (bank >= 1 / 120) {
        if (mode === 'host') input[1] = room.remoteInput()
        pendingEvents.push(...step(sim, input))
        bank -= 1 / 120
        if (sim.won) {
          win()
          break
        }
      }
    }
  }
  if (phase !== 'home' && world) {
    if (mode === 'host') room.publish({ level: current, phase, world, events: pendingEvents })
    effects(pendingEvents)
    pendingEvents = []
    // Keep the connection alive behind a modal without repainting a frozen
    // landscape and its blur effect every frame on a phone.
    if (phase === 'play' || !panel || refresh) {
      renderer.draw(levels[current], world, dt)
      refresh = false
    }
    updateHud(world)
    if (phase === 'win' && !panel && now >= winAt) winPanel()
  }
  requestAnimationFrame(render)
}
initHome()
requestAnimationFrame(render)
