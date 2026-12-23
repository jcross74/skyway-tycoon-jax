import { Color, MathUtils, Vector3 } from 'three'

// An illustrative east-to-west arc for the game's shortened service day.
// The map is in metres, with +X east and +Z south. Keep the sun just clear
// of the skyline at the start of service, sinking below it before night.
export const moonDirection = new Vector3(0.694, 0.302, -0.683).normalize()
export function daylightDirection(minutes, out) {
  const phase = MathUtils.clamp((minutes - 390) / 673, 0, 1)
  const bearing = 0.22 + phase * (Math.PI - 0.44)
  const elevation = 0.014 + 1.02 * Math.sin(Math.PI * phase)
  return out.set(
    Math.cos(bearing) * Math.cos(elevation),
    Math.sin(elevation),
    Math.sin(bearing) * Math.cos(elevation),
  )
}

// Dim the key before switching to moonlight, so shadows never jump from
// one side of a building to the other in full sun.
export function keyStrength(twilight, gold) {
  const daylight = (4.15 + 0.27 * gold) * (1 - MathUtils.smoothstep(twilight, 0.36, 0.735))
  return daylight + 0.43 * MathUtils.smoothstep(twilight, 0.74, 1)
}

const white = new Color(0xfff2d7),
  gold = new Color(0xffab5b),
  blue = new Color(0x8bb6ff)
const honey = new Color(0xffbd87),
  nightSky = new Color(0x243f69)

// A single sun and sky pair serves both graphics settings. The compact
// renderer writes directly to the canvas, so keep highlights below clipping
// and provide a bit more fill to people standing under a canopy.
export function lightCity(w, direct, compact = false) {
  const { sky, sun } = w
  const twilight = w.night || 0,
    night = twilight ** 2,
    amber = w.gold || 0
  sky.color.setHex(0xb1d0ff).lerp(blue, night)
  sky.groundColor
    .setHex(0xc09c7b)
    .lerp(honey, amber * 0.26)
    .lerp(nightSky, night)
  sky.intensity = 1.16 - 0.22 * amber - night * 0.73
  sun.color
    .copy(white)
    .lerp(gold, amber)
    .lerp(blue, MathUtils.smoothstep(twilight, 0.61, 0.79))
  sun.intensity = keyStrength(twilight, amber)
  daylightDirection(w.kismetMinutes ?? 420, direct)
  if (compact) {
    sky.intensity += 0.24 - 0.05 * night + 0.25 * (1 - direct.y) * (1 - night)
    sun.intensity *= 0.7 + 0.25 * night
  }
  return twilight > 0.738 ? moonDirection : direct
}

// Lock the projection to the existing map anchor, independent of train
// movement. A distant sun needs a much tighter depth range than the map.
export function staticSun(w, direction, r) {
  const { sun, renderer } = w
  const shadow = sun.shadow
  const reach = Math.min(8100, r * 1.6 + 510)
  const px = (2 * r) / shadow.mapSize.x
  shadow.normalBias = Math.max(0.027, 0.56 * px)
  shadow.bias = (-0.32 * px) / (reach * 2)
  shadow.radius = Math.min(3.2, 1.28 + 0.145 / px)
  sun.position.copy(sun.target.position).addScaledVector(direction, 8700)
  Object.assign(shadow.camera, {
    left: -r,
    right: r,
    top: r,
    bottom: -r,
    near: 8700 - reach,
    far: 8700 + reach,
  })
  shadow.camera.updateProjectionMatrix()
  renderer.shadowMap.needsUpdate = true
}
