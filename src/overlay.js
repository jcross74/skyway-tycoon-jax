import { routeStops, unlocked } from './metro.js'
import { streetPath } from './routing.js'
import { paintLighting } from './lighting.js'
import { paintKismet } from './kismet.js'
import { proposals, get, trackPath, curvedPath, distance, length } from './game.js'
import { art, icon } from './icons.js'
import { terrainBounds } from './mapExtent.js'
import { paintRiver } from './river.js'
import { paintScoreboard } from './scoreboard.js'
import { paintRail, paintCars, paintTraffic } from './railDetail.js'

const neighborhoods = [
  ['JAX Airport', -2390, -19670],
  ['Oceanway', 3180, -15780],
  ['Cecil', -22280, 6860],
  ['103rd Street', -14600, 7380],
  ['Intracoastal', 21150, 2940],
  ['Jacksonville Beach', 25300, 5800],
  ['Neptune Beach', 24400, 1360],
  ['Atlantic Beach', 24300, -1100],
  ['Arlington', 6500, -2140],
  ['Regency', 10300, -410],
  ['Southside', 5760, 6650],
  ['Westside', -7440, 5560],
  ['Northside', -3100, -8850],
  ['Baymeadows', 8240, 11080],
  ['Downtown', 525, -612],
  ['Brooklyn', -1210, 315],
  ['LaVilla', -1070, -961],
  ['Southbank', 633, 1456],
  ['Springfield', 100, -1830],
  ['San Marco', 185, 2250],
  ['Riverside', -2390, 1410],
  ['Avondale', -4200, 2960],
  ['Eastside', 1590, -1410],
  ['Mixon Town', -2520, -610],
  ['New Town', -2050, -2030],
  ['Durkeeville', -1330, -2560],
  ['St. Nicholas', 2380, 2180],
  ['Fairfield', 3110, -729],
]
const waterfront = [
  { name: 'One Tower Court', x: 1792, z: 397, height: 48 },
  { name: 'Four Seasons', x: 1908, z: 464, height: 75 },
]
const overlap = (a, b) => a.x < b.x + b.w && b.x < a.x + a.w && a.y < b.y + b.h && b.y < a.y + a.h
const labelPreference = {
  lavilla: 0,
  jefferson: 2,
  central: 2,
  johnson: 1,
  rosa: 0,
  sanmarco: 2,
  riverplace: 0,
  kings: 2,
}
export const shortName = (p) => (p.id === 'johnson' ? 'JWJ Park' : p.name)

// Proposed stations sit on the ground until built. Keep the last segment
// attached to the marker even when the map is tilted or tightly zoomed.
function planHeight(s, p, end) {
  const destination = p === end || (p.id && p.id === end?.id)
  if (!destination || get(s, p.id)) return 23
  return p.id && !p.id.startsWith('new') ? 1 : 0
}

// The chord between two handles may pass through a building. Put the
// insertion control halfway along the surveyed section instead.
export function bendPosition(path, a, b) {
  if (path?.length > 2) {
    const closest = (p) => path.reduce((i, q, j) => distance(q, p) < distance(path[i], p) ? j : i, 0)
    const section = path.slice(closest(a), closest(b) + 1)
    let remaining = length(section) / 2
    for (let i = 1; i < section.length; i++) {
      const p = section[i - 1], q = section[i], d = distance(p, q)
      if (d && d >= remaining)
        return { x: p.x + (q.x - p.x) * remaining / d, z: p.z + (q.z - p.z) * remaining / d }
      remaining -= d
    }
  }
  return { x: (a.x + b.x) / 2, z: (a.z + b.z) / 2 }
}

export class Overlay {
  constructor(w) {
    this.w = w
    this.canvas = document.querySelector('#ink')
    this.ctx = this.canvas.getContext('2d')
    this.markers = document.querySelector('#markers')
    this.resize()
  }
  resize() {
    const d = (this.dpr = Math.min(devicePixelRatio, 2))
    this.canvas.width = innerWidth * d
    this.canvas.height = innerHeight * d
    this.ctx.scale(d, d)
  }
  refresh(s, u) {
    this.markers.replaceChildren()
    this.nodes = []
    this.areas = []
    const button = (name, cls, html) => {
      const node = document.createElement('button')
      node.className = cls
      node.setAttribute('aria-label', name)
      node.innerHTML = html
      this.markers.append(node)
      return node
    }
    const list =
      u.panel === 'metro'
        ? routeStops(s, u.corridor, this.w.w <= 720 && this.w.h > 560).map(
            (id) => get(s, id) || proposals.find((p) => p.id === id),
          )
        : [
            ...s.stops,
            ...(u.tool === 'build' ? proposals.filter((p) => !get(s, p.id) && unlocked(s, p)) : []),
          ]
    for (const p of list) {
      const built = Boolean(get(s, p.id))
      const btn = button(
        p.name,
        'pin ' +
          (built ? 'open' : 'site') +
          (u.origin === p.id || u.selected === p.id || u.end?.id === p.id ? ' picked' : '') +
          (p.upgraded ? ' improved' : ''),
        '<i></i><b></b>',
      )
      if (!built && !unlocked(s, p)) {
        btn.classList.add('locked')
        btn.setAttribute('aria-label', p.name + ' · locked')
        btn.firstChild.innerHTML = icon('LockKeyhole', 13, 2.6)
      }
      btn.dataset.stop = p.id
      const label = btn.lastChild
      label.textContent = shortName(p)
      this.nodes.push({ p, btn, label, built })
    }
    // Let the draft endpoints claim label space before neighboring stations.
    if (u.tool === 'build' && u.origin) {
      const chosen = n => Number(n.p.id === u.origin || n.p.id === u.end?.id)
      this.nodes.sort((a, b) => chosen(b) - chosen(a))
    }
    this.handles = []
    if (u.tool === 'build' && u.origin) {
      const handle = (kind, index, title, a, b) => {
        const btn = button(title, 'track-handle', '<i></i>')
        btn.dataset[kind] = index
        btn.title = title
        if (kind === 'segment') btn.dataset.action = 'insert:' + index
        if (kind === 'bend') btn.dataset.action = 'straighten:' + index
        if (kind === 'endpoint') btn.dataset.action = 'destination'
        const center = b && u.quote?.path && bendPosition(u.quote.path, a, b)
        this.handles.push({ btn, a, b, center })
      }
      const origin = get(s, u.origin)
      const controls = [origin, ...u.via]
      if (u.end) controls.push(u.end)
      if (u.via.length < 10) {
        for (let i = 0; i + 1 < controls.length; i++) {
          handle(
            'segment',
            i,
            'Drag to curve this section or click to add a bend',
            controls[i],
            controls[i + 1],
          )
        }
      }
      u.via.forEach((p, i) => handle('bend', i, 'Drag to move bend ' + (i + 1) + ' or click to remove it', p))
      if (u.end && !list.some((p) => p.id === u.end.id)) {
        handle('endpoint', 0, 'Drag to move the proposed station', u.end)
      }
    }
    for (const [name, x, z] of neighborhoods) {
      const el = document.createElement('div')
      el.className = 'area'
      el.textContent = name
      this.markers.append(el)
      this.areas.push({ p: { x, z }, el })
    }
    this.badge = button('Stadium District', 'stadium', art('football') + '<span>Stadium District</span>')
    this.badge.dataset.action = 'stadium'
    this.poi = waterfront.map((p) => {
      const el = button(p.name, 'poi', p.name)
      el.dataset.action = 'waterfront'
      return { p, el }
    })
    this.river = document.createElement('div')
    this.river.className = 'river'
    this.river.textContent = 'St. Johns River'
    this.markers.append(this.river)
    for (const n of this.nodes) n.width = n.label.offsetWidth + 6
    for (const a of this.areas) a.width = a.el.offsetWidth
    this.layout(s, u)
  }
  layout(s, u) {
    const w = this.w
    this.markers.style.visibility =
      w.follow === 'river' || w.streetLens || w.fanShot || (w.follow === 'landmark' && u.tool === 'inspect' && !u.panel) ? 'hidden' : ''
    const small = w.w < 680
    const boxes = []
    // Reserve the full operating strip, including the milestone ticket and mail.
    for (const el of document.querySelectorAll(
      'header, #panel, #layerpanel, #tools, #cameraBar, #views, #credit, #firstRoute:not([hidden])',
    )) {
      const { x, y, width, height } = el.getBoundingClientRect()
      if (width && height) boxes.push({ x: x - 3, y: y - 3, w: width + 6, h: height + 6 })
    }
    const off = (p, r = 15) => p.x < -r || p.y < -r || p.x > w.w + r || p.y > w.h + r
    for (const n of this.nodes) {
      const { p, btn, built } = n
      const pt = (n.pt = w.screen(p, built ? 23 : 1))
      btn.hidden = off(pt) || ((w.follow || w.platform) && built && w.scale > 3 && u.tool !== 'build')
      if (btn.hidden) continue
      btn.style.transform = 'translate(' + Math.round(pt.x) + 'px,' + Math.round(pt.y) + 'px)'
      btn.classList.toggle('detail', w.scale > 1.15 && built)
      boxes.push({ x: pt.x - 12, y: pt.y - 12, w: 24, h: 24 })
    }
    const project = (p) => w.screen(p, planHeight(s, p, u.end))
    for (const { btn, a, b, center } of this.handles) {
      const pt = project(a)
      if (b) {
        const to = project(b)
        if (Math.hypot(to.x - pt.x, to.y - pt.y) < 42) {
          btn.hidden = true
          continue
        }
        if (center) Object.assign(pt, project(center))
        else {
          pt.x = (pt.x + to.x) / 2
          pt.y = (pt.y + to.y) / 2
        }
      }
      btn.hidden = off(pt)
      if (btn.hidden) continue
      btn.style.transform = 'translate(' + Math.round(pt.x) + 'px,' + Math.round(pt.y) + 'px)'
      boxes.push({ x: pt.x - 12, y: pt.y - 12, w: 24, h: 24 })
    }
    for (const { p, pt, btn, label, built, width } of this.nodes) {
      if (btn.hidden) continue
      let shown = false
      if (u.labels || u.panel === 'metro' || u.tool === 'build' || btn.classList.contains('picked')) {
        // Keep the destination label clear of the approach track.
        const prefer = u.tool === 'build' && p.id === u.end?.id
          ? (pt.x > w.w - width - 24 ? 3 : 1)
          : labelPreference[p.id] ?? 0
        const gap = w.scale > 1.15 && built ? Math.max(36, w.scale * 23) : 17
        const h = 25
        const choices = [
          [-width / 2, -h - gap],
          [gap, -h / 2],
          [-width / 2, gap],
          [-gap - width, -h / 2],
        ]
        for (const k of [prefer, 0, 2, 1, 3]) {
          const [x, y] = choices[k],
            rect = { x: pt.x + x, y: pt.y + y, w: width, h }
          if (
            rect.x < 2 ||
            rect.x + width > w.w - 2 ||
            rect.y < 4 ||
            rect.y + h > w.h ||
            boxes.some((b) => overlap(b, rect))
          )
            continue
          label.style.transform = 'translate(' + Math.round(x + 3) + 'px,' + Math.round(y) + 'px)'
          boxes.push(rect)
          shown = true
          break
        }
      }
      label.hidden = !shown
    }
    const pt = w.screen({ x: 2050, z: 10 }, 48)
    const offset = w.scale < 0.6 ? 42 : 0
    this.badge.hidden =
      off(pt) ||
      u.panel === 'metro' ||
      u.tool === 'build' ||
      !u.labels ||
      small ||
      w.scale > 1.4 ||
      pt.y < 46 ||
      !!get(s, 'stadium')
    if (!this.badge.hidden) {
      const x = Math.max(10, Math.min(w.w - 190, pt.x - 108 - offset))
      this.badge.style.transform = 'translate(' + x + 'px,' + Math.max(110, pt.y - 18) + 'px)'
      boxes.push({ x, y: Math.max(110, pt.y - 18), w: 175, h: 36 })
    }
    for (const { p, el } of this.poi) {
      const pt = w.screen(p, p.height)
      const offset = p.x < 1850 ? -117 : 6
      const rect = { x: pt.x + offset, y: pt.y - 8, w: 110, h: 22 }
      el.hidden = !u.labels || u.tool === 'build' || off(pt) || w.scale < 0.56
      if (!el.hidden) {
        for (let i = 0; i < 4 && boxes.some((b) => overlap(rect, b)); i++) rect.y += 25
        el.style.transform = 'translate(' + Math.round(rect.x) + 'px,' + Math.round(rect.y) + 'px)'
        boxes.push(rect)
      }
    }
    for (const { p, el, width } of this.areas) {
      const pt = w.screen(p, 10),
        rect = { x: pt.x - width / 2, y: pt.y - 12, w: width, h: 24 }
      el.hidden =
        !u.labels ||
        rect.x < 2 ||
        rect.x + rect.w > w.w - 2 ||
        w.scale > 1 ||
        boxes.some((b) => overlap(rect, b)) ||
        pt.y < 96 ||
        pt.y > w.h - 84
      if (!el.hidden) {
        el.style.transform = 'translate(' + Math.round(rect.x) + 'px,' + Math.round(rect.y) + 'px)'
        boxes.push(rect)
      }
    }
    const water = w.screen({ x: 865, z: 473 })
    this.river.hidden =
      !u.labels || w.scale < 0.25 || w.scale > 1.2 || off(water) || small || u.tool === 'build'
    this.river.style.transform =
      'translate(' +
      water.x +
      'px,' +
      water.y +
      'px) translate(-50%,-50%) rotate(' +
      Math.atan2(w.st * Math.sin(w.rotation + 0.32), Math.cos(w.rotation + 0.32)) +
      'rad)'
    document.querySelector('#needle').style.transform = 'rotate(' + Math.atan2(w.si, w.co * w.st) + 'rad)'
  }
  draw(s, u) {
    const w = this.w,
      c = this.ctx
    c.clearRect(0, 0, w.w, w.h)
    if (w.follow === 'river' || w.streetLens || w.fanShot) return
    c.lineCap = c.lineJoin = 'round'
    if (!w.hdActive || !w.updateHDBoats) paintRiver(c, w)
    if (w.fallback) {
      paintTraffic(c, w)
      paintLighting(c, w)
      paintKismet(c, w)
      paintScoreboard(c, w)
    }
    if (w.showMargin) {
      // At a regional zoom the map can fit inside the viewport. Give the
      // area outside the extract a distinct edge so it doesn't look buildable.
      const { minX, minZ, maxX, maxZ } = terrainBounds
      c.save()
      c.beginPath()
      c.rect(0, 0, w.w, w.h)
      for (const [x, z] of [
        [minX, minZ],
        [maxX, minZ],
        [maxX, maxZ],
        [minX, maxZ],
      ]) {
        const p = w.screen({ x, z })
        if (x === minX && z === minZ) c.moveTo(p.x, p.y)
        else c.lineTo(p.x, p.y)
      }
      c.closePath()
      c.clip('evenodd')
      c.fillStyle = '#dae5ec'
      c.fillRect(0, 0, w.w, w.h)
      c.strokeStyle = '#c6d5de'
      c.lineWidth = 1
      c.beginPath()
      for (let x = 0; x < w.w + w.h; x += 12) {
        c.moveTo(x, 0)
        c.lineTo(x - w.h, w.h)
      }
      c.stroke()
      c.restore()
    }
    if (u.demand) {
      for (const p of proposals) {
        if (get(s, p.id)) continue
        const a = w.screen(p),
          r = Math.min(230, w.scale * 330)
        const g = c.createRadialGradient(a.x, a.y, 0, a.x, a.y, r)
        g.addColorStop(0, p.demand > 1500 ? '#ff453acc' : '#ffbd2aae')
        g.addColorStop(1, '#fff63a00')
        c.fillStyle = g
        c.fillRect(a.x - r, a.y - r, r * 2, r * 2)
      }
    }
    function path(points, y = 23) {
      c.beginPath()
      points.forEach((p, i) => {
        const pt = w.screen(p, typeof y === 'function' ? y(p) : y)
        if (i === 0) c.moveTo(pt.x, pt.y)
        else c.lineTo(pt.x, pt.y)
      })
    }
    function stroke(color, width, dashed = false) {
      c.strokeStyle = color
      c.lineWidth = width
      c.setLineDash(dashed ? [10, 9] : [])
      c.stroke()
    }
    const detail = w.scale > 0.94
    if (w.fallback && (detail || !u.routes)) paintRail(c, w, s)
    const withInk = u.routes && !detail
    const network = w.trackState ?? s
    if (withInk || u.tool === 'build') {
      const width = Math.min(6, Math.max(2.5, w.scale * 6 + 1))
      c.save()
      for (let pass = 0; pass < 3; pass++) {
        c.shadowColor = pass === 0 ? '#092549a8' : 'transparent'
        c.shadowBlur = pass === 0 ? 5 : 0
        c.shadowOffsetY = pass === 0 ? 3 : 0
        for (const e of network.edges) {
          path(trackPath(network, e))
          const dash = e.type === 'tunnel'
          if (!pass) stroke('#10396185', width + 5, dash)
          else if (pass === 1) stroke('#fffcf0', width + 3.5, dash)
          else stroke(e.price ? '#008b75' : '#076bf3', width, dash)
        }
      }
      c.restore()
    } else if (u.routes) {
      for (const e of network.edges)
        if (e.type === 'tunnel') {
          path(trackPath(network, e))
          stroke('#009d8b', 5, true)
        }
    }
    if (w.fallback || withInk) paintCars(c, w, w.fallback && !withInk)
    if (u.panel === 'metro' && u.corridor !== 'campuses') {
      c.save()
      for (let i = 1; i < this.nodes.length; i++) {
        const a = this.nodes[i - 1],
          b = this.nodes[i]
        if (a.built && b.built) continue
        path(streetPath(a.p, b.p) ?? [a.p, b.p], 1)
        stroke('#ffffffdd', 6)
        stroke(unlocked(s, b.p) ? '#0c736a' : '#455973', 3, true)
      }
      c.restore()
    }
    const draft = u.preview || u
    if (u.tool === 'build' && draft.origin) {
      const dest = draft.end || u.hover
      const controls = [get(s, draft.origin), ...draft.via]
      if (dest) controls.push(dest)
      const height = (p) => planHeight(s, p, dest)
      const color = draft.quote?.error ? '#ff806b' : '#ffcb3b'
      c.save()
      if (draft.quote?.conflict) {
        path(draft.quote.conflict.map(([x, z]) => ({ x, z })), 1)
        c.closePath()
        c.fillStyle = '#de4b32a8'
        c.fill()
        stroke('#fff0c8', 4)
        stroke('#ca3828', 2)
      }
      path(draft.quote?.path ?? curvedPath(controls), height)
      stroke('#163651d9', 9, u.type === 'tunnel')
      stroke(color, 5.5, true)
      if (u.preview) {
        for (const p of controls.slice(1)) {
          const a = w.screen(p, height(p))
          c.beginPath()
          c.arc(a.x, a.y, p === dest ? 9 : 7, 0, 2 * Math.PI)
          c.fillStyle = color
          c.fill()
          stroke('#183758', 2)
        }
      }
      c.restore()
    }
  }
}
