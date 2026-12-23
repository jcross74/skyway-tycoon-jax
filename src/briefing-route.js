const clamp = (value, low, high) => Math.min(high, Math.max(low, value))

// Match the Build preview's platform height and proposed ground markers.
const elevation = (p, index) => (index && p.id ? 1 : 23)

export function routeView(w, area, place, stops) {
  const { width, height, left } = area
  const dx = stops.at(-1).x - stops[0].x
  const dz = stops.at(-1).z - stops[0].z
  // Keep the player's heading for individual extensions. Fit long corridors
  // along the longer side of the available map with the smallest turn.
  const regional = stops.length > 2 && Math.hypot(dx, dz) > 4500
  let rotation = w.rotation
  // Look down the streets. In a low skyline shot a foreground roof can
  // appear to cut through the proposal a whole block behind it.
  let pitch = w.fallback ? w.pitch : 1.15
  if (!w.fallback && stops[0].id === 'lavilla' && stops.at(-1).id === 'brooklyn') {
    rotation += Math.atan2(Math.sin(-rotation), Math.cos(rotation))
  }
  if (regional && !w.fallback) {
    const bearing = Math.atan2(dx, dz) - (width > height ? Math.PI / 2 : 0)
    rotation += Math.atan(Math.tan(bearing - rotation))
    pitch = 0.88
  }
  const co = Math.cos(rotation)
  const si = Math.sin(rotation)
  const st = Math.sin(pitch)
  // Include the landmark if its platform is across the street.
  const points = [...stops, place]
  const xs = points.map((p) => co * p.x - si * p.z)
  const ys = points.map((p, i) =>
    (si * p.x + co * p.z) * st - Math.cos(pitch) * (i === stops.length ? place.y || 0 : elevation(p, i)),
  )
  const minX = Math.min(...xs), maxX = Math.max(...xs)
  const minY = Math.min(...ys), maxY = Math.max(...ys)
  const padX = Math.min(110, width * (regional ? 0.12 : 0.19))
  const padY = height < 160 ? height * 0.2 : clamp(height * 0.2, 49, regional ? 80 : 102)
  const scale = Math.min(
    (width - 2 * padX) / Math.max(1, maxX - minX),
    (height - 2 * padY) / Math.max(1, maxY - minY),
    1.65,
  )
  const u = (minX + maxX) / 2 - left / (2 * scale)
  const v = ((minY + maxY) / 2 + (w.h - height) / (2 * scale)) / st
  return { x: co * u + si * v, z: -si * u + co * v, rotation, pitch, scale }
}

function position(circle, point) {
  circle.setAttribute('cx', point.x)
  circle.setAttribute('cy', point.y)
}

// Put the two names on opposite sides of the route. In a short landscape
// window the labels fit beside the stations better than above and below.
function label(node, point, other, area, points) {
  const { left, width, height } = area
  const side = height < 160 && Math.min(point.x - left, left + width - point.x) >= 104
  const gap = side ? 12 : 16
  const before = point.x < other.x
  const room = before ? point.x - left : left + width - point.x
  node.style.maxWidth = Math.min(280, side ? room - gap - 6 : width - 16) + 'px'
  node.hidden = false
  const w = node.offsetWidth
  const h = node.offsetHeight
  const ys = points.map((p) => p.y)
  const x = side ? point.x + (before ? -gap - w : gap) : point.x - w / 2
  const y = side ? point.y - h / 2 : point.y < other.y ? Math.min(...ys) - gap - h : Math.max(...ys) + gap
  node.style.left = clamp(x, left + 6, left + width - w - 6) + 'px'
  node.style.top = clamp(y, 6, height - h - 6) + 'px'
}

export class BriefingRoute {
  constructor(destination) {
    this.destination = destination
    this.origin = document.getElementById('briefingOrigin')
    this.svg = document.getElementById('briefingRoute')
    this.path = this.svg.querySelector('polyline')
    this.dots = this.svg.querySelector('.routeDots')
    this.head = this.svg.querySelector('.routeHead')
  }

  show(w, area, stops) {
    const points = stops.map((p, i) => w.screen(p, elevation(p, i)))
    const a = points[0], b = points.at(-1)
    this.origin.textContent = stops[0].name
    this.origin.dataset.place = stops[0].id
    this.destination.classList.add('station')
    this.destination.style.opacity = 1
    label(this.origin, a, b, area, points)
    label(this.destination, b, a, area, points)
    this.svg.removeAttribute('hidden')
    position(this.svg.querySelector('.routeStart'), a)
    position(this.svg.querySelector('.routeEnd'), b)
    this.path.setAttribute('points', points.map((p) => p.x + ',' + p.y).join(' '))
    this.length = this.path.getTotalLength()
    const intervals = Math.max(3, Math.round(this.length / (w.w <= 930 ? 10 : 14)))
    this.radius = Math.min(4.3, this.length / intervals * 0.32)
    this.dots.replaceChildren()
    for (let i = 1; i < intervals; i++) {
      const dot = document.createElementNS(this.svg.namespaceURI, 'circle')
      position(dot, this.path.getPointAtLength(this.length * i / intervals))
      this.dots.append(dot)
    }
    this.progress = 0
    this.head.style.opacity = 0
  }

  draw(progress) {
    if (progress === this.progress) return
    const dots = this.dots.children
    const previous = this.progress * (dots.length + 1)
    const distance = progress * (dots.length + 1)
    const start = Math.max(0, Math.floor(Math.min(previous, distance)) - 1)
    const end = Math.min(dots.length, Math.max(previous, distance))
    for (let i = start; i < end; i++) {
      dots[i].setAttribute('r', this.radius * clamp(distance - i - 1, 0, 1))
    }
    this.progress = progress
    position(this.head, this.path.getPointAtLength(this.length * progress))
    this.head.style.opacity = progress > 0 && progress < 1 ? 1 : 0
  }

  hide() {
    this.svg.setAttribute('hidden', '')
    this.origin.hidden = true
    this.destination.hidden = true
    this.destination.classList.remove('station')
    this.destination.style.maxWidth = ''
  }
}
