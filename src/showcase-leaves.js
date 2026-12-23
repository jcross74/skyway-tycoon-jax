import * as T from 'three'

// One cutout atlas for trunks, palm leaflets and the small sprays at the ends
// of oak branches. Painted once per scene. Coordinates below use 512 px tiles.
export function leafAtlas(low, paintPalm) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = low ? 768 : 1024
  const g = canvas.getContext('2d')
  g.scale(canvas.width / 1024, canvas.width / 1024)
  let seed = 53211
  const random = () => (seed = Math.imul(16807, seed) >>> 0) / 4294967296
  function stroke(ax, ay, bx, by, w, color) {
    g.beginPath()
    g.moveTo(ax, ay)
    g.lineTo(bx, by)
    g.strokeStyle = color
    g.lineWidth = w
    g.stroke()
  }
  // Each twig carries a pair of leaves of varying length. Break up the
  // outside of the crown with isolated leaf tips and gaps between branches.
  function spray(offset) {
    g.save()
    g.translate(offset, 0)
    g.beginPath()
    g.rect(8, 8, 496, 496)
    g.clip()
    function shoot(x, y, angle, length, depth) {
      const dx = Math.sin(angle),
        dy = -Math.cos(angle)
      // Taper the outside shoots before they reach the texture border.
      // Straight clipped edges become very visible from the street.
      const margin = Math.hypot((x - 256) * 0.84, Math.max(0, 225 - y))
      if (depth === 0 && random() < 0.17) return
      if (depth <= 1) length *= 1 - 0.42 * Math.min(1, margin / 220)
      const a = x + dx * length,
        b = y + dy * length
      stroke(x, y, a, b, depth * 1.15 + 0.55, '#675134')
      if (depth) {
        for (let j = 0; j < 5; j++) {
          const turn = (j % 2 ? -1 : 1) * (0.4 + 0.56 * random()) * (j === 4 ? 0.22 : 1)
          const t = 0.25 + 0.179 * j
          shoot(
            x + dx * length * t,
            y + dy * length * t,
            angle + turn,
            length * (0.55 + 0.22 * random()),
            depth - 1,
          )
        }
        return
      }
      const hue = random() * 21
      for (let j = 0; j < 12; j++) {
        const t = 0.08 + j * 0.086
        const tilt = angle + (j % 2 ? -1 : 1) * (0.48 + random() * 0.89)
        const reach = 7 + random() * 8
        const cx = x + dx * length * t + Math.sin(tilt) * reach * 0.8,
          cy = y + dy * length * t - Math.cos(tilt) * reach * 0.8
        if (
          cx < 26 ||
          cx > 486 ||
          cy < 26 ||
          cy > 486 ||
          Math.hypot(cx - 256, (cy - 287) * 0.88) > 213 + random() * 15
        )
          continue
        const l = 38 + (1 - cy / 512) * 66 + hue + random() * 74
        g.fillStyle = 'rgb(' + l + ' ' + (l * 1.12 + 7) + ' ' + (0.57 * l + 6) + ')'
        g.beginPath()
        g.ellipse(cx, cy, reach, 2.8 + random() * 3.2, tilt - Math.PI / 2, 0, Math.PI * 2)
        g.fill()
        if (l > 128)
          stroke(cx, cy, cx + Math.sin(tilt) * reach, cy - Math.cos(tilt) * reach, 1.6, '#dfed9988')
      }
    }
    for (const k of [-1, 1, -0.59, 0.59, 0]) {
      shoot(256, 499, k * 0.89 + random() * 0.1, 131 + random() * 17, 3)
    }
    g.restore()
  }
  spray(0)
  spray(512)
  if (paintPalm) {
    g.save()
    g.translate(0, 503)
    g.scale(1, 1.23)
    paintPalm(g)
    g.restore()
  } else {
    // Irregular pairs of bladelets along the central rachis. The 3D spine
    // sets the arch and twist of a frond, separately for every palm.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 99; j++) {
        if (random() < 0.12) continue
        const f = j / 99
        const y = 450 - 432 * f,
          spread = (80 + 148 * Math.sin(Math.PI * (0.08 + 0.8 * f))) * (1 - f ** 3) * (0.61 + 0.39 * random())
        const x = 256 + side * spread
        const lift = 20 + Math.sin(f * Math.PI) * (57 + random() * 58)
        const tone = 65 + random() * 82
        g.beginPath()
        g.moveTo(256, 512 + y + 5)
        g.quadraticCurveTo(
          256 + side * spread * 0.7,
          512 + y - lift * 0.23,
          x,
          512 + Math.max(8, y - lift * 0.72),
        )
        g.quadraticCurveTo(256 + side * spread * 0.61, 512 + y - lift * 0.38, 256, 512 + y - 6)
        g.fillStyle = 'rgb(' + tone + ' ' + (tone * 1.14 + 11) + ' ' + tone * 0.57 + ')'
        g.fill()
        stroke(256, 512 + y, 256 + side * spread * 0.56, y + 512 - lift * 0.27, 1.6, '#c7d36878')
      }
    }
    stroke(256, 1016, 256, 527, 6, '#a69a4d')
    stroke(256, 1015, 256, 718, 9, '#b6b175')
  }
  // Grey bark with long fissures and a second swatch for ringed palms.
  for (const x of [512, 768]) {
    g.fillStyle = x === 512 ? '#786954' : '#aa9472'
    g.fillRect(x + 4, 517, 248, 501)
    for (let j = 0; j < 5300; j++) {
      const u = x + 9 + random() * 236,
        y = 522 + random() * 478
      const v = x === 512 ? random() * 42 : random() * 9
      stroke(u, y, u + random() * 6 - 3, y + v, random() * 3, random() < 0.5 ? '#392e2755' : '#edd9ba3d')
    }
  }
  for (let j = 0; j < 48; j++) {
    const y = 516 + j * 10.5
    stroke(768, y, 1024, y + 0.6, 2.4, '#43352898')
    stroke(768, y - 1.6, 1024, y - 1, 1.1, '#fff3c697')
  }
  const map = new T.CanvasTexture(canvas)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 4
  return map
}
