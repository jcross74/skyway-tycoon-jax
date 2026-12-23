import { dragTarget } from './trackEditor.js'

const shortcuts = {
  ' ': 'pause',
  h: 'home',
  f: 'ride',
  b: 'build',
  escape: 'escape',
  '+': 'in',
  '=': 'in',
  '-': 'out',
  1: 'speed:1',
  2: 'speed:2',
  3: 'speed:3',
  m: 'metro',
  q: 'left',
  e: 'right',
}
const arrows = { arrowup: [0, -1], arrowdown: [0, 1], arrowleft: [-1, 0], arrowright: [1, 0] }

export function bindInput(w, u, send, land, redraw, editor) {
  const canvas = document.querySelector('#ink')
  const pointers = new Map()
  const blocked = () => u.title || u.modal || document.getElementById('dialog')?.open
  const position = (e) => ({ x: e.clientX, y: e.clientY })
  let button,
    target,
    dragging = false,
    orbit = false

  function pan(from, to) {
    const a = w.ground(from.x, from.y),
      b = w.ground(to.x, to.y)
    w.goal = null
    w.platform = null
    w.follow = false
    w.x += a.x - b.x
    w.z += a.z - b.z
    w.apply()
  }

  function pinch() {
    const [a, b] = pointers.values()
    return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, distance: Math.max(1, Math.hypot(a.x - b.x, a.y - b.y)) }
  }

  function clearHover() {
    if (u.hover) {
      u.hover = null
      redraw()
    }
  }

  function hover(e) {
    if (e.pointerType !== 'touch' && u.tool === 'build' && u.origin && !u.end) {
      u.hover = w.ground(e.clientX, e.clientY)
      if (e.type !== 'wheel') redraw()
    }
  }

  canvas.style.touchAction = 'none'
  canvas.addEventListener('contextmenu', (e) => e.preventDefault())
  canvas.addEventListener('pointerleave', clearHover)
  function press(e) {
    if (blocked() || pointers.size >= 2 || (e.button !== 0 && e.button !== 2)) return
    if (e.button === 2 && w.fallback) return
    const pin = e.target.closest('button')
    if (pin && u.tool !== 'build') return
    // The canvas persists while markers are refreshed after a drop.
    canvas.setPointerCapture(e.pointerId)
    pointers.set(e.pointerId, position(e))
    orbit = e.button === 2
    // A second finger cancels the tap, even if one finger lifts immediately.
    dragging = pointers.size > 1 || orbit
    button = !dragging && pin
    target = button && dragTarget(button, u)
    if (u.preview) editor.cancel()
    w.goal = null
    if (dragging) clearHover()
  }
  canvas.addEventListener('pointerdown', press)
  const markers = document.querySelector('#markers')
  markers.addEventListener('pointerdown', press)
  // In Build, release() already handles the gesture, including button taps.
  // Chrome may send a second click to a handle created under the finger.
  // Keyboard activation and the explicit pressed.click() have detail zero.
  markers.addEventListener('click', (e) => {
    if (u.tool === 'build' && e.detail > 0) e.stopPropagation()
  })

  canvas.addEventListener('pointermove', (e) => {
    if (blocked()) return
    const last = pointers.get(e.pointerId)
    if (!last) {
      if (!pointers.size && !e.buttons) hover(e)
      return
    }
    const p = position(e)
    const dx = p.x - last.x,
      dy = p.y - last.y
    if (!dragging && Math.hypot(dx, dy) < (e.pointerType === 'touch' ? 8 : 4)) return
    dragging = true
    canvas.style.cursor = 'grabbing'
    u.hover = null
    const before = pointers.size === 2 && pinch()
    pointers.set(e.pointerId, p)
    if (target && u.tool === 'build') {
      editor.move(target, p, e.pointerType === 'touch')
    } else if (before) {
      const after = pinch()
      pan(before, after)
      w.zoom(after.distance / before.distance, after.x, after.y)
    } else if (orbit) {
      w.rotation -= dx * 0.006
      w.pitch += dy * 0.005
      w.apply()
    } else pan(last, p)
    redraw()
  })

  function release(e) {
    if (!pointers.delete(e.pointerId)) return
    const tap = !dragging && e.type === 'pointerup' && e.button === 0
    if (pointers.size) return
    const pressed = button,
      gesture = target
    button = target = null
    dragging = orbit = false
    canvas.style.cursor = ''
    if (blocked() || e.type !== 'pointerup') {
      if (u.preview) editor.cancel()
      return
    }
    if (gesture && u.preview) {
      editor.move(gesture, position(e), e.pointerType === 'touch')
      editor.drop()
    } else if (tap && pressed) pressed.click()
    else if (tap && u.tool === 'build')
      land(w.ground(e.clientX, e.clientY + (u.bending ? 23 * w.ct * w.scale : 0)))
    else if (e.type === 'pointerup') hover(e)
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture'])
    canvas.addEventListener(event, release)
  function abort() {
    if (u.preview) editor.cancel()
    pointers.clear()
    button = target = null
    dragging = orbit = false
    canvas.style.cursor = ''
    clearHover()
  }
  window.addEventListener('blur', abort)
  window.addEventListener('resize', abort)

  canvas.addEventListener('dblclick', (e) => {
    if (u.tool !== 'inspect' || blocked()) return
    w.zoom(1.65, e.clientX, e.clientY)
    redraw()
  })
  document.addEventListener(
    'wheel',
    (e) => {
      if (!e.target.closest?.('#ink, #markers') || blocked()) return
      e.preventDefault()
      if (target) return
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? innerHeight : 1
      const change = -e.deltaY * unit * (e.ctrlKey ? 0.009 : 0.002)
      w.zoom(Math.exp(Math.min(0.55, Math.max(-0.55, change))), e.clientX, e.clientY)
      if (e.target === canvas) hover(e)
      redraw()
    },
    { passive: false },
  )

  // Pointer movement and keyboard navigation share a single selection.
  // A stationary mouse should never override the next arrow-key press.
  document.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse' || !e.target.closest) return
    const item = e.target.closest('.menuItem')
    if (item && item !== document.activeElement) item.focus({ preventScroll: true })
  })
  document.addEventListener('pointerdown', () => document.body.classList.add('pointerInput'), true)
  window.addEventListener('keydown', (e) => {
    if (e.defaultPrevented || e.ctrlKey || e.metaKey || e.altKey || e.isComposing) return
    const key = e.key.toLowerCase()
    // A mouse click can leave a HUD control focused. Keep Space as the
    // pause shortcut until the player navigates controls with the keyboard.
    if (key === 'tab' || key === 'enter') document.body.classList.remove('pointerInput')
    if (key !== 'escape' && (e.target.isContentEditable || e.target.closest?.('input, textarea, select')))
      return
    const menu =
      document.querySelector('#dialog[open] .menuList') ||
      (!u.modal && u.title && document.querySelector('#titleScreen .menuList'))
    if (menu && ['arrowup', 'arrowdown', 'home', 'end'].includes(key)) {
      e.preventDefault()
      document.body.classList.remove('pointerInput')
      const options = [...menu.querySelectorAll('button')]
      const active = Math.max(0, options.indexOf(document.activeElement))
      const index =
        key === 'home'
          ? 0
          : key === 'end'
            ? options.length - 1
            : (active + options.length + (key === 'arrowup' ? -1 : 1)) % options.length
      options[index].focus()
      return
    }
    if (u.title && !u.modal) return
    if (target) {
      if (key === 'escape') {
        e.preventDefault()
        abort()
      }
      return
    }
    if (blocked() && key !== 'escape') return
    if (key === ' ' && !document.body.classList.contains('pointerInput') &&
        e.target.matches?.('button:focus-visible, summary:focus-visible')) return
    const command = shortcuts[key],
      direction = arrows[key]
    if (!command && !direction) return
    e.preventDefault()
    if (direction) {
      const [x, y] = direction
      pan({ x: x * 55, y: y * 55 }, { x: 0, y: 0 })
      redraw()
    } else if (!e.repeat || ['in', 'out', 'left', 'right'].includes(command)) send(command)
  })
  return () => pointers.size > 0
}
