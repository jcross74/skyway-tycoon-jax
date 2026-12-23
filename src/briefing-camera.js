import { briefingPath, briefingPlace, briefingRoute } from './briefing-places.js'
import { BriefingRoute, routeView } from './briefing-route.js'

const mix = (a, b, t) => a + (b - a) * t

// A geodesic in (ground position, view width) pulls back on long trips.
// A linear pan from a train close-up would race past blocks at street level.
export function flight(from, to, pixels) {
  const distance = Math.hypot(to.x - from.x, to.z - from.z)
  const a = pixels / from.scale
  const b = pixels / to.scale
  const arc = Math.acosh(1 + ((a - b) ** 2 + (1.6 * distance) ** 2) / (2 * a * b))
  const duration = Math.min(4.2, 1.65 + arc * 0.32)
  return {
    duration,
    at(progress) {
      if (progress <= 0) return from
      if (progress >= 1) return to
      const t = progress * progress * (3 - 2 * progress)
      const start = arc ? Math.sinh((1 - t) * arc) / Math.sinh(arc) : 1 - t
      const end = arc ? Math.sinh(t * arc) / Math.sinh(arc) : t
      const scale = start * from.scale + end * to.scale
      const fraction = end * to.scale / scale
      return {
        x: mix(from.x, to.x, fraction),
        z: mix(from.z, to.z, fraction),
        rotation: mix(from.rotation, to.rotation, t),
        pitch: mix(from.pitch, to.pitch, t),
        scale,
      }
    },
  }
}

function pose({ x, z, scale, rotation, pitch }) {
  return { x, z, scale, rotation, pitch }
}

function mapArea(w, dialog) {
  // CSS docks the letter to the left or along the bottom. Measure its
  // actual footprint, ignoring the entrance animation's transform.
  const right = dialog.offsetLeft + dialog.offsetWidth
  const above = dialog.offsetWidth > w.w * 0.8
  const left = above ? 0 : right
  return { left, width: w.w - left, height: above ? dialog.offsetTop : w.h }
}

function framePlace(w, { width, height, left }, place) {
  const scale = Math.min(
    width / (place.width ? place.width * 1.6 : 710),
    height / (place.height ? place.height * 1.7 : 405),
    2.5,
  )
  const pitch = w.fallback ? w.pitch : place.pitch ?? 0.72
  const rotation = w.rotation
  const dx = left / (2 * scale)
  const y = height / 2 + Math.min(32, height * 0.12)
  const dz = (y - w.h / 2) / (scale * Math.sin(pitch)) + (place.y || 0) / Math.tan(pitch)
  // Keep the board clear of the stadium bowl and taller landmarks. Shorten
  // the leader for the narrow strip of city above a phone's letter.
  const clearance = place.id === 'stadium' ? 125 : (place.height || 0) * 0.46
  const lift = Math.min(Math.max(12, y - 36), Math.max(28, clearance * scale))
  const view = {
    x: place.x - dx * Math.cos(rotation) - dz * Math.sin(rotation),
    z: place.z + dx * Math.sin(rotation) - dz * Math.cos(rotation),
    rotation,
    pitch,
    scale,
  }
  return { view, lift }
}

export class BriefingCamera {
  constructor(world) {
    this.world = world
    this.marker = document.getElementById('briefingPlace')
    this.line = new BriefingRoute(this.marker)
  }

  get active() {
    return !!this.original
  }

  start(s, advice, dialog, clips, media, type) {
    const places = clips.map((key) => briefingPlace(s, key, advice))
    if (!places.some(Boolean)) return
    const w = this.world
    this.places = places
    this.routes = clips.map((key, i) => {
      const stops = briefingRoute(s, key, advice, places[i])
      return { points: briefingPath(s, stops, type, w), regional: stops.length > 2 }
    })
    this.dialog = dialog
    this.media = media
    this.original = {
      ...pose(w),
      follow: w.follow,
      platform: w.platform,
      regionMap: w.regionMap,
      streetPlan: w.streetPlan,
      goal: w.goal,
      flightTime: w.flightTime,
    }
    w.goal = w.platform = null
    w.follow = w.regionMap = false
    w.dirty = true
    dialog.classList.add('onLocation')
    return this
  }

  select(index) {
    const place = this.places[index]
    if (index === 0 && this.place) this.world.fly(pose(this.original), true)
    this.place = place
    this.points = this.routes[index].points
    this.regional = this.routes[index].regional
    this.world.regionMap = false
    this.world.streetPlan = null
    this.line.hide()
    if (!place) return
    const target = this.points.at(-1) ?? place
    this.marker.dataset.place = target.id
    this.marker.textContent = target.name
    this.source = pose(this.world)
    this.path = null
  }

  resize() {
    this.line.hide()
    this.path = null
  }

  update() {
    if (!this.place) return
    const w = this.world
    if (!this.path) {
      this.area = mapArea(w, this.dialog)
      let view
      if (this.points.length) {
        view = routeView(w, this.area, this.place, this.points)
        // Regional routes can span most of the county on a narrow screen.
        w.regionMap = true
      } else {
        const shot = framePlace(w, this.area, this.place)
        this.marker.style.setProperty('--lift', shot.lift + 'px')
        view = shot.view
      }
      this.path = flight(this.source, view, Math.min(w.w, w.h * 1.4))
      this.last = -1
    }
    const elapsed = w.reduce || this.media.error ? Infinity : this.media.currentTime
    const t = Math.min(1, elapsed / this.path.duration)
    if (this.last !== t) {
      this.last = t
      w.fly(this.path.at(t), true)
    } else if (!this.points.length) return
    if (this.points.length) {
      // Trace on the speech clock after the pan settles. Only the SVG
      // changes here, so the 3D city doesn't redraw for each new dot.
      if (t < 1) {
        if (!this.marker.hidden) this.line.hide()
        return
      }
      if (this.marker.hidden) {
        this.line.show(w, this.area, this.points)
        w.streetPlan = this.points
      }
      const duration = this.regional ? 3.8 : 3.2
      this.line.draw(Math.min(1, (elapsed - this.path.duration) / duration))
      return
    }
    this.marker.hidden = t <= 0.82
    if (!this.marker.hidden) {
      const point = w.screen(this.place, this.place.y || 0)
      this.marker.style.left = point.x + 'px'
      this.marker.style.top = point.y + 'px'
      this.marker.style.opacity = Math.min(1, (t - 0.82) / 0.12)
    }
  }

  stop(keepPosition = false) {
    if (!this.original) return
    if (keepPosition) {
      this.world.regionMap = false
      this.world.streetPlan = null
    } else {
      Object.assign(this.world, this.original)
      this.world.apply()
    }
    this.dialog.classList.remove('onLocation')
    this.line.hide()
    this.original = this.place = this.path = this.media = null
  }
}
