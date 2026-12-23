import { DirectionalLight, Group, OrthographicCamera } from 'three'
import { addBridges } from './bridges.js'
import { World } from './world.js'
import { sights } from './sights.js'
import { stations } from './locations.js'
import { locate } from './game.js'
import { waterAt } from './mapExtent.js'
import { bayCutaway } from './streets.js'
import { fixedStreets } from './fixed-streets.js'
import { gatePlaza, hasGatePlaza } from './gate-plaza.js'
import { roadWidths } from './road-widths.js'
import { rotation, pitch, tileWidth, tileHeight, eastTiles, tiles, overview } from './mapTiles.js'

const maxScale = 20

// Positions are projected meters relative to the city origin. The baker
// and the runtime share the same bounds, even at fractional zoom.
export const detailTiles = [
  ...eastTiles,
  ...Array.from({ length: 8 }, (_, i) => ({
    id: 'detail-' + i,
    x: -1740 + 1020 * (i % 4),
    y: (Math.floor(i / 4) - 1) * 1200,
    width: 1020,
    height: 1200,
    scale: 2.4,
    minScale: 0.88,
  })),
  {
    id: 'detail-stadium',
    x: 1515,
    y: -850,
    width: 400,
    height: 310,
    scale: 7,
    minScale: 2,
  },
  ...[
    ['arena-district', 1545, -45, 475, 250, 5],
    ['dailys', 2121, 330, 295, 200, 6],
    ['shipyards', 1852, 463, 410, 230, 6],
    ['plaza', -35, 5, 300, 194, 6],
    ['fountain', 16, 550, 235, 177, 7],
  ].map(([name, x, z, width, height, scale]) => ({
    id: 'detail-' + name,
    x: x * Math.cos(rotation) - z * Math.sin(rotation) - width / 2,
    y: (x * Math.sin(rotation) + z * Math.cos(rotation)) * Math.sin(pitch) - 16 - height / 2,
    width,
    height,
    scale,
    minScale: 2,
  })),
  // The Shipyards tile includes Kismet's berth. The remaining waterfront
  // sites and neighborhood views need their own close-ups.
  ...sights
    .filter((s) => !['dailys', 'arena', 'ballpark', 'fountain', 'plaza', 'offices', 'hotel'].includes(s.id))
    .map((s) => {
      const view = s.overview || s
      const width = Math.ceil(view.width * 1.22)
      const height = Math.ceil(Math.max(view.height * 1.38, width * 0.69))
      const scale = Math.min(12, Math.floor((s.id === 'airport' ? 3400 : 2600) / Math.max(width, height)))
      return {
        id: 'detail-' + s.id,
        x: s.x * Math.cos(rotation) - s.z * Math.sin(rotation) - width / 2,
        y:
          (s.x * Math.sin(rotation) + s.z * Math.cos(rotation)) * Math.sin(pitch) -
          s.y * Math.cos(pitch) -
          height / 2,
        width,
        height,
        scale,
        minScale: Math.min(2, scale * 0.47),
      }
    }),
  ...stations.map(locate).map(({ id, x, z }) => {
    const co = Math.cos(rotation),
      si = Math.sin(rotation)
    // Center the close-up at the height of the elevated platform.
    const u = co * x - si * z
    const v = (si * x + co * z) * Math.sin(pitch) - 22 * Math.cos(pitch)
    return {
      id: 'detail-station-' + id,
      x: u - 112,
      y: v - 80,
      width: 224,
      height: 160,
      scale: 10,
      minScale: 2.5,
    }
  }),
]

// An orthographic view translates and scales exactly like its pre-rendered
// image at a fixed tilt and heading. World still owns every train and link.
export class Fallback {
  constructor(canvas, geo, low) {
    this.fallback = true
    this.ctx = canvas.getContext('2d', { alpha: false })
    const wet = waterAt(geo.water)
    this.isWater = ({ x, z }) => wet(x, z)
    this.low = low
    this.clock = 0
    this.trains = []
    this.tiles = new Map()
    // These scene objects let World.apply and World.rebuild work without a GL context.
    this.camera = new OrthographicCamera()
    this.sun = new DirectionalLight()
    this.renderer = { shadowMap: {} }
    this.network = new Group()
    this.bridges = addBridges(null, geo)
    const streetWorker = () => new Worker(new URL('./fixed-streets.js', import.meta.url), { type:'module' })
    this.paintStreets = fixedStreets(geo.roads, wet, typeof OffscreenCanvas === 'function' && streetWorker)
    this.paintBay = bayCutaway(geo.roads, roadWidths.primary)
    this.resize()
    this.home(true)
    this.ready = Promise.all([this.load('overview'), this.load(12)]).then(() => this.draw())
  }

  load(index) {
    const image = new Image()
    image.src = (String(index).startsWith('detail-') ? '/' : '/city-') + index + '.webp'
    if (typeof index === 'number') {
      const cover = (image.cover = new Image())
      cover.src = '/cover-' + index + '.png'
      cover
        .decode()
        .then(() => {
          this.dirty = true
        })
        .catch(() => {})
    }
    this.tiles.set(index, image)
    return image.decode().then(() => {
      // The camera can leave a district while its high-resolution tiles decode.
      if (this.tiles.get(index) !== image) return
      // Blend the transitions from neighbourhood tiles to platform detail.
      if (String(index).startsWith('detail-') && !/^detail-\d+$/.test(index)) {
        const canvas = document.createElement('canvas')
        const width = (canvas.width = image.naturalWidth),
          height = (canvas.height = image.naturalHeight)
        const c = canvas.getContext('2d')
        c.drawImage(image, 0, 0)
        c.globalCompositeOperation = 'destination-in'
        for (const [x, y] of [
          [width, 0],
          [0, height],
        ]) {
          const fade = c.createLinearGradient(0, 0, x, y)
          fade.addColorStop(0, 'transparent')
          fade.addColorStop(0.09, 'black')
          fade.addColorStop(0.91, 'black')
          fade.addColorStop(1, 'transparent')
          c.fillStyle = fade
          c.fillRect(0, 0, width, height)
        }
        this.tiles.set(index, canvas)
      }
      this.dirty = true
    })
  }

  resize() {
    const d = (this.dpr = Math.min(devicePixelRatio, this.low ? 1 : 1.75))
    this.w = innerWidth
    this.h = innerHeight
    this.ctx.canvas.width = Math.round(this.w * d)
    this.ctx.canvas.height = Math.round(this.h * d)
    this.ctx.imageSmoothingQuality = 'medium'
    if (this.scale) this.apply()
  }

  fly(view, instant) {
    const target = { ...view, rotation, pitch }
    if (target.scale) target.scale = Math.min(target.scale, maxScale)
    World.prototype.fly.call(this, target, instant)
  }

  apply() {
    this.rotation = rotation
    this.pitch = pitch
    this.scale = Math.min(maxScale, this.scale)
    World.prototype.apply.call(this)
  }

  zoom(factor, x, y) {
    World.prototype.zoom.call(this, Math.min(factor, maxScale / this.scale), x, y)
  }

  draw() {
    if (!this.dirty) return
    const c = this.ctx
    const { width, height } = c.canvas
    const origin = this.screen({ x: 0, z: 0 })
    const w = tileWidth * this.scale * this.dpr,
      h = tileHeight * this.scale * this.dpr
    const centerX = origin.x * this.dpr,
      centerY = origin.y * this.dpr
    const base = this.tiles.get('overview')
    this.occluders = []
    c.fillStyle = '#aacf9e'
    c.fillRect(0, 0, width, height)
    if (base.naturalWidth)
      c.drawImage(
        base,
        centerX + (overview.firstCol - 0.5) * w,
        centerY + (overview.firstRow - 0.5) * h,
        w * overview.cols,
        h * overview.rows,
      )
    for (const { id, col, row } of tiles) {
      const x = centerX + (col - 0.5) * w,
        y = centerY + (row - 0.5) * h
      if (x > width || y > height || x + w < 0 || y + h < 0 || w < 610) {
        if (
          id !== 12 &&
          (w < 610 || x > width + w / 2 || y > height + h / 2 || x < -1.5 * w || y < -1.5 * h)
        ) {
          this.tiles.delete(id)
        }
        continue
      }
      const image = this.tiles.get(id)
      if (!image)
        this.load(id).catch(() => {}) // The overview remains visible on a failed tile.
      else if (image.naturalWidth) {
        // Adjacent tiles share the same integer edge even at fractional zoom.
        const a = Math.round(x),
          b = Math.round(y)
        const rect = [
          a,
          b,
          Math.round(centerX + (col + 0.5) * w) - a,
          Math.round(centerY + (row + 0.5) * h) - b,
        ]
        c.drawImage(image, ...rect)
        if (image.cover.naturalWidth) this.occluders.push([image.cover, ...rect.map((n) => n / this.dpr)])
      }
    }
    // Fetch only visible close-ups. Keep the wider city visible during decoding.
    const k = this.scale * this.dpr
    for (const tile of detailTiles) {
      const { id } = tile
      const x = this.dpr * origin.x + k * tile.x
      const y = this.dpr * origin.y + k * tile.y
      const right = x + k * tile.width,
        bottom = y + k * tile.height
      if (this.low || this.scale < tile.minScale || x > width || y > height || right < 0 || bottom < 0) {
        this.tiles.delete(id)
        continue
      }
      const image = this.tiles.get(id)
      if (!image) this.load(id).catch(() => {})
      else if (image.width) {
        const a = Math.round(x),
          b = Math.round(y)
        c.drawImage(image, a, b, Math.round(right) - a, Math.round(bottom) - b)
      }
    }
    this.paintStreets(this, origin)
    c.save()
    c.scale(this.dpr, this.dpr)
    if (this.scale >= 2 && Math.abs(this.x - 2040) < 580 && Math.abs(this.z - 273) < 580 && hasGatePlaza(this.trackState)) {
      const s = this.scale
      c.save()
      c.translate(origin.x, origin.y)
      c.transform(this.co * s, this.si * this.st * s, -this.si * s, this.co * this.st * s, 0, 0)
      gatePlaza(c)
      c.restore()
    }
    this.bayVisible = this.paintBay?.(c, this)
    c.restore()
    this.dirty = false
  }
}

for (const method of ['home', 'closeUp', 'screen', 'ground', 'rebuild', 'update']) {
  Fallback.prototype[method] = World.prototype[method]
}
