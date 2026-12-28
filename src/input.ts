import type { Input, Pair } from './types'
import { icon } from './icons'

export const idle = (): Input => ({ left: false, right: false, jump: false, pull: false })
const bindings = [
  { left: 'KeyA', right: 'KeyD', jump: 'KeyW', pull: 'KeyS' },
  { left: 'ArrowLeft', right: 'ArrowRight', jump: 'ArrowUp', pull: 'ArrowDown' },
]
const actions = ['left', 'right', 'pull', 'jump'] as const

export class Controls {
  private keys = new Set<string>()
  private touches = new Map<number, HTMLElement>()
  private tapped = new Set<string>()
  private heldMenu = ''
  padCount = 0

  constructor(private area: HTMLElement) {
    window.addEventListener('keydown', (e) => {
      if (e.target instanceof HTMLInputElement || e.metaKey || e.ctrlKey || e.altKey) return
      if (e.repeat) return
      this.keys.add(e.code)
      this.tapped.add(e.code)
    })
    window.addEventListener('keyup', (e) => this.keys.delete(e.code))
    area.addEventListener('pointerdown', (e) => {
      const btn = (e.target as HTMLElement).closest<HTMLElement>('[data-key]')
      if (!btn) return
      e.preventDefault()
      if (e.isTrusted) btn.setPointerCapture(e.pointerId)
      this.touches.set(e.pointerId, btn)
      this.tapped.add(btn.dataset.key!)
      btn.classList.add('down')
    })
    // Sliding a thumb between arrows changes direction without lifting it.
    // Keep capture on the original button until this particular touch ends.
    area.addEventListener('pointermove', (e) => {
      const btn = this.touches.get(e.pointerId)
      if (!btn?.matches('.left, .right')) return
      const next = document
        .elementFromPoint(e.clientX, e.clientY)
        ?.closest<HTMLElement>('.pad.left, .pad.right')
      if (!next || next === btn || next.classList.contains('p0') !== btn.classList.contains('p0')) return
      this.touches.set(e.pointerId, next)
      if (!Array.from(this.touches.values()).includes(btn)) btn.classList.remove('down')
      next.classList.add('down')
      this.tapped.delete(btn.dataset.key!)
    })
    const up = (e: PointerEvent) => {
      const btn = this.touches.get(e.pointerId)
      this.touches.delete(e.pointerId)
      if (btn && !Array.from(this.touches.values()).includes(btn)) btn.classList.remove('down')
    }
    area.addEventListener('lostpointercapture', up)
    area.addEventListener('pointerup', up)
    area.addEventListener('pointercancel', up)
  }

  clear() {
    this.keys.clear()
    this.tapped.clear()
    this.touches.forEach((btn) => btn.classList.remove('down'))
    this.touches.clear()
  }

  showTouch(mode: 'host' | 'guest' | 'local') {
    const pad = (i: number) =>
      actions
        .map(
          (k) =>
            `<button tabindex="-1" data-key="${bindings[i][k]}" aria-label="P${i + 1} ${k}" class="pad p${i} ${k}">${icon(k)}</button>`,
        )
        .join('')
    this.area.className = mode
    this.area.innerHTML = mode === 'local' ? pad(0) + pad(1) : pad(mode === 'guest' ? 1 : 0)
  }

  private pads: Gamepad[] = []
  private canReadPads = true
  pollPads() {
    if (!this.canReadPads) return ''
    try {
      this.pads = Array.from(navigator.getGamepads?.() ?? []).filter((p): p is Gamepad => !!p?.connected)
    } catch {
      // Browsers may disallow the Gamepad API inside a preview or embedded view.
      this.canReadPads = false
      this.pads = []
      return ''
    }
    this.padCount = this.pads.length
    const button = (n: number) => this.pads.some((p) => p.buttons[n]?.pressed)
    const key = button(9)
      ? 'Escape'
      : button(0)
        ? 'Enter'
        : button(1)
          ? 'Escape'
          : button(12) || this.pads.some((p) => p.axes[1] < -0.6)
            ? 'ArrowUp'
            : button(13) || this.pads.some((p) => p.axes[1] > 0.6)
              ? 'ArrowDown'
              : button(14) || this.pads.some((p) => p.axes[0] < -0.6)
                ? 'ArrowLeft'
                : button(15) || this.pads.some((p) => p.axes[0] > 0.6)
                  ? 'ArrowRight'
                  : ''
    const fresh = this.heldMenu !== key
    this.heldMenu = key
    return fresh ? key : ''
  }
  read(online: boolean): Pair<Input> {
    const pressed = (code: string) =>
      this.keys.has(code) ||
      this.tapped.has(code) ||
      Array.from(this.touches.values()).some((b) => b.dataset.key === code)
    const player = (i: number): Input => {
      const board = bindings[i]
      const pad = this.pads[!online && this.pads.length === 1 ? i - 1 : i]
      const btn = (index: number) => !!pad?.buttons[index]?.pressed
      return {
        left: pressed(board.left) || btn(14) || pad?.axes[0] < -0.27,
        right: pressed(board.right) || btn(15) || pad?.axes[0] > 0.27,
        jump: pressed(board.jump) || btn(0),
        pull: pressed(board.pull) || btn(2) || btn(7),
      }
    }
    const a = player(0),
      b = player(1)
    this.tapped.clear()
    if (online) for (const action of actions) a[action] ||= b[action]
    return [a, b]
  }
}
