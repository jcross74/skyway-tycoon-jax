import { commuterRoster } from './commuter.js'
import { stationSize } from './commuter-motion.js'
import { railScale } from './guideways.js'
import { fanOutfits, streetOutfits } from './riders.js'

// One row per distinct traveler, plus six jersey variants. The compatible
// camera has a fixed pitch, so we only need poses for eight headings.
const street = commuterRoster.slice(0, streetOutfits)
export const spriteOutfits = [...new Set(street)].map(name => street.indexOf(name)).concat(fanOutfits)
const rows = commuterRoster.map((name, i) => spriteOutfits.indexOf(i < streetOutfits ? street.indexOf(name) : i))
export const layout = {
  width: 34, height: 58, foot: 50, headings: 8, steps: 6,
  pixels: stationSize * railScale * 19,
}

export function spriteCell(outfit, yaw, phase, cheer) {
  const { steps, headings } = layout
  const view = Math.round(yaw * headings / (2 * Math.PI))
  const column = ((view % headings) + headings) % headings
  const raised = outfit >= streetOutfits && Math.round(2 * cheer)
  const pose = raised ? steps + raised : phase < 0 ? 0 : 1 + Math.round(phase * steps) % steps
  return { row: rows[outfit], column: pose * headings + column }
}

// The sheet stores camera depth in the alpha channel. Empty pixels are
// zero. Once unpacked the cutouts use the same depth test as the trains,
// their window frames and the platform railings.
function spriteReader(image) {
  const canvas = document.createElement('canvas')
  const { width, height, foot, pixels } = layout
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { willReadFrequently: true })
  ctx.imageSmoothingEnabled = false
  const cache = new Map()
  return (outfit, yaw, phase, cheer, resolution) => {
    const { row, column } = spriteCell(outfit, yaw, phase, cheer)
    const key = row + ':' + column + ':' + resolution
    if (cache.has(key)) return cache.get(key)
    const factor = resolution / 19
    const w = Math.round(width * factor), h = Math.round(height * factor)
    ctx.clearRect(0, 0, w, h)
    ctx.drawImage(image, column * width, row * height, width, height, 0, 0, w, h)
    const data = ctx.getImageData(0, 0, w, h).data
    // The tallest cheering pose needs much more room than a walking
    // passenger. Trim once so only occupied areas take part in clipping.
    let left = w, right = 0, top = h, bottom = 0
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (!data[4 * (y * w + x) + 3]) continue
        left = Math.min(left, x)
        right = Math.max(right, x + 1)
        top = Math.min(top, y)
        bottom = y + 1
      }
    }
    if (!bottom) return null
    const stride = right - left, lines = bottom - top
    const rgba = new Uint32Array(stride * lines), z = new Float32Array(stride * lines)
    const source = new Uint32Array(data.buffer)
    let i = 0
    for (let y = top; y < bottom; y++) {
      for (let x = left; x < right; x++) {
        const j = y * w + x
        const alpha = data[4 * j + 3]
        z[i] = alpha ? (alpha - 180) / 36 * (pixels / 19) : -Infinity
        if (alpha) data[4 * j + 3] = 255
        rgba[i++] = source[j]
      }
    }
    const mask = { x: left - w / 2, y: top - foot * h / height, width: stride, height: lines, z, rgba }
    if (cache.size >= 384) cache.delete(cache.keys().next().value)
    cache.set(key, mask)
    return mask
  }
}

export function fixedPassengers(w) {
  if (w.readPassenger === undefined) {
    // One lazy request for the visible station or cabin. Failed loads leave
    // an empty platform without retrying every time the clock advances.
    w.readPassenger = null
    const image = new Image()
    image.onload = () => {
      w.readPassenger = spriteReader(image)
      w.dirty = true
    }
    image.src = '/commuters/platform.webp'
  }
  return w.readPassenger
}
