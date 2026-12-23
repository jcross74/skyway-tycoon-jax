import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  MeshLambertMaterial,
  PlaneGeometry,
  SRGBColorSpace,
} from 'three'
import { project } from './game.js'
import { everBank as stadium } from './locations.js'
import { paintSeats, updateSeats } from './stadium-seats.js'

export { stadium }
const center = project(stadium.lat, stadium.lon)
const sin = Math.sin(stadium.angle),
  cos = Math.cos(stadium.angle)
const board = { width: 106, height: 20, y: 39, z: 112, depth: 5 }
const field = { width: 52, height: 114, y: 1.38 }
const white = '#fcfbef',
  gold = '#d7a22a'
let screen, turf, jaguar

// A close view of either end zone can hear the arriving train. This also
// covers a player zooming in by hand, without starting the PA on the city map.
export function boardsInView(w) {
  const facing = Math.cos(w.rotation + stadium.angle)
  const width = w.scale * Math.abs(facing) * board.width
  const height = w.scale * w.ct * board.height
  if (!(width >= 90 && height >= 11)) return false
  for (const end of [-1, 1]) {
    const p = w.screen(face(end, Math.sign(facing)), board.y)
    if (p.x >= 0 && p.x <= w.w && p.y >= 0 && p.y <= w.h) return true
  }
  return false
}

export function stadiumOverview(w) {
  return { x: 2214.5, z: 78.1, rotation: -0.65, pitch: 0.56, scale: Math.min(w.w / 337, w.h / 249) }
}

// Frame the south board from Bay Street with the field visible behind it.
export function boardView(w, progress) {
  const p = face(1, 1)
  return {
    x: p.x, y: board.y + 6, z: p.z,
    rotation: -stadium.angle - 0.17 + 0.055 * progress,
    pitch: 0.53,
    scale: Math.min(w.w / 132, w.h / 58) * (0.94 + 0.06 * progress),
  }
}

// The same north and south video boards are visible from the stands and
// from Bay Street. The outside face gets its own correctly oriented image.
function face(end, direction) {
  const z = end * board.z + direction * (board.depth / 2 + 0.08)
  return { x: center.x - z * sin, z: center.z + z * cos }
}

function canvas(width, height) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  return el.getContext('2d')
}

function crest(c, x, y, width) {
  if (!jaguar) return
  const height = width * 0.76
  c.drawImage(jaguar, 33, 88, 430, 327, x - width / 2, y - height / 2, width, height)
}

function lettering(c, text, x, y, w, h, color) {
  c.save()
  c.translate(x, y)
  c.font = '900 100px "Arial Black", Arial, sans-serif'
  c.textAlign = 'center'
  c.scale(w / c.measureText(text).width, h / 71)
  c.fillStyle = c.strokeStyle = color
  c.lineWidth = 2
  c.strokeText(text, 0, 35)
  c.fillText(text, 0, 35)
  c.restore()
}

function screenArt() {
  const c = canvas(board.width * 18, board.height * 18)
  c.scale(18, 18)
  c.fillStyle = '#05232b'
  c.fillRect(0, 0, board.width, board.height)
  // The gold and teal pinstripes echo the tapered sides of the screen frame.
  c.save()
  c.transform(1, 0, -0.4, 1, 4, 0)
  for (const [x, width, color] of [
    [0, 7, '#006778'],
    [9, 0.6, gold],
    [11, 26, '#006778'],
    [37, 1.2, '#008391'],
    [39, 0.6, gold],
    [98, 2.4, '#006778'],
    [102, 12, '#006778'],
  ]) {
    c.fillStyle = color
    c.fillRect(x, 0, width, 20)
  }
  c.restore()
  crest(c, 23, 10, 25.6)
  lettering(c, 'J A C K S O N V I L L E', 68, 4.25, 45, 3.3, gold)
  lettering(c, 'JAGUARS', 68, 12.64, 49.5, 9.5, white)
  return c.canvas
}

// Draw athletic block letters at board scale. The cut corners stay open
// when seen at a steep angle or on the phone's smaller stadium view.
const glyphs = {
  D: 'M0 0H5.4L7 1.6V10.4L5.4 12H0Z M2.3 2H4.2L4.7 2.5V9.5L4.2 10H2.3Z',
  U: 'M0 0H2.35V9.5L2.85 10H4.15L4.65 9.5V0H7V10.5L5.5 12H1.5L0 10.5Z',
  V: 'M0 0H2.4L3.5 8.3L4.6 0H7L5 12H2Z',
  A: 'M0 12L1.9 0H5.1L7 12H4.7L4.35 9.4H2.65L2.3 12Z M2.88 7.4H4.12L3.5 2.8Z',
  L: 'M0 0H2.4V9.85H6.6V12H0Z',
  '!': 'M0 0H2.9L2.5 8.45H0.4Z M0.15 9.45H2.75V12H0.15Z',
}

function chantArt(lit) {
  const c = canvas(board.width * 12, board.height * 12)
  c.scale(12, 12)
  c.fillStyle = lit ? '#007482' : '#05232b'
  c.fillRect(0, 0, board.width, board.height)
  c.save()
  c.transform(1, 0, -0.28, 1, 0, 0)
  for (const [x, width, color] of [
    [0, 25, '#006778'], [0, 6, '#034755'], [23, 1.3, gold],
    [25, 0.55, white], [105, 1.2, gold], [107, 6, '#008492'],
  ]) {
    c.fillStyle = color
    c.fillRect(x, 0, width, board.height)
  }
  c.restore()
  crest(c, 10.9, 10, 20.4)
  c.transform(0.977, 0, -0.16, 1.12, 27.2, 2.9)
  for (const letter of 'DUUUVALLL!') {
    const path = new Path2D(glyphs[letter])
    c.save()
    c.translate(0.4, 0.75)
    c.fillStyle = '#011720'
    c.fill(path, 'evenodd')
    c.restore()
    const highlight = letter === '!' ? !lit : lit
    c.fillStyle = highlight ? '#ffbf36' : white
    c.fill(path, 'evenodd')
    c.translate(8.05, 0)
  }
  return c.canvas
}

// A diagonal gold highlight crosses the board on each syllable. Quantize
// the moving band, keeping the full word readable throughout the response.
const sweepSteps = 60
export function boardFrame(cue, reduce) {
  if (!cue || cue.elapsed < 0 || cue.elapsed >= cue.duration) return -1
  if (reduce) return 0
  const t = cue.elapsed / cue.duration
  const sweep = t < 0.46 ? t / 0.46 : (t - 0.46) / 0.54
  return Math.round(sweep * sweepSteps)
}

function makeChant() {
  const base = chantArt(false), bright = chantArt(true)
  const ctx = canvas(base.width, base.height)
  return { ctx, base, bright }
}

export function updateScoreboards(w, gameDay, train, cue) {
  const active = gameDay && train?.next === 'stadium' && !train.stop
  updateSeats(w, gameDay, active && cue, center, stadium.angle)
  const frame = boardFrame(active && cue, w.reduce)
  if ((w.boardFrame ?? -1) === frame) return
  w.boardFrame = frame
  w.dirty = true
  const display = w.scene?.userData.scoreboards
  if (frame === -1) {
    if (display) display.material.map = display.normal
    return
  }
  // Reuse one canvas and one GPU texture across the four screen faces.
  const { ctx, base, bright } = (w.chantArt ??= makeChant())
  ctx.drawImage(base, 0, 0)
  const x = (base.width + 540) * frame / sweepSteps
  ctx.save()
  ctx.beginPath()
  ctx.moveTo(x - 460, 0)
  ctx.lineTo(x, 0)
  ctx.lineTo(x - 68, base.height)
  ctx.lineTo(x - 528, base.height)
  ctx.closePath()
  ctx.clip()
  ctx.drawImage(bright, 0, 0)
  ctx.restore()
  if (display) {
    display.chant ??= texture(ctx.canvas)
    display.chant.needsUpdate = true
    display.material.map = display.chant
  }
}

function turfArt() {
  const c = canvas(field.width * 16, field.height * 16)
  c.scale(16, 16)
  c.fillStyle = white
  c.fillRect(0, 0, field.width, field.height)
  c.translate(field.width / 2, field.height / 2)
  for (let i = -10; i < 10; i++) {
    c.fillStyle = i % 2 ? '#6fac56' : '#67a44d'
    c.fillRect(-24.5, 4.6 * i, 49, 4.61)
  }
  for (const sign of [-1, 1]) {
    c.save()
    if (sign < 0) c.rotate(Math.PI)
    c.fillStyle = '#006778'
    c.fillRect(-24.5, -55.2, 49, 9.2)
    lettering(c, 'JAGUARS', 0, -50.6, 37, 5.65, white)
    c.restore()
  }
  c.fillStyle = white
  for (let i = -50; i <= 50; i++) {
    const z = 0.92 * i
    if (i % 5 === 0) {
      const thickness = i % 10 === 0 ? 0.32 : 0.16
      c.fillRect(-24.5, z - thickness / 2, 49, thickness)
    } else {
      for (const x of [-24, -2.8, 2.8, 24]) c.fillRect(x - 0.33, z - 0.065, 0.66, 0.13)
    }
    if (i % 10 || Math.abs(i) === 50) continue
    for (const sign of [-1, 1]) {
      c.save()
      c.translate(17.5 * sign, z)
      c.rotate((-sign * Math.PI) / 2)
      lettering(c, String(50 - Math.abs(i)), 0, 0, 3.2, 1.98, white)
      c.restore()
    }
  }
  crest(c, 0, 0, 20)
  return c.canvas
}

export async function loadScoreboard() {
  if (screen) return
  const image = new Image()
  image.src = '/jaguars.svg'
  try {
    await image.decode()
    jaguar = image
  } catch {
    // Keep the field and team wordmark even if the local crest did not load.
    jaguar = null
  }
  screen = screenArt()
  turf = turfArt()
}

function texture(source) {
  const map = new CanvasTexture(source)
  map.colorSpace = SRGBColorSpace
  map.anisotropy = 4
  return map
}

export function addScoreboards(scene) {
  if (!screen) return
  const geometry = new PlaneGeometry(board.width, board.height)
  const display = new MeshBasicMaterial({ map: texture(screen) })
  scene.userData.scoreboards = { material: display, normal: display.map }
  for (const end of [-1, 1]) {
    for (const direction of [-1, 1]) {
      const panel = new Mesh(geometry, display)
      const p = face(end, direction)
      panel.name = 'Jaguars video board'
      panel.position.set(p.x, board.y, p.z)
      panel.rotation.y = -stadium.angle + (direction < 0 ? Math.PI : 0)
      scene.add(panel)
    }
  }
  const grass = new Mesh(
    new PlaneGeometry(field.width, field.height),
    new MeshLambertMaterial({ map: texture(turf) }),
  )
  grass.name = 'EverBank Stadium field'
  grass.receiveShadow = true
  grass.position.set(center.x, field.y, center.z)
  grass.rotation.set(-Math.PI / 2, -stadium.angle, 0, 'YXZ')
  scene.add(grass)
}

// The baked city already includes the field and its shadows. At street zoom
// reproject the screen and midfield artwork to avoid enlarging blurry pixels.
export function paintScoreboard(ctx, w) {
  paintSeats(ctx, w, center, stadium.angle)
  const chanting = w.boardFrame >= 0
  if (!screen || (!chanting && w.scale <= 1.6 && !(w.night > .01 && w.scale > .18))) return
  const k = w.scale,
    a = w.rotation + stadium.angle
  const x = Math.cos(a) * k,
    z = Math.sin(a) * k
  const direction = Math.sign(x)
  const onScreen = (p, r) => p.x > -r && p.y > -r && p.x < w.w + r && p.y < w.h + r
  const mid = w.screen(center, field.y)
  if ((chanting || w.scale > 1.6) && onScreen(mid, 14 * k)) {
    ctx.save()
    ctx.transform(x, z * w.st, -z, x * w.st, mid.x, mid.y)
    crest(ctx, 0, 0, 20)
    ctx.restore()
  }
  for (const end of [-1, 1]) {
    const p = w.screen(face(end, direction), board.y)
    if (!onScreen(p, 64 * k)) continue
    ctx.save()
    ctx.transform(x * direction, z * w.st * direction, 0, k * w.ct, p.x, p.y)
    const image = chanting ? w.chantArt.ctx.canvas : screen
    if (!chanting && k <= 1.6) ctx.globalAlpha = w.night
    if (w.night > .01) {
      ctx.shadowColor = 'rgba(70,205,255,' + w.night * .6 + ')'
      ctx.shadowBlur = Math.min(42, 4 * k)
    }
    ctx.drawImage(image, -board.width / 2, -board.height / 2, board.width, board.height)
    ctx.restore()
  }
}
