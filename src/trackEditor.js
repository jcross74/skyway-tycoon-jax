import { customStop, get, survey } from './game.js'
import { showEstimate, toast } from './ui.js'

// Store only draft geometry. An undo should never roll back a service day,
// money, or anything else that happened while planning the extension.
export function rememberPlan(u) {
  if (u.edits.length === 32) u.edits.shift()
  u.edits.push({ origin: u.origin, end: u.end, via: u.via.slice() })
}

export function dragTarget(button, u) {
  const data = button.dataset
  if (data.bend != null) return { bend: Number(data.bend) }
  if (data.segment != null) return { bend: Number(data.segment), insert: true }
  if (data.endpoint != null || (data.stop && data.stop === u.end?.id)) return { origin: u.origin }
  if (button.classList.contains('open')) return { origin: data.stop }
}

// Pins are displayed at different elevations. Measure snap distance in CSS
// pixels against their projected centers, independent of zoom and tilt.
export function snapStation(nodes, origin, pointer, direct, radius) {
  let best = null
  for (const { p, pt, btn } of nodes) {
    if (btn.hidden || p.id === origin) continue
    if (p.id === direct) return p
    const d = Math.hypot(pt.x - pointer.x, pt.y - pointer.y)
    if (d <= radius) {
      best = p
      radius = d
    }
  }
  return best
}

// Move the estimate's own length and price row. The full plan stays in
// the panel, and both views use the same survey and currency formatting.
function positionQuote({ x, y }, touch) {
  const row = document.getElementById('planPrice').parentElement
  row.classList.add('pointer-quote')
  const { width, height } = row.getBoundingClientRect()
  const obstacles = document.querySelectorAll(
    'header, #panel, #tools, #views, #layerpanel, #toast, .pin.snapped, .pin.snapped b, .pin.link-start, .pin.link-start b',
  )
  const occupied = Array.from(obstacles, (el) => el.getBoundingClientRect()).filter(
    (r) => r.width && r.height,
  )
  // A finger can cover both the endpoint and its label. Prefer the space
  // above it, then try either side or below when near the top of the map.
  const gap = touch ? 62 : 48
  const side = touch ? 39 : 25
  const center = Math.max(7, Math.min(innerWidth - width - 7, x - width / 2))
  const above = [center, y - gap - height]
  const right = [x + side, y - side - height]
  const left = [x - side - width, y - side - height]
  const choices = touch ? [above, right, left] : [right, left, above]
  choices.push([center, y + gap], [x + side, y + side], [x - side - width, y + side])
  for (const [a, b] of choices) {
    if (a < 6 || b < 6 || a + width > innerWidth - 6 || b + height > innerHeight - 6) continue
    if (
      occupied.some(
        (r) => a < r.right + 5 && a + width > r.left - 5 && b < r.bottom + 5 && b + height > r.top - 5,
      )
    )
      continue
    row.style.setProperty('--quote-x', Math.round(a) + 'px')
    row.style.setProperty('--quote-y', Math.round(b) + 'px')
    return
  }
  // On a very narrow map the normal panel placement is still readable.
  row.classList.remove('pointer-quote')
}

export function trackEditor(map, u, state, render, redraw, play) {
  const w = map.w
  let highlighted, start, lastWarning

  // Keep the accepted plan intact until pointerup. Previewing never edits
  // the network and never replaces the buttons under the captured pointer.
  function move(target, point, touch) {
    const s = state()
    if (!u.preview) {
      const message = document.getElementById('toast')
      if (lastWarning && message.textContent === lastWarning) message.hidden = true
      document.body.classList.add('track-drag')
    }
    const hit = document.elementFromPoint(point.x, point.y)
    const overMap = hit?.closest('#ink, #markers')
    const origin = target.origin ?? u.origin
    const via = origin === u.origin ? u.via.slice() : []
    let end = u.end
    if (target.bend != null) {
      const p = w.ground(point.x, point.y + 23 * w.ct * w.scale)
      via.splice(target.bend, target.insert ? 0 : 1, p)
    } else {
      const direct = hit?.closest('[data-stop]')?.dataset.stop
      const snap = overMap && snapStation(map.nodes, origin, point, direct, touch ? 32 : 22)
      end = snap || customStop(s, w.ground(point.x, point.y))
    }
    let quote = null
    if (!overMap) quote = { error: 'Drop on the map to plan the route.' }
    else if (end) quote = survey(s, origin, end, via, u.type, w.isWater, w.planner)
    u.preview = { origin, end, via, quote }
    u.hover = null
    start ??= map.nodes.find((n) => n.p.id === origin)?.btn
    start?.classList.add('link-start')
    const next = map.nodes.find((n) => n.p.id === end?.id)?.btn
    if (highlighted !== next) {
      highlighted?.classList.remove('snapped')
      highlighted = next
      highlighted?.classList.add('snapped')
    }
    showEstimate(s, u, w.ridership)
    if (quote?.metrics) positionQuote(point, touch)
    redraw()
  }

  function cancel() {
    u.preview = null
    start?.classList.remove('link-start')
    highlighted?.classList.remove('snapped')
    start = highlighted = null
    document.body.classList.remove('track-drag')
    redraw()
  }

  function drop() {
    const { origin, end, via, quote } = u.preview
    cancel()
    if (quote?.error) {
      lastWarning = quote.error
      return toast(lastWarning)
    }
    if (!get(state(), origin)) return
    rememberPlan(u)
    Object.assign(u, { origin, end, via, hover: null, bending: false })
    play()
    render()
  }
  return { move, drop, cancel }
}
